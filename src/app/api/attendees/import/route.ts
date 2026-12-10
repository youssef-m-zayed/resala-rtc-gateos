import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { normalizeEmail, normalizePhone, parseCsvRecords, splitContacts } from '@/lib/phone';
import { getAdminSessionFromRequest } from '@/lib/session';
import { resolveOrgEvent } from '@/lib/admin-helpers';
import { logAudit } from '@/lib/realtime';
import { emitDomainEvent } from '@/lib/event-bus';

const BATCH_SIZE = 200;

interface IncomingRow {
  name?: string;
  email?: string;
  phone?: string;
  emails?: string[];
  phones?: string[];
  category?: string;
  major?: string;
  volunteerInterest?: boolean;
}

/**
 * Smart Deduplicating Batch Importer for 800 to 10,000+ Google Forms / CSV Rows
 */
export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const body = await req.json();
    const { eventId, csvText, rows: rawRows } = body;

    let incoming: IncomingRow[] = Array.isArray(rawRows) ? rawRows : [];
    if (typeof csvText === 'string' && csvText.trim()) {
      const parsed = parseCsvRecords(csvText);
      incoming = parsed.rows;
    }

    if (!incoming.length) {
      return NextResponse.json({ error: 'csvText or non-empty rows[] required' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const ev = await resolveOrgEvent(sb, admin.organizationId, eventId ? String(eventId) : null);
    if (!ev) return NextResponse.json({ error: 'Event not found' }, { status: 404 });

    const { data: existing } = await sb
      .from('attendees')
      .select('id, ticket_code, primary_email, primary_phone, emails, phones, tags')
      .eq('event_id', ev.id);

    type ExistingRow = NonNullable<typeof existing>[number];
    const emailMap = new Map<string, ExistingRow>();
    const phoneMap = new Map<string, ExistingRow>();
    const usedCodes = new Set<string>();

    for (const row of existing || []) {
      usedCodes.add(row.ticket_code);
      const allEmails = Array.from(
        new Set([row.primary_email, ...(Array.isArray(row.emails) ? row.emails : [])].filter(Boolean))
      );
      const allPhones = Array.from(
        new Set([row.primary_phone, ...(Array.isArray(row.phones) ? row.phones : [])].filter(Boolean))
      );
      for (const em of allEmails) emailMap.set(normalizeEmail(String(em)), row);
      for (const ph of allPhones) {
        const norm = normalizePhone(String(ph));
        if (norm) phoneMap.set(norm, row);
      }
    }

    let seq = (existing?.length || 0) + 1001;
    const nextCode = () => {
      let candidate = `RTC-${seq++}`;
      while (usedCodes.has(candidate)) candidate = `RTC-${seq++}`;
      usedCodes.add(candidate);
      return candidate;
    };

    const toInsert: Array<Record<string, unknown>> = [];
    const mergeUpdates = new Map<string, { emails: Set<string>; phones: Set<string>; tags: Set<string> }>();
    let deduplicated = 0;

    for (const r of incoming) {
      const rawEmails = [
        ...(Array.isArray(r.emails) ? r.emails : []),
        ...(r.email ? splitContacts(String(r.email)) : []),
      ]
        .map(normalizeEmail)
        .filter((e) => e.includes('@'));

      const rawPhones = [
        ...(Array.isArray(r.phones) ? r.phones : []),
        ...(r.phone ? splitContacts(String(r.phone)) : []),
      ]
        .map(normalizePhone)
        .filter((p) => p.length >= 7);

      const emails = Array.from(new Set(rawEmails));
      const phones = Array.from(new Set(rawPhones));

      let matched: ExistingRow | undefined;
      for (const em of emails) {
        matched = emailMap.get(em);
        if (matched) break;
      }
      if (!matched) {
        for (const ph of phones) {
          matched = phoneMap.get(ph);
          if (matched) break;
        }
      }

      if (matched) {
        deduplicated++;
        let pending = mergeUpdates.get(matched.id);
        if (!pending) {
          pending = {
            emails: new Set(
              [matched.primary_email, ...(Array.isArray(matched.emails) ? matched.emails : [])]
                .filter(Boolean)
                .map((x) => normalizeEmail(String(x)))
            ),
            phones: new Set(
              [matched.primary_phone, ...(Array.isArray(matched.phones) ? matched.phones : [])]
                .filter(Boolean)
                .map((x) => normalizePhone(String(x)))
            ),
            tags: new Set(Array.isArray(matched.tags) ? matched.tags.map(String) : []),
          };
          mergeUpdates.set(matched.id, pending);
        }
        emails.forEach((em) => {
          pending!.emails.add(em);
          emailMap.set(em, matched!);
        });
        phones.forEach((ph) => {
          pending!.phones.add(ph);
          phoneMap.set(ph, matched!);
        });
        if (r.volunteerInterest) pending.tags.add('volunteer_opt_in');
        continue;
      }

      const code = nextCode();
      const newRow = {
        organization_id: ev.organization_id,
        event_id: ev.id,
        ticket_code: code,
        full_name: String(r.name || 'مشارك').trim() || 'مشارك',
        primary_email: emails[0] || null,
        primary_phone: phones[0] || null,
        emails,
        phones,
        category: String(r.category || 'طالب جامعي').trim() || 'طالب جامعي',
        major: r.major ? String(r.major).trim() : null,
        tags: r.volunteerInterest ? ['volunteer_opt_in'] : [],
      };
      toInsert.push(newRow);

      // Register in-memory so duplicate rows within the same CSV merge into this new row
      const virtualRow: ExistingRow = {
        id: `pending:${code}`,
        ticket_code: code,
        primary_email: newRow.primary_email,
        primary_phone: newRow.primary_phone,
        emails,
        phones,
        tags: newRow.tags,
      };
      emails.forEach((em) => emailMap.set(em, virtualRow));
      phones.forEach((ph) => phoneMap.set(ph, virtualRow));
    }

    // Batch insert (200 rows per chunk)
    let imported = 0;
    for (let i = 0; i < toInsert.length; i += BATCH_SIZE) {
      const chunk = toInsert.slice(i, i + BATCH_SIZE);
      const { error } = await sb.from('attendees').insert(chunk);
      if (error) {
        return NextResponse.json({ error: error.message, imported }, { status: 500 });
      }
      imported += chunk.length;
    }

    // Apply merged contact updates for deduplicated existing attendees
    let merged = 0;
    for (const [id, data] of mergeUpdates.entries()) {
      if (id.startsWith('pending:')) continue;
      const emailArr = Array.from(data.emails);
      const phoneArr = Array.from(data.phones);
      await sb
        .from('attendees')
        .update({
          primary_email: emailArr[0] || null,
          primary_phone: phoneArr[0] || null,
          emails: emailArr,
          phones: phoneArr,
          tags: Array.from(data.tags),
        })
        .eq('id', id);
      merged++;
    }

    await logAudit({
      organizationId: ev.organization_id,
      eventId: ev.id,
      actorRole: admin.role,
      action: 'attendees.imported',
      detail: `Imported ${imported} attendees (deduplicated ${deduplicated}, merged ${merged})`,
      metadata: { imported, deduplicated, merged, totalInput: incoming.length },
    });

    if (imported > 0) {
      await emitDomainEvent({
        organizationId: ev.organization_id,
        eventId: ev.id,
        eventType: 'attendee.registered',
        payload: {
          batchImport: true,
          importedCount: imported,
          deduplicated,
          merged,
          source: 'csv',
        },
      });
    }

    return NextResponse.json({
      imported,
      deduplicated,
      merged,
      batches: Math.ceil(toInsert.length / BATCH_SIZE),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Import error' },
      { status: 500 }
    );
  }
}
