import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { resolveOrgEvent } from '@/lib/admin-helpers';
import { normalizeEmail, normalizePhone } from '@/lib/phone';
import { logAudit } from '@/lib/realtime';

export async function GET(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const eventId = req.nextUrl.searchParams.get('eventId');
    const sb = getAdminSupabase();
    const ev = await resolveOrgEvent(sb, admin.organizationId, eventId);
    if (!ev) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });

    const [{ data: org }, { data: attendees }, { data: checkins }, { data: certificates }] =
      await Promise.all([
        sb.from('organizations').select('id, slug, name, plan').eq('id', admin.organizationId).single(),
        sb.from('attendees').select('*').eq('event_id', ev.id),
        sb.from('checkins').select('*').eq('event_id', ev.id),
        sb.from('certificates').select('*').eq('event_id', ev.id),
      ]);

    const { hmac_secret: _secret, ...safeEvent } = ev;
    void _secret;

    return NextResponse.json({
      version: 'gateos-backup-v1',
      exportedAt: new Date().toISOString(),
      organization: org,
      event: safeEvent,
      attendees: attendees || [],
      checkins: checkins || [],
      certificates: certificates || [],
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Backup export failed' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const body = await req.json();
    const eventId = body.eventId ? String(body.eventId) : null;
    const rawAttendees = Array.isArray(body.attendees) ? body.attendees : [];

    if (!rawAttendees.length) {
      return NextResponse.json({ error: 'attendees[] required in JSON backup' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const ev = await resolveOrgEvent(sb, admin.organizationId, eventId);
    if (!ev) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });

    const rows = rawAttendees.slice(0, 5000).map((a: Record<string, unknown>, idx: number) => {
      const emails = Array.isArray(a.emails)
        ? a.emails.map((e) => normalizeEmail(String(e))).filter((e) => e.includes('@'))
        : a.primary_email
          ? [normalizeEmail(String(a.primary_email))]
          : [];
      const phones = Array.isArray(a.phones)
        ? a.phones.map((p) => normalizePhone(String(p))).filter((p) => p.length >= 7)
        : a.primary_phone
          ? [normalizePhone(String(a.primary_phone))]
          : [];
      return {
        organization_id: ev.organization_id,
        event_id: ev.id,
        ticket_code: String(a.ticket_code || `RTC-R${Date.now().toString().slice(-4)}-${idx + 1}`),
        full_name: String(a.full_name || a.name || 'مشارك'),
        primary_email: emails[0] || null,
        primary_phone: phones[0] || null,
        emails,
        phones,
        category: String(a.category || 'طالب جامعي'),
        major: a.major ? String(a.major) : null,
        notes: a.notes ? String(a.notes) : null,
        source: 'backup_restore',
        tags: Array.isArray(a.tags) ? a.tags.map(String) : [],
      };
    });

    let restored = 0;
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200);
      const { error } = await sb
        .from('attendees')
        .upsert(chunk, { onConflict: 'event_id,ticket_code' });
      if (!error) restored += chunk.length;
    }

    await logAudit({
      organizationId: ev.organization_id,
      eventId: ev.id,
      actorRole: admin.role,
      action: 'backup.restored',
      detail: `Restored/upserted ${restored} attendee records from JSON snapshot`,
    });

    return NextResponse.json({ ok: true, restored });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Restore failed' },
      { status: 500 }
    );
  }
}
