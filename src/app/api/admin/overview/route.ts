import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { signTicket } from '@/lib/crypto';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const sb = getAdminSupabase();
    const { data: org } = await sb
      .from('organizations')
      .select('id, slug, name, logo_url, accent_color, plan')
      .eq('id', admin.organizationId)
      .maybeSingle();

    const { data: ev } = await sb
      .from('events')
      .select('id, organization_id, slug, name, event_date, event_time, venue, capacity, accent_color, logo_url, hmac_secret, kiosk_pin, categories, signatory_name, signatory_title, created_at')
      .eq('organization_id', admin.organizationId)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (!ev) {
      return NextResponse.json({
        organization: org,
        event: null,
        attendees: [],
        webhooks: [],
        auditLogs: [],
        stats: null,
      });
    }

    const [{ data: attendees }, { data: checkins }, { data: certs }, { data: webhooks }, { data: auditLogs }] =
      await Promise.all([
        sb
          .from('attendees')
          .select('id, ticket_code, full_name, primary_email, primary_phone, emails, phones, category, major, tags, ticket_sent_at, walk_in, created_at')
          .eq('event_id', ev.id)
          .order('created_at', { ascending: false })
          .limit(5000),
        sb
          .from('checkins')
          .select('attendee_id, gate_name, scanned_at, offline_synced')
          .eq('event_id', ev.id),
        sb
          .from('certificates')
          .select('attendee_id, serial_number, sha256_hash, status, override_reason, issued_at, revoked_at, revoke_reason')
          .eq('event_id', ev.id),
        sb
          .from('webhook_endpoints')
          .select('id, url, events, active, created_at')
          .eq('organization_id', ev.organization_id)
          .order('created_at', { ascending: false }),
        sb
          .from('audit_logs')
          .select('id, actor_role, action, detail, metadata, created_at')
          .eq('organization_id', ev.organization_id)
          .order('created_at', { ascending: false })
          .limit(80),
      ]);

    const checkinMap = new Map((checkins || []).map((c) => [c.attendee_id, c]));
    const certMap = new Map((certs || []).map((c) => [c.attendee_id, c]));

    const categoryBreakdown: Record<string, { registered: number; checkedIn: number }> = {};
    const hourlyBreakdown: Record<string, number> = {};
    let ticketsSent = 0;
    let checkedInCount = 0;
    let certificatesIssued = 0;
    let walkInCount = 0;
    let volunteerOptInCount = 0;

    const enriched = (attendees || []).map((a) => {
      const chk = checkinMap.get(a.id) || null;
      const cert = certMap.get(a.id) || null;
      const tags: string[] = Array.isArray(a.tags) ? a.tags.map(String) : [];

      if (a.ticket_sent_at) ticketsSent++;
      if (a.walk_in) walkInCount++;
      if (tags.includes('volunteer_opt_in')) volunteerOptInCount++;

      const cat = a.category || 'عام';
      if (!categoryBreakdown[cat]) categoryBreakdown[cat] = { registered: 0, checkedIn: 0 };
      categoryBreakdown[cat].registered++;

      if (chk) {
        checkedInCount++;
        categoryBreakdown[cat].checkedIn++;
        const hourLabel = `${String(new Date(chk.scanned_at).getHours()).padStart(2, '0')}:00`;
        hourlyBreakdown[hourLabel] = (hourlyBreakdown[hourLabel] || 0) + 1;
      }

      if (cert && cert.status === 'valid') certificatesIssued++;

      return {
        ...a,
        emails: Array.isArray(a.emails) ? a.emails : a.primary_email ? [a.primary_email] : [],
        phones: Array.isArray(a.phones) ? a.phones : a.primary_phone ? [a.primary_phone] : [],
        tags,
        qrToken: signTicket(ev.hmac_secret, ev.id, a.ticket_code),
        checkedIn: Boolean(chk),
        gateName: chk?.gate_name || null,
        scannedAt: chk?.scanned_at || null,
        certificate: cert,
      };
    });

    const { hmac_secret: _secret, ...safeEvent } = ev;
    void _secret;

    return NextResponse.json({
      organization: org,
      event: safeEvent,
      attendees: enriched,
      webhooks: webhooks || [],
      auditLogs: auditLogs || [],
      stats: {
        totalRegistered: enriched.length,
        ticketsSent,
        checkedInCount,
        certificatesIssued,
        walkInCount,
        volunteerOptInCount,
        categoryBreakdown,
        hourlyBreakdown,
      },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Admin overview failed' },
      { status: 500 }
    );
  }
}
