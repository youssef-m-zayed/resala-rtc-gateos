import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getGateOrAdminFromRequest } from '@/lib/session';
import { resolveOrgEvent, resolvePublicEvent } from '@/lib/admin-helpers';
import { signTicket } from '@/lib/crypto';
import { normalizePhone, toAsciiDigits } from '@/lib/phone';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const session = await getGateOrAdminFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: 'GATE_AUTH_REQUIRED' }, { status: 401 });
    }

    const qRaw = toAsciiDigits((req.nextUrl.searchParams.get('q') || '').trim());
    const eventIdParam =
      req.nextUrl.searchParams.get('eventId') ||
      (session.type === 'gate' ? session.eventId : null);

    if (qRaw.length < 2) {
      return NextResponse.json({ attendees: [] });
    }

    const sb = getAdminSupabase();
    const ev =
      session.type === 'admin'
        ? await resolveOrgEvent(sb, session.organizationId, eventIdParam)
        : await resolvePublicEvent(sb, eventIdParam);
    if (!ev) {
      return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });
    }

    const safeLike = qRaw.replace(/[%_,()]/g, '').trim();
    const normPhone = normalizePhone(qRaw);
    const orFilters = [
      `full_name.ilike.%${safeLike}%`,
      `ticket_code.ilike.%${safeLike}%`,
      `primary_email.ilike.%${safeLike}%`,
      `primary_phone.ilike.%${safeLike}%`,
    ];
    if (normPhone && normPhone.length >= 6) {
      orFilters.push(`primary_phone.ilike.%${normPhone.slice(-8)}%`);
    }

    const { data: rows, error } = await sb
      .from('attendees')
      .select('id, ticket_code, full_name, primary_phone, primary_email, category, major')
      .eq('event_id', ev.id)
      .or(orFilters.join(','))
      .order('created_at', { ascending: false })
      .limit(12);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const ids = (rows || []).map((r) => r.id);
    const checkinMap = new Map<string, { id: string; gate_name: string; scanned_at: string }>();

    if (ids.length > 0) {
      const { data: chkRows } = await sb
        .from('checkins')
        .select('id, attendee_id, gate_name, scanned_at')
        .eq('event_id', ev.id)
        .in('attendee_id', ids);

      for (const c of chkRows || []) {
        checkinMap.set(c.attendee_id, {
          id: c.id,
          gate_name: c.gate_name,
          scanned_at: c.scanned_at,
        });
      }
    }

    const attendees = (rows || []).map((a) => {
      const prev = checkinMap.get(a.id) || null;
      return {
        id: a.id,
        ticketCode: a.ticket_code,
        fullName: a.full_name,
        phone: a.primary_phone || '',
        email: a.primary_email || '',
        category: a.category,
        major: a.major || '',
        checkedIn: Boolean(prev),
        checkinId: prev?.id || null,
        previousGate: prev?.gate_name || null,
        previousScannedAt: prev?.scanned_at || null,
        qrToken: signTicket(ev.hmac_secret, ev.id, a.ticket_code),
      };
    });

    return NextResponse.json({ eventId: ev.id, attendees });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Lookup failed' },
      { status: 500 }
    );
  }
}
