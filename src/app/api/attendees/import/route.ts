import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';

/**
 * Smart Deduplicating Bulk Importer for 800+ Google Forms Rows
 */
export async function POST(req: NextRequest) {
  try {
    const { eventId, rows } = await req.json();
    if (!eventId || !Array.isArray(rows)) {
      return NextResponse.json({ error: 'eventId and rows[] required' }, { status: 400 });
    }
    const sb = getAdminSupabase();
    const { data: ev } = await sb.from('events').select('id,organization_id').eq('id', eventId).single();
    if (!ev) return NextResponse.json({ error: 'Event not found' }, { status: 404 });

    const { data: existing } = await sb.from('attendees').select('id,primary_email,primary_phone,ticket_code').eq('event_id', eventId);
    const seenEmails = new Set((existing || []).map(a => (a.primary_email || '').toLowerCase()).filter(Boolean));
    const seenPhones = new Set((existing || []).map(a => a.primary_phone || '').filter(Boolean));

    const toInsert = [];
    let skipped = 0;
    let seq = (existing?.length || 0) + 1001;

    for (const r of rows) {
      const email = String(r.email || '').trim().toLowerCase();
      const phone = String(r.phone || '').trim();
      if ((email && seenEmails.has(email)) || (phone && seenPhones.has(phone))) {
        skipped++;
        continue;
      }
      if (email) seenEmails.add(email);
      if (phone) seenPhones.add(phone);
      toInsert.push({
        organization_id: ev.organization_id,
        event_id: ev.id,
        ticket_code: `RTC-${seq++}`,
        full_name: String(r.name || 'Guest').trim(),
        primary_email: email || null,
        primary_phone: phone || null,
        emails: email ? [email] : [],
        phones: phone ? [phone] : [],
        category: r.category || 'طالب جامعي',
        major: r.major || null,
      });
    }

    if (toInsert.length) {
      const { error } = await sb.from('attendees').insert(toInsert);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ imported: toInsert.length, deduplicated: skipped });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Import error' }, { status: 500 });
  }
}
