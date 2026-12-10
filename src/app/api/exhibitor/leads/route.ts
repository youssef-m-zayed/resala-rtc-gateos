import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { canAccessScopedApi, getStaffSessionFromRequest } from '@/lib/session';
import { resolveOrgEvent } from '@/lib/admin-helpers';
import { verifyTicketToken } from '@/lib/crypto';
import { dispatchBranchWebhook } from '@/lib/webhooks';
import { logAudit } from '@/lib/realtime';
import { emitDomainEvent } from '@/lib/event-bus';

export const dynamic = 'force-dynamic';

function csvCell(v: unknown): string {
  const raw = String(v ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(req: NextRequest) {
  const staff = await getStaffSessionFromRequest(req);
  if (!staff) return NextResponse.json({ error: 'EXHIBITOR_AUTH_REQUIRED' }, { status: 401 });
  if (!canAccessScopedApi(staff.role, '/api/exhibitor')) {
    return NextResponse.json({ error: 'FORBIDDEN_ROLE' }, { status: 403 });
  }

  const sb = getAdminSupabase();
  const ev = await resolveOrgEvent(sb, staff.organizationId, req.nextUrl.searchParams.get('eventId'));
  if (!ev) {
    return NextResponse.json({ event: null, sponsors: [], activeSponsorId: null, leads: [] });
  }

  const requestedSponsorId = req.nextUrl.searchParams.get('sponsorId');
  const activeSponsorId = staff.role === 'exhibitor' ? staff.sponsorId || null : requestedSponsorId || staff.sponsorId || null;

  let leadsQ = sb
    .from('exhibitor_leads')
    .select(
      'id, sponsor_id, attendee_id, rating, interest_tags, notes, captured_by, captured_at, attendees(full_name, ticket_code, primary_email, primary_phone, category, major), sponsors(name, tier)'
    )
    .eq('event_id', ev.id)
    .order('captured_at', { ascending: false })
    .limit(500);

  if (activeSponsorId) {
    leadsQ = leadsQ.eq('sponsor_id', activeSponsorId);
  }

  const [{ data: sponsors }, { data: leads }] = await Promise.all([
    sb
      .from('sponsors')
      .select('id, name, tier, logo_url')
      .eq('event_id', ev.id)
      .order('sort_order', { ascending: true }),
    leadsQ,
  ]);

  const rows = leads || [];

  if (req.nextUrl.searchParams.get('format') === 'csv') {
    const header = ['Lead Name', 'Phone', 'Email', 'Category', 'Major/Org', 'Rating', 'Tags', 'Notes', 'Booth/Sponsor', 'Captured By', 'Captured At'];
    const csvLines = [header.map(csvCell).join(',')];
    for (const r of rows) {
      const att = Array.isArray(r.attendees) ? r.attendees[0] : r.attendees;
      const sp = Array.isArray(r.sponsors) ? r.sponsors[0] : r.sponsors;
      csvLines.push(
        [
          att?.full_name || '',
          att?.primary_phone || '',
          att?.primary_email || '',
          att?.category || '',
          att?.major || '',
          r.rating,
          Array.isArray(r.interest_tags) ? r.interest_tags.join('; ') : '',
          r.notes || '',
          sp?.name || 'General Booth',
          r.captured_by || '',
          r.captured_at,
        ]
          .map(csvCell)
          .join(',')
      );
    }
    return new NextResponse(`\uFEFF${csvLines.join('\r\n')}`, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="exhibitor-leads-${ev.slug || 'event'}.csv"`,
      },
    });
  }

  return NextResponse.json({
    event: { id: ev.id, slug: ev.slug, name: ev.name, accent_color: ev.accent_color, logo_url: ev.logo_url },
    sponsors: sponsors || [],
    activeSponsorId,
    role: staff.role,
    leads: rows,
  });
}

export async function POST(req: NextRequest) {
  const staff = await getStaffSessionFromRequest(req);
  if (!staff) return NextResponse.json({ error: 'EXHIBITOR_AUTH_REQUIRED' }, { status: 401 });
  if (!canAccessScopedApi(staff.role, '/api/exhibitor')) {
    return NextResponse.json({ error: 'FORBIDDEN_ROLE' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const rawCode = String(body.qrToken || body.ticketCode || '').trim();
    const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating || 5))));
    const notes = body.notes ? String(body.notes).trim() : null;
    const interestTags = Array.isArray(body.interestTags)
      ? body.interestTags.map((x: unknown) => String(x).trim()).filter(Boolean)
      : [];

    if (!rawCode) {
      return NextResponse.json({ error: 'QR_OR_TICKET_CODE_REQUIRED' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const ev = await resolveOrgEvent(sb, staff.organizationId, body.eventId ? String(body.eventId) : null);
    if (!ev) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });

    let ticketCode = rawCode.toUpperCase();
    if (rawCode.startsWith('RTC1|')) {
      const check = verifyTicketToken(ev.hmac_secret, ev.id, rawCode);
      if (!check.ok) {
        return NextResponse.json({ error: check.reason }, { status: 403 });
      }
      ticketCode = check.ticketCode;
    }

    const { data: attendee } = await sb
      .from('attendees')
      .select('id, ticket_code, full_name, primary_email, primary_phone, category, major')
      .eq('event_id', ev.id)
      .ilike('ticket_code', ticketCode)
      .maybeSingle();

    if (!attendee) {
      return NextResponse.json({ error: 'ATTENDEE_NOT_FOUND' }, { status: 404 });
    }

    const sponsorId =
      staff.role === 'exhibitor'
        ? staff.sponsorId || null
        : body.sponsorId
          ? String(body.sponsorId).trim()
          : staff.sponsorId || null;

    const { data: lead, error } = await sb
      .from('exhibitor_leads')
      .insert({
        organization_id: ev.organization_id,
        event_id: ev.id,
        sponsor_id: sponsorId,
        attendee_id: attendee.id,
        rating,
        interest_tags: interestTags,
        notes,
        captured_by: staff.name || staff.email,
      })
      .select(
        'id, sponsor_id, attendee_id, rating, interest_tags, notes, captured_by, captured_at, attendees(full_name, ticket_code, primary_email, primary_phone, category, major), sponsors(name, tier)'
      )
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: ev.organization_id,
      eventId: ev.id,
      actorRole: staff.role,
      action: 'exhibitor.lead_captured',
      detail: `Captured lead ${attendee.full_name} (rating: ${rating}★)`,
      metadata: { leadId: lead.id, sponsorId, attendeeId: attendee.id },
    });

    if (body.sendWebhook !== false) {
      await dispatchBranchWebhook(
        'exhibitor.lead_captured',
        {
          eventId: ev.id,
          sponsorId,
          attendeeName: attendee.full_name,
          attendeeEmail: attendee.primary_email,
          attendeePhone: attendee.primary_phone,
          category: attendee.category,
          rating,
          interestTags,
          notes,
        },
        ev.organization_id
      );
    }

    await emitDomainEvent({
      organizationId: ev.organization_id,
      eventId: ev.id,
      eventType: 'lead.captured',
      payload: {
        leadId: lead.id,
        sponsorId,
        attendeeId: attendee.id,
        fullName: attendee.full_name,
        attendeeName: attendee.full_name,
        category: attendee.category,
        rating,
        notes,
      },
    });

    return NextResponse.json({ ok: true, lead }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Lead capture failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const staff = await getStaffSessionFromRequest(req);
  if (!staff) return NextResponse.json({ error: 'EXHIBITOR_AUTH_REQUIRED' }, { status: 401 });
  if (!canAccessScopedApi(staff.role, '/api/exhibitor')) {
    return NextResponse.json({ error: 'FORBIDDEN_ROLE' }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

  const sb = getAdminSupabase();
  let delQ = sb.from('exhibitor_leads').delete().eq('id', id).eq('organization_id', staff.organizationId);
  if (staff.role === 'exhibitor' && staff.sponsorId) {
    delQ = delQ.eq('sponsor_id', staff.sponsorId);
  }
  const { error } = await delQ;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
