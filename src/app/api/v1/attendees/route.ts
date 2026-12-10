import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { authenticateApiKeyFromRequest, resolveOrgEvent } from '@/lib/admin-helpers';
import { normalizeEmail, normalizePhone } from '@/lib/phone';
import { signTicket } from '@/lib/crypto';
import { logAudit } from '@/lib/realtime';

export async function GET(req: NextRequest) {
  try {
    const apiAuth = await authenticateApiKeyFromRequest(req);
    const admin = apiAuth ? null : await getAdminSessionFromRequest(req);
    const orgId = apiAuth?.organizationId || admin?.organizationId;
    if (!orgId) return NextResponse.json({ error: 'API_KEY_OR_ADMIN_REQUIRED' }, { status: 401 });

    const sb = getAdminSupabase();
    const eventId = req.nextUrl.searchParams.get('eventId');
    const ev = await resolveOrgEvent(sb, orgId, eventId);
    if (!ev) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });

    const limit = Math.min(500, Math.max(1, Number(req.nextUrl.searchParams.get('limit') || 100)));
    const { data, error } = await sb
      .from('attendees')
      .select('id, ticket_code, full_name, primary_email, primary_phone, category, major, source, ticket_sent_at, walk_in, created_at')
      .eq('event_id', ev.id)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ eventId: ev.id, count: data?.length || 0, attendees: data || [] });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'REST API error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const apiAuth = await authenticateApiKeyFromRequest(req);
    const admin = apiAuth ? null : await getAdminSessionFromRequest(req);
    const orgId = apiAuth?.organizationId || admin?.organizationId;
    if (!orgId) return NextResponse.json({ error: 'API_KEY_OR_ADMIN_REQUIRED' }, { status: 401 });

    const body = await req.json();
    const fullName = String(body.fullName || body.name || '').trim();
    if (!fullName) return NextResponse.json({ error: 'fullName required' }, { status: 400 });

    const sb = getAdminSupabase();
    const ev = await resolveOrgEvent(sb, orgId, body.eventId ? String(body.eventId) : null);
    if (!ev) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });

    const email = body.email ? normalizeEmail(String(body.email)) : null;
    const phone = body.phone ? normalizePhone(String(body.phone)) : null;
    const ticketCode = `RTC-${crypto.randomInt(1000, 9999)}-${Date.now().toString().slice(-3)}`;

    const { data, error } = await sb
      .from('attendees')
      .insert({
        organization_id: orgId,
        event_id: ev.id,
        ticket_code: ticketCode,
        full_name: fullName,
        primary_email: email,
        primary_phone: phone || null,
        emails: email ? [email] : [],
        phones: phone ? [phone] : [],
        category: String(body.category || 'طالب جامعي'),
        major: body.major ? String(body.major) : null,
        source: String(body.source || 'rest_api'),
        tags: body.volunteerInterest ? ['rest_api', 'volunteer_opt_in'] : ['rest_api'],
      })
      .select('id, ticket_code, full_name, category, primary_email, primary_phone')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: orgId,
      eventId: ev.id,
      actorRole: apiAuth ? 'api_key' : admin?.role || 'admin',
      action: 'api.attendee_created',
      detail: `Created attendee ${data.ticket_code} via REST API v1`,
    });

    return NextResponse.json(
      {
        ok: true,
        attendee: data,
        qrToken: signTicket(ev.hmac_secret, ev.id, data.ticket_code),
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'REST API error' },
      { status: 500 }
    );
  }
}
