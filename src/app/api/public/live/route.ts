import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { resolvePublicEvent } from '@/lib/admin-helpers';
import { checkRateLimit, getClientIp, getStaffSessionFromRequest } from '@/lib/session';

export const dynamic = 'force-dynamic';

async function broadcastLiveQuestionUpdate(eventId: string) {
  try {
    const sb = getAdminSupabase();
    const channel = sb.channel('gateos-live');
    await channel.httpSend('live_question_updated', { eventId, at: new Date().toISOString() });
    await sb.removeChannel(channel);
  } catch {
    // Non-fatal
  }
}

export async function GET(req: NextRequest) {
  try {
    const eventRef = req.nextUrl.searchParams.get('event') || req.nextUrl.searchParams.get('eventId');
    const includeAllParam = req.nextUrl.searchParams.get('includeAll') === '1';

    const sb = getAdminSupabase();
    const ev = await resolvePublicEvent(sb, eventRef);
    if (!ev) {
      return NextResponse.json({ event: null, questions: [], currentAgenda: null, canModerate: false });
    }

    const staff = await getStaffSessionFromRequest(req);
    const canModerate = Boolean(
      staff &&
        staff.organizationId === ev.organization_id &&
        ['super_admin', 'event_admin', 'pr_coordinator', 'media_team'].includes(staff.role)
    );

    let qQuery = sb
      .from('live_questions')
      .select('id, attendee_name, question, upvotes, status, created_at')
      .eq('event_id', ev.id);

    if (!(includeAllParam && canModerate)) {
      qQuery = qQuery.in('status', ['approved', 'featured', 'answered']);
    }

    const [{ data: qRows }, { data: agendaRows }] = await Promise.all([
      qQuery.order('upvotes', { ascending: false }).order('created_at', { ascending: false }).limit(80),
      sb
        .from('agenda_items')
        .select('id, title, start_time, end_time, hall, live_status, speakers(full_name, title)')
        .eq('event_id', ev.id)
        .order('sort_order', { ascending: true }),
    ]);

    const currentAgenda =
      (agendaRows || []).find((a) => a.live_status === 'live') ||
      (agendaRows || []).find((a) => a.live_status === 'upcoming') ||
      null;

    // Sort featured to the top on public list
    const questions = (qRows || []).sort((a, b) => {
      if (a.status === 'featured' && b.status !== 'featured') return -1;
      if (b.status === 'featured' && a.status !== 'featured') return 1;
      return b.upvotes - a.upvotes;
    });

    return NextResponse.json({
      event: {
        id: ev.id,
        slug: ev.slug,
        name: ev.name,
        event_date: ev.event_date,
        event_time: ev.event_time,
        venue: ev.venue,
        accent_color: ev.accent_color,
        logo_url: ev.logo_url,
        live_announcement: ev.live_announcement || '',
      },
      currentAgenda,
      questions,
      canModerate,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load live hall Q&A' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const body = await req.json();
    const action = String(body.action || 'ask').trim();
    const sb = getAdminSupabase();

    if (action === 'upvote') {
      const rl = checkRateLimit(`live-up:${ip}`, 40, 60_000);
      if (!rl.ok) {
        return NextResponse.json({ error: 'تمهل قليلاً قبل التصويت مرة أخرى' }, { status: 429 });
      }
      const questionId = String(body.questionId || '').trim();
      if (!questionId) return NextResponse.json({ error: 'QUESTION_ID_REQUIRED' }, { status: 400 });

      const { data: q } = await sb
        .from('live_questions')
        .select('id, event_id, upvotes')
        .eq('id', questionId)
        .maybeSingle();
      if (!q) return NextResponse.json({ error: 'QUESTION_NOT_FOUND' }, { status: 404 });

      const { data: updated, error } = await sb
        .from('live_questions')
        .update({ upvotes: Number(q.upvotes || 0) + 1 })
        .eq('id', q.id)
        .select('id, upvotes, status')
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });

      await broadcastLiveQuestionUpdate(q.event_id);
      return NextResponse.json({ ok: true, question: updated });
    }

    // Submit a new question
    const rl = checkRateLimit(`live-ask:${ip}`, 10, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: 'تم إرسال أسئلة كثيرة مؤخراً، حاول بعد دقيقة' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const ev = await resolvePublicEvent(sb, body.eventId || body.eventSlug || null);
    if (!ev) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });

    const attendeeName = String(body.attendeeName || '').trim();
    const question = String(body.question || '').trim();
    if (attendeeName.length < 2) {
      return NextResponse.json({ error: 'أدخل اسمك (حرفان على الأقل)' }, { status: 400 });
    }
    if (question.length < 5 || question.length > 500) {
      return NextResponse.json({ error: 'يجب أن يكون السؤال بين 5 و 500 حرف' }, { status: 400 });
    }

    const { data, error } = await sb
      .from('live_questions')
      .insert({
        organization_id: ev.organization_id,
        event_id: ev.id,
        attendee_name: attendeeName,
        question,
        upvotes: 1,
        status: 'pending',
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await broadcastLiveQuestionUpdate(ev.id);
    return NextResponse.json({ ok: true, question: data }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Live action failed' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const staff = await getStaffSessionFromRequest(req);
    if (!staff) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    if (!['super_admin', 'event_admin', 'pr_coordinator', 'media_team'].includes(staff.role)) {
      return NextResponse.json({ error: 'FORBIDDEN_ROLE' }, { status: 403 });
    }

    const body = await req.json();
    const id = String(body.id || '').trim();
    const status = String(body.status || '').trim();
    if (!id || !['pending', 'approved', 'featured', 'answered'].includes(status)) {
      return NextResponse.json({ error: 'INVALID_MODERATION_PAYLOAD' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    const { data: q } = await sb
      .from('live_questions')
      .select('id, event_id, organization_id')
      .eq('id', id)
      .eq('organization_id', staff.organizationId)
      .maybeSingle();

    if (!q) return NextResponse.json({ error: 'QUESTION_NOT_FOUND' }, { status: 404 });

    if (status === 'featured') {
      await sb
        .from('live_questions')
        .update({ status: 'approved' })
        .eq('event_id', q.event_id)
        .eq('status', 'featured');
    }

    const { data: updated, error } = await sb
      .from('live_questions')
      .update({ status })
      .eq('id', q.id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await broadcastLiveQuestionUpdate(q.event_id);
    return NextResponse.json({ ok: true, question: updated });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Moderation failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const staff = await getStaffSessionFromRequest(req);
  if (!staff) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  if (!['super_admin', 'event_admin', 'pr_coordinator', 'media_team'].includes(staff.role)) {
    return NextResponse.json({ error: 'FORBIDDEN_ROLE' }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

  const sb = getAdminSupabase();
  const { data: deleted, error } = await sb
    .from('live_questions')
    .delete()
    .eq('id', id)
    .eq('organization_id', staff.organizationId)
    .select('event_id')
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (deleted?.event_id) await broadcastLiveQuestionUpdate(deleted.event_id);
  return NextResponse.json({ ok: true });
}
