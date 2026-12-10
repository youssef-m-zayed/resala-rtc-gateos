import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { signTicket } from '@/lib/crypto';
import { normalizeEmail, normalizePhone } from '@/lib/phone';
import { dispatchBranchWebhook } from '@/lib/webhooks';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { eventId, fullName, email, phone, category, track, major, volunteerInterest = false } = body;

    if (!fullName) {
      return NextResponse.json({ error: 'MISSING_FIELDS' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    let evQuery = sb.from('events').select('id, organization_id, hmac_secret').limit(1);
    if (eventId) evQuery = evQuery.eq('id', eventId);
    const { data: events, error: evErr } = await evQuery;
    const ev = events?.[0];

    if (evErr || !ev) {
      return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });
    }

    const ticketCode = `RTC-${crypto.randomInt(1000, 9999)}-${Date.now().toString().slice(-3)}`;
    const qrToken = signTicket(ev.hmac_secret, ev.id, ticketCode);
    const cleanEmail = email ? normalizeEmail(String(email)) : null;
    const cleanPhone = phone ? normalizePhone(String(phone)) || null : null;
    const resolvedCategory = String(category || track || 'طالب جامعي');

    const { data, error } = await sb
      .from('attendees')
      .insert({
        organization_id: ev.organization_id,
        event_id: ev.id,
        ticket_code: ticketCode,
        full_name: String(fullName).trim(),
        primary_email: cleanEmail,
        primary_phone: cleanPhone,
        emails: cleanEmail ? [cleanEmail] : [],
        phones: cleanPhone ? [cleanPhone] : [],
        category: resolvedCategory,
        major: major ? String(major).trim() : null,
        tags: volunteerInterest ? ['webhook', 'volunteer_opt_in'] : ['webhook'],
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await dispatchBranchWebhook(
      'attendee.registered',
      {
        eventId: ev.id,
        ticketCode,
        fullName,
        category: resolvedCategory,
        volunteerInterest,
      },
      ev.organization_id
    );

    return NextResponse.json({ ok: true, ticketCode, qrToken, attendee: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'INVALID_PAYLOAD' }, { status: 400 });
  }
}
