import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { resolveOrganizationBySlugOrDomain, resolvePublicEvent } from '@/lib/admin-helpers';
import { checkRateLimit, getClientIp } from '@/lib/session';
import { logAudit } from '@/lib/realtime';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const eventRef = req.nextUrl.searchParams.get('event') || req.nextUrl.searchParams.get('eventId');
    const orgParam = req.nextUrl.searchParams.get('org');
    const q = (req.nextUrl.searchParams.get('q') || '').trim().toLowerCase();
    const category = (req.nextUrl.searchParams.get('category') || '').trim();

    const sb = getAdminSupabase();
    let resolvedOrgSlug = orgParam;
    if (!resolvedOrgSlug) {
      const hostOrg = await resolveOrganizationBySlugOrDomain(sb, { host: req.headers.get('host') });
      if (hostOrg) resolvedOrgSlug = hostOrg.slug;
    }

    const ev = await resolvePublicEvent(sb, eventRef, resolvedOrgSlug);
    if (!ev) return NextResponse.json({ event: null, networkingEnabled: false, attendees: [] });

    const org = (
      await sb
        .from('organizations')
        .select('id, slug, name, logo_url, accent_color')
        .eq('id', ev.organization_id)
        .maybeSingle()
    ).data;

    // Strictly return ONLY opted-in attendees and NEVER expose primary_email or primary_phone!
    const { data: rows } = await sb
      .from('attendees')
      .select('id, full_name, category, major, networking_headline, networking_company, networking_linkedin, networking_bio')
      .eq('event_id', ev.id)
      .eq('networking_opt_in', true)
      .order('created_at', { ascending: false })
      .limit(200);

    const filtered = (rows || []).filter((r) => {
      if (category && r.category !== category) return false;
      if (!q) return true;
      return (
        r.full_name.toLowerCase().includes(q) ||
        (r.major || '').toLowerCase().includes(q) ||
        (r.networking_headline || '').toLowerCase().includes(q) ||
        (r.networking_company || '').toLowerCase().includes(q)
      );
    });

    return NextResponse.json({
      organization: org,
      event: {
        id: ev.id,
        slug: ev.slug,
        name: ev.name,
        event_date: ev.event_date,
        venue: ev.venue,
        accent_color: ev.accent_color || org?.accent_color || '#BE123C',
        logo_url: ev.logo_url || org?.logo_url || null,
        categories: Array.isArray(ev.categories) ? ev.categories : [],
      },
      networkingEnabled: Boolean(ev.networking_enabled),
      attendees: filtered,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Networking directory error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`network_req:${ip}`, 15, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: 'تم إرسال طلبات تواصل كثيرة، حاول بعد دقيقة' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const toAttendeeId = String(body.toAttendeeId || '').trim();
    const senderName = String(body.senderName || '').trim();
    const senderContact = String(body.senderContact || '').trim();
    const message = String(body.message || '').trim();

    if (!toAttendeeId || senderName.length < 2 || message.length < 4 || !senderContact) {
      return NextResponse.json(
        { error: 'يرجى إدخال اسمك ووسيلة تواصلك ورسالة قصيرة' },
        { status: 400 }
      );
    }

    const sb = getAdminSupabase();
    const { data: target } = await sb
      .from('attendees')
      .select('id, organization_id, event_id, full_name, networking_opt_in')
      .eq('id', toAttendeeId)
      .eq('networking_opt_in', true)
      .maybeSingle();

    if (!target) {
      return NextResponse.json({ error: 'الملف غير متاح للتشبيك' }, { status: 404 });
    }

    await logAudit({
      organizationId: target.organization_id,
      eventId: target.event_id,
      actorRole: 'networking_peer',
      action: 'network.connect_request',
      detail: `${senderName} requested connect with ${target.full_name}`,
      metadata: {
        toAttendeeId: target.id,
        senderName,
        senderContact: senderContact.slice(0, 120),
        message: message.slice(0, 300),
      },
    });

    return NextResponse.json(
      {
        ok: true,
        message: `تم إرسال طلب التواصل إلى ${target.full_name} بأمان دون كشف بيانات التواصل الخاصة ✓`,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Connect request failed' },
      { status: 500 }
    );
  }
}
