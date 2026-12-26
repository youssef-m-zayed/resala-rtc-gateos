import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { signTicket } from '@/lib/crypto';
import { resolveOrgEvent } from '@/lib/admin-helpers';
import { loadOrganizationSenders } from '@/lib/email-router';
import { computeSessionStatsAndHours } from '@/lib/sessions-cme';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const requestedEventId = req.nextUrl.searchParams.get('eventId');
    const sb = getAdminSupabase();

    const [{ data: org }, { data: allEventsRaw }] = await Promise.all([
      sb
        .from('organizations')
        .select('id, slug, name, logo_url, accent_color, custom_domain, plan')
        .eq('id', admin.organizationId)
        .maybeSingle(),
      sb
        .from('events')
        .select(
          'id, organization_id, slug, name, event_date, event_time, venue, capacity, accent_color, logo_url, kiosk_pin, categories, signatory_name, signatory_title, status, allow_public_registration, email_routing_strategy, email_subject_template, email_body_template, whatsapp_template, custom_fields, live_announcement, projector_show_counts, social_share_template, networking_enabled, instapay_handle, vodafone_cash_number, payment_instructions, created_at'
        )
        .eq('organization_id', admin.organizationId)
        .order('created_at', { ascending: true }),
    ]);

    const ev = await resolveOrgEvent(sb, admin.organizationId, requestedEventId);
    const events = allEventsRaw || [];

    if (!ev) {
      return NextResponse.json({
        organization: org,
        events,
        event: null,
        attendees: [],
        webhooks: [],
        auditLogs: [],
        emailSenders: [],
        campaigns: [],
        emailLogs: [],
        teamMembers: [],
        apiKeys: [],
        stats: null,
      });
    }

    const [
      { data: attendees },
      { data: checkins },
      { data: certs },
      { data: webhooks },
      { data: auditLogs },
      emailSendersRaw,
      { data: campaigns },
      { data: emailLogs },
      { data: teamMembers },
      { data: apiKeys },
      { data: ticketTiers },
      { data: promoCodes },
      { data: paidOrders },
      { data: sponsors },
      { data: exhibitorLeads },
      { data: agendaRows },
      { data: sessionLogs },
      { data: speakersRows },
      { data: tasksRows },
      { data: incidentsRows },
      { data: domainEventsRows },
    ] = await Promise.all([
      sb
        .from('attendees')
        .select(
          'id, ticket_code, full_name, primary_email, primary_phone, emails, phones, category, major, tags, ticket_sent_at, walk_in, notes, source, nps_score, custom_data, created_at'
        )
        .eq('event_id', ev.id)
        .order('created_at', { ascending: false })
        .limit(10000),
      sb
        .from('checkins')
        .select('attendee_id, gate_name, scanned_at, offline_synced')
        .eq('event_id', ev.id),
      sb
        .from('certificates')
        .select(
          'attendee_id, serial_number, sha256_hash, status, override_reason, issued_at, revoked_at, revoke_reason'
        )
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
        .limit(100),
      loadOrganizationSenders(admin.organizationId),
      sb
        .from('email_campaigns')
        .select('*')
        .eq('event_id', ev.id)
        .order('created_at', { ascending: false })
        .limit(30),
      sb
        .from('email_logs')
        .select(
          'id, campaign_id, attendee_id, sender_id, recipient_email, subject, template_type, provider, status, error_detail, attempts, sent_at, created_at'
        )
        .eq('event_id', ev.id)
        .order('created_at', { ascending: false })
        .limit(100),
      sb
        .from('organization_members')
        .select('id, email, full_name, role, committee, assigned_zone, shift_start, shift_end, shift_checked_in_at, sponsor_id, created_at')
        .eq('organization_id', ev.organization_id)
        .order('created_at', { ascending: true }),
      sb
        .from('api_keys')
        .select('id, name, key_prefix, scopes, last_used_at, revoked_at, created_at')
        .eq('organization_id', ev.organization_id)
        .order('created_at', { ascending: false }),
      sb.from('ticket_tiers').select('id, name, price_cents, currency, sold_count').eq('event_id', ev.id).order('sort_order', { ascending: true }),
      sb.from('promo_codes').select('id, code, used_count, max_uses').eq('event_id', ev.id),
      sb.from('orders').select('id, tier_id, promo_code_id, total_cents, discount_cents, currency').eq('event_id', ev.id).eq('status', 'paid'),
      sb.from('sponsors').select('id, name, tier, logo_url, website_url').eq('event_id', ev.id).order('sort_order', { ascending: true }),
      sb.from('exhibitor_leads').select('sponsor_id, rating').eq('event_id', ev.id),
      sb.from('agenda_items').select('id, title, start_time, end_time, hall').eq('event_id', ev.id).order('sort_order', { ascending: true }),
      sb.from('session_checkins').select('attendee_id, agenda_item_id, direction, scanned_at').eq('event_id', ev.id),
      sb
        .from('speakers')
        .select('id, full_name, title, organization_name, assigned_pr_name, status, slides_url, self_service_token')
        .eq('event_id', ev.id)
        .order('created_at', { ascending: true }),
      sb
        .from('event_tasks')
        .select('id, title, committee, owner_member_id, status, priority')
        .eq('event_id', ev.id)
        .order('created_at', { ascending: false })
        .limit(50),
      sb
        .from('event_incidents')
        .select('id, reporter_name, zone, severity, status, description, created_at')
        .eq('event_id', ev.id)
        .order('created_at', { ascending: false })
        .limit(20),
      sb
        .from('domain_events')
        .select('id, event_type, status, payload, created_at')
        .eq('organization_id', ev.organization_id)
        .order('created_at', { ascending: false })
        .limit(15),
    ]);

    const checkinMap = new Map((checkins || []).map((c) => [c.attendee_id, c]));
    const certMap = new Map((certs || []).map((c) => [c.attendee_id, c]));

    const categoryBreakdown: Record<string, { registered: number; checkedIn: number }> = {};
    const hourlyBreakdown: Record<string, number> = {};
    const gateBreakdown: Record<string, number> = {};
    const sourceBreakdown: Record<string, number> = {};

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

      const src = a.walk_in ? 'walk_in' : a.source || 'csv';
      sourceBreakdown[src] = (sourceBreakdown[src] || 0) + 1;

      const cat = a.category || 'عام';
      if (!categoryBreakdown[cat]) categoryBreakdown[cat] = { registered: 0, checkedIn: 0 };
      categoryBreakdown[cat].registered++;

      if (chk) {
        checkedInCount++;
        categoryBreakdown[cat].checkedIn++;
        const gate = chk.gate_name || 'البوابة الرئيسية';
        gateBreakdown[gate] = (gateBreakdown[gate] || 0) + 1;
        const hourLabel = `${String(new Date(chk.scanned_at).getHours()).padStart(2, '0')}:00`;
        hourlyBreakdown[hourLabel] = (hourlyBreakdown[hourLabel] || 0) + 1;
      }

      if (cert && cert.status === 'valid') certificatesIssued++;

      return {
        ...a,
        emails: Array.isArray(a.emails) ? a.emails : a.primary_email ? [a.primary_email] : [],
        phones: Array.isArray(a.phones) ? a.phones : a.primary_phone ? [a.primary_phone] : [],
        tags,
        notes: a.notes || null,
        source: a.source || (a.walk_in ? 'walk_in' : 'csv'),
        nps_score: a.nps_score ?? null,
        custom_data: a.custom_data || {},
        qrToken: signTicket(ev.hmac_secret, ev.id, a.ticket_code),
        checkedIn: Boolean(chk),
        gateName: chk?.gate_name || null,
        scannedAt: chk?.scanned_at || null,
        certificate: cert,
      };
    });

    const sanitizedSenders = emailSendersRaw.map((s) => ({
      id: s.id,
      source: s.source,
      label: s.label,
      provider: s.provider,
      fromName: s.fromName,
      fromEmail: s.fromEmail,
      replyTo: s.replyTo || null,
      dailyLimit: s.dailyLimit,
      sentToday: s.sentToday,
      remainingToday: Math.max(0, s.dailyLimit - s.sentToday),
      priority: s.priority,
      active: s.active,
      consecutiveFailures: s.consecutiveFailures,
      cooldownUntil: s.cooldownUntil,
      lastError: s.lastError,
      lastSuccessAt: s.lastSuccessAt,
    }));

    const activePoolSenders = sanitizedSenders.filter((s) => s.active);
    const poolDailyCapacity = activePoolSenders.reduce((sum, s) => sum + s.dailyLimit, 0);
    const poolSentToday = activePoolSenders.reduce((sum, s) => sum + s.sentToday, 0);
    const emailSentTotal = (emailLogs || []).filter((l) => l.status === 'sent').length;
    const emailFailedTotal = (emailLogs || []).filter((l) => l.status === 'failed').length;

    // Advanced SaaS BI Calculations
    const cutoff15m = Date.now() - 15 * 60_000;
    const scansLast15Min = (checkins || []).filter((c) => new Date(c.scanned_at).getTime() >= cutoff15m).length;
    const peakHourMax = Math.max(0, ...Object.values(hourlyBreakdown));
    const gateVelocityPerMin = Number(Math.max(scansLast15Min / 15, peakHourMax / 60).toFixed(2));

    const orderRows = paidOrders || [];
    const netRevenueCents = orderRows.reduce((sum, o) => sum + Number(o.total_cents || 0), 0);
    const promoDiscountCents = orderRows.reduce((sum, o) => sum + Number(o.discount_cents || 0), 0);
    const revenueByTier = (ticketTiers || []).map((tItem) => {
      const matching = orderRows.filter((o) => o.tier_id === tItem.id);
      return {
        name: tItem.name,
        soldCount: tItem.sold_count || matching.length,
        revenueCents: matching.reduce((s, o) => s + Number(o.total_cents || 0), 0),
        currency: tItem.currency || 'EGP',
      };
    });
    const promoUsage = (promoCodes || []).map((p) => ({
      code: p.code,
      usedCount: p.used_count || 0,
      maxUses: p.max_uses || 0,
    }));

    const leadList = exhibitorLeads || [];
    const sponsorFootfall = (sponsors || []).map((sp) => {
      const spLeads = leadList.filter((l) => l.sponsor_id === sp.id);
      const avgRating =
        spLeads.length > 0
          ? Number((spLeads.reduce((s, l) => s + Number(l.rating || 0), 0) / spLeads.length).toFixed(1))
          : null;
      return { name: sp.name, tier: sp.tier, leadsCount: spLeads.length, avgRating };
    });

    const { bySession } = computeSessionStatsAndHours(sessionLogs || [], agendaRows || []);
    const sessionOccupancy = (agendaRows || []).map((a) => ({
      id: a.id,
      title: a.title,
      hall: a.hall,
      insideCount: bySession.get(a.id)?.insideCount || 0,
      totalEntered: bySession.get(a.id)?.totalEntered || 0,
    }));

    // Real registration + check-in time-series for Recharts AreaChart
    const allTimestamps = [
      ...(attendees || []).map((a) => new Date(a.created_at).getTime()),
      ...(checkins || []).map((c) => new Date(c.scanned_at).getTime()),
    ].filter((t) => Number.isFinite(t));

    const spanMs =
      allTimestamps.length > 1 ? Math.max(...allTimestamps) - Math.min(...allTimestamps) : 0;
    const useHourlyBuckets = spanMs <= 36 * 3600_000;
    const timelineMap = new Map<string, { sortKey: string; label: string; registered: number; checkedIn: number }>();

    const toBucket = (iso: string) => {
      const d = new Date(iso);
      if (useHourlyBuckets) {
        const hh = String(d.getHours()).padStart(2, '0');
        const mmDd = `${d.getMonth() + 1}/${d.getDate()}`;
        return { key: `${d.toISOString().slice(0, 13)}`, label: `${mmDd} ${hh}:00` };
      }
      const key = d.toISOString().slice(0, 10);
      return { key, label: `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` };
    };

    for (const a of attendees || []) {
      const { key, label } = toBucket(a.created_at);
      const cur = timelineMap.get(key) || { sortKey: key, label, registered: 0, checkedIn: 0 };
      cur.registered += 1;
      timelineMap.set(key, cur);
    }
    for (const c of checkins || []) {
      const { key, label } = toBucket(c.scanned_at);
      const cur = timelineMap.get(key) || { sortKey: key, label, registered: 0, checkedIn: 0 };
      cur.checkedIn += 1;
      timelineMap.set(key, cur);
    }

    const sortedTimeline = Array.from(timelineMap.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .slice(-16)
      .map(({ label, registered, checkedIn }) => ({ label, registered, checkedIn }));

    const timelineSeries =
      sortedTimeline.length === 1
        ? [{ label: 'Start', registered: 0, checkedIn: 0 }, ...sortedTimeline]
        : sortedTimeline;

    const { hmac_secret: _secret, ...safeEvent } = ev;
    void _secret;

    return NextResponse.json({
      organization: org,
      events,
      event: safeEvent,
      attendees: enriched,
      webhooks: webhooks || [],
      auditLogs: auditLogs || [],
      emailSenders: sanitizedSenders,
      campaigns: campaigns || [],
      emailLogs: emailLogs || [],
      teamMembers: teamMembers || [],
      apiKeys: apiKeys || [],
      sponsors: sponsors || [],
      speakers: speakersRows || [],
      opsTasks: tasksRows || [],
      opsIncidents: incidentsRows || [],
      domainEvents: domainEventsRows || [],
      stats: {
        totalRegistered: enriched.length,
        ticketsSent,
        checkedInCount,
        certificatesIssued,
        walkInCount,
        volunteerOptInCount,
        categoryBreakdown,
        hourlyBreakdown,
        gateBreakdown,
        sourceBreakdown,
        emailStats: {
          activeSenders: activePoolSenders.length,
          poolDailyCapacity,
          poolSentToday,
          poolRemainingToday: Math.max(0, poolDailyCapacity - poolSentToday),
          recentSent: emailSentTotal,
          recentFailed: emailFailedTotal,
        },
        bi: {
          gateVelocityPerMin,
          scansLast15Min,
          netRevenueCents,
          promoDiscountCents,
          revenueByTier,
          promoUsage,
          sponsorFootfall,
          sessionOccupancy,
          timelineSeries,
        },
      },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Admin overview failed' },
      { status: 500 }
    );
  }
}
