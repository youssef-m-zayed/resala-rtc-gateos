import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { getAdminSupabase } from '@/lib/supabase';
import { signTicket } from '@/lib/crypto';
import { buildEventIcsContent } from '@/lib/email-templates';
import { computeSessionStatsAndHours } from '@/lib/sessions-cme';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, context: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await context.params;
    const cleanToken = decodeURIComponent(token).trim();
    const format = req.nextUrl.searchParams.get('format') || 'json';

    if (cleanToken.length < 16) {
      return NextResponse.json({ error: 'INVALID_PASS_TOKEN' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const { data: attendee } = await sb
      .from('attendees')
      .select('id, organization_id, event_id, ticket_code, full_name, category, major, tier_id, pass_token')
      .eq('pass_token', cleanToken)
      .maybeSingle();

    if (!attendee) {
      return NextResponse.json({ error: 'PASS_NOT_FOUND' }, { status: 404 });
    }

    const [
      { data: ev },
      { data: org },
      { data: chk },
      { data: cert },
      { data: agendaRows },
      { data: sessLogs },
      tierRes,
      orderRes,
    ] = await Promise.all([
      sb.from('events').select('*').eq('id', attendee.event_id).single(),
      sb.from('organizations').select('id, slug, name, logo_url, accent_color').eq('id', attendee.organization_id).single(),
      sb.from('checkins').select('gate_name, scanned_at').eq('event_id', attendee.event_id).eq('attendee_id', attendee.id).maybeSingle(),
      sb.from('certificates').select('serial_number, status, accredited_hours').eq('event_id', attendee.event_id).eq('attendee_id', attendee.id).maybeSingle(),
      sb.from('agenda_items').select('id, title, start_time, end_time, hall, live_status, speakers(full_name)').eq('event_id', attendee.event_id).order('sort_order', { ascending: true }).order('start_time', { ascending: true }),
      sb.from('session_checkins').select('attendee_id, agenda_item_id, direction, scanned_at').eq('event_id', attendee.event_id).eq('attendee_id', attendee.id),
      attendee.tier_id
        ? sb.from('ticket_tiers').select('id, name, price_cents, currency, allowed_sessions').eq('id', attendee.tier_id).maybeSingle()
        : Promise.resolve({ data: null }),
      sb.from('orders').select('id, status, total_cents, currency, payment_method').eq('attendee_id', attendee.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    ]);

    if (!ev) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });

    if (format === 'ics') {
      const icsText = buildEventIcsContent({
        eventName: ev.name,
        eventDate: ev.event_date,
        venue: ev.venue,
        ticketCode: attendee.ticket_code,
      });
      return new NextResponse(icsText, {
        headers: {
          'Content-Type': 'text/calendar; charset=utf-8',
          'Content-Disposition': `attachment; filename="${attendee.ticket_code}.ics"`,
        },
      });
    }

    const qrToken = signTicket(ev.hmac_secret, ev.id, attendee.ticket_code);

    if (format === 'wallet_json') {
      const pkPassJson = {
        formatVersion: 1,
        passTypeIdentifier: `pass.app.gateos.${org?.slug || 'event'}`,
        serialNumber: attendee.ticket_code,
        organizationName: org?.name || 'GateOS',
        description: `${ev.name} — Entry Pass`,
        backgroundColor: '#0B1120',
        foregroundColor: '#FFFFFF',
        labelColor: '#FBBF24',
        relevantDate: `${ev.event_date}T10:00:00Z`,
        barcode: {
          message: qrToken,
          format: 'PKBarcodeFormatQR',
          messageEncoding: 'iso-8859-1',
        },
        eventTicket: {
          primaryFields: [{ key: 'event', label: 'EVENT', value: ev.name }],
          secondaryFields: [
            { key: 'attendee', label: 'ATTENDEE', value: attendee.full_name },
            { key: 'tier', label: 'TIER', value: tierRes.data?.name || attendee.category },
          ],
          auxiliaryFields: [
            { key: 'venue', label: 'VENUE', value: ev.venue },
            { key: 'date', label: 'DATE', value: ev.event_date },
          ],
        },
      };
      return new NextResponse(JSON.stringify(pkPassJson, null, 2), {
        headers: {
          'Content-Type': 'application/vnd.apple.pkpass+json; charset=utf-8',
          'Content-Disposition': `attachment; filename="${attendee.ticket_code}.wallet-pass.json"`,
        },
      });
    }

    const qrDataUrl = await QRCode.toDataURL(qrToken, {
      width: 320,
      margin: 1,
      color: { dark: '#0B1120', light: '#FFFFFF' },
    });

    const { byAttendee } = computeSessionStatsAndHours(sessLogs || [], agendaRows || []);
    const cme = byAttendee.get(attendee.id);
    const accreditedHours = Math.max(Number(cert?.accredited_hours || 0), cme?.accreditedHours || 0);

    const allowedIds = Array.isArray(tierRes.data?.allowed_sessions)
      ? tierRes.data!.allowed_sessions.map(String)
      : [];

    const personalAgenda = (agendaRows || []).map((a) => ({
      ...a,
      includedInTier: allowedIds.length === 0 || allowedIds.includes(a.id),
    }));

    return NextResponse.json({
      organization: org,
      event: {
        id: ev.id,
        slug: ev.slug,
        name: ev.name,
        event_date: ev.event_date,
        event_time: ev.event_time,
        venue: ev.venue,
        accent_color: ev.accent_color || org?.accent_color || '#BE123C',
        logo_url: ev.logo_url || org?.logo_url || null,
      },
      attendee: {
        id: attendee.id,
        full_name: attendee.full_name,
        ticket_code: attendee.ticket_code,
        category: attendee.category,
        major: attendee.major,
        pass_token: attendee.pass_token,
        accreditedHours,
      },
      tier: tierRes.data
        ? { name: tierRes.data.name, price_cents: tierRes.data.price_cents, currency: tierRes.data.currency }
        : null,
      order: orderRes.data
        ? {
            id: orderRes.data.id,
            status: orderRes.data.status,
            total_cents: orderRes.data.total_cents,
            currency: orderRes.data.currency,
            payment_method: orderRes.data.payment_method,
          }
        : null,
      checkin: chk || null,
      certificate: cert || null,
      agenda: personalAgenda,
      qrToken,
      qrDataUrl,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Pass lookup failed' },
      { status: 500 }
    );
  }
}
