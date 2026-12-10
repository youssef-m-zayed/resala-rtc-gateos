import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { resolveOrgEvent } from '@/lib/admin-helpers';
import { finalizePaidOrderAndProvisionAttendee } from '@/lib/commerce';
import { logAudit } from '@/lib/realtime';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = await getAdminSessionFromRequest(req);
  if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

  const sb = getAdminSupabase();
  const ev = await resolveOrgEvent(sb, admin.organizationId, req.nextUrl.searchParams.get('eventId'));
  if (!ev) {
    return NextResponse.json({
      event: null,
      tiers: [],
      promoCodes: [],
      orders: [],
      agendaSessions: [],
      metrics: { grossPaidCents: 0, discountTotalCents: 0, pendingCount: 0, paidCount: 0 },
    });
  }

  const [{ data: tiers }, { data: promoCodes }, { data: orders }, { data: agendaSessions }] =
    await Promise.all([
      sb
        .from('ticket_tiers')
        .select('*')
        .eq('event_id', ev.id)
        .order('sort_order', { ascending: true }),
      sb
        .from('promo_codes')
        .select('*')
        .eq('event_id', ev.id)
        .order('created_at', { ascending: false }),
      sb
        .from('orders')
        .select('*, ticket_tiers(name), promo_codes(code)')
        .eq('event_id', ev.id)
        .order('created_at', { ascending: false })
        .limit(200),
      sb
        .from('agenda_items')
        .select('id, title, start_time, hall')
        .eq('event_id', ev.id)
        .order('sort_order', { ascending: true }),
    ]);

  const orderRows = orders || [];
  const paidOrders = orderRows.filter((o) => o.status === 'paid');
  const grossPaidCents = paidOrders.reduce((acc, o) => acc + Number(o.total_cents || 0), 0);
  const discountTotalCents = paidOrders.reduce((acc, o) => acc + Number(o.discount_cents || 0), 0);
  const pendingCount = orderRows.filter((o) => o.status === 'pending_review').length;

  return NextResponse.json({
    event: {
      id: ev.id,
      name: ev.name,
      instapay_handle: ev.instapay_handle || '',
      vodafone_cash_number: ev.vodafone_cash_number || '',
      payment_instructions: ev.payment_instructions || '',
    },
    tiers: tiers || [],
    promoCodes: promoCodes || [],
    orders: orderRows,
    agendaSessions: agendaSessions || [],
    metrics: {
      grossPaidCents,
      discountTotalCents,
      pendingCount,
      paidCount: paidOrders.length,
    },
  });
}

export async function POST(req: NextRequest) {
  const admin = await getAdminSessionFromRequest(req);
  if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

  try {
    const body = await req.json();
    const kind = String(body.kind || '').trim();
    const sb = getAdminSupabase();
    const ev = await resolveOrgEvent(sb, admin.organizationId, body.eventId ? String(body.eventId) : null);
    if (!ev) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });

    if (kind === 'tier') {
      const name = String(body.name || '').trim();
      if (!name) return NextResponse.json({ error: 'TIER_NAME_REQUIRED' }, { status: 400 });
      const priceCents = Math.max(0, Math.round(Number(body.priceEgp ?? (Number(body.priceCents || 0) / 100)) * 100));

      const { data, error } = await sb
        .from('ticket_tiers')
        .insert({
          organization_id: ev.organization_id,
          event_id: ev.id,
          name,
          description: body.description ? String(body.description).trim() : null,
          price_cents: body.priceCents !== undefined ? Math.max(0, Number(body.priceCents)) : priceCents,
          currency: String(body.currency || 'EGP').trim().toUpperCase(),
          quota: Math.max(1, Number(body.quota || 200)),
          allowed_sessions: Array.isArray(body.allowedSessions) ? body.allowedSessions.map(String) : [],
          active: body.active !== false,
          sort_order: Number(body.sortOrder || 0),
        })
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      await logAudit({
        organizationId: ev.organization_id,
        eventId: ev.id,
        actorRole: admin.role,
        action: 'commerce.tier_created',
        detail: `Created ticket tier "${data.name}" (${data.price_cents / 100} ${data.currency})`,
      });
      return NextResponse.json({ tier: data }, { status: 201 });
    }

    if (kind === 'promo') {
      const code = String(body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (code.length < 3) return NextResponse.json({ error: 'PROMO_CODE_TOO_SHORT' }, { status: 400 });
      const discountType = body.discountType === 'fixed' ? 'fixed' : 'percent';
      const rawValue = Math.max(1, Number(body.discountValue || 0));
      const discountValue =
        discountType === 'fixed'
          ? Math.round(rawValue * (body.inCents ? 1 : 100))
          : Math.min(100, Math.round(rawValue));

      const { data, error } = await sb
        .from('promo_codes')
        .insert({
          organization_id: ev.organization_id,
          event_id: ev.id,
          code,
          discount_type: discountType,
          discount_value: discountValue,
          max_uses: Math.max(1, Number(body.maxUses || 100)),
          expires_at: body.expiresAt ? String(body.expiresAt) : null,
          active: true,
        })
        .select()
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      await logAudit({
        organizationId: ev.organization_id,
        eventId: ev.id,
        actorRole: admin.role,
        action: 'commerce.promo_created',
        detail: `Created promo code ${data.code} (${data.discount_type}: ${data.discount_value})`,
      });
      return NextResponse.json({ promo: data }, { status: 201 });
    }

    return NextResponse.json({ error: 'UNSUPPORTED_KIND' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Commerce POST failed' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const admin = await getAdminSessionFromRequest(req);
  if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

  try {
    const body = await req.json();
    const kind = String(body.kind || '').trim();
    const id = String(body.id || '').trim();
    if (!id || !kind) return NextResponse.json({ error: 'kind and id required' }, { status: 400 });

    const sb = getAdminSupabase();

    if (kind === 'tier') {
      const updates: Record<string, unknown> = {};
      if (typeof body.active === 'boolean') updates.active = body.active;
      if (body.quota !== undefined) updates.quota = Math.max(1, Number(body.quota));
      if (Array.isArray(body.allowedSessions)) updates.allowed_sessions = body.allowedSessions.map(String);
      const { data, error } = await sb
        .from('ticket_tiers')
        .update(updates)
        .eq('id', id)
        .eq('organization_id', admin.organizationId)
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ tier: data });
    }

    if (kind === 'promo') {
      const updates: Record<string, unknown> = {};
      if (typeof body.active === 'boolean') updates.active = body.active;
      const { data, error } = await sb
        .from('promo_codes')
        .update(updates)
        .eq('id', id)
        .eq('organization_id', admin.organizationId)
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ promo: data });
    }

    if (kind === 'order') {
      const action = String(body.action || '').trim();
      const { data: ordCheck } = await sb
        .from('orders')
        .select('id, organization_id, event_id, tier_id, status')
        .eq('id', id)
        .eq('organization_id', admin.organizationId)
        .maybeSingle();
      if (!ordCheck) return NextResponse.json({ error: 'ORDER_NOT_FOUND' }, { status: 404 });

      if (action === 'approve') {
        const result = await finalizePaidOrderAndProvisionAttendee({
          sb,
          orderId: id,
          reviewedBy: admin.email || admin.role,
          origin: req.nextUrl.origin,
        });
        if (!result.ok) {
          return NextResponse.json({ error: result.error }, { status: result.status });
        }
        return NextResponse.json(result);
      }

      if (action === 'reject') {
        const reason = String(body.reason || 'تعذر التحقق من إيصال الدفع').trim();
        const { data, error } = await sb
          .from('orders')
          .update({
            status: 'rejected',
            reject_reason: reason,
            reviewed_by: admin.email || admin.role,
            reviewed_at: new Date().toISOString(),
          })
          .eq('id', id)
          .eq('organization_id', admin.organizationId)
          .select()
          .single();
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        await logAudit({
          organizationId: ordCheck.organization_id,
          eventId: ordCheck.event_id,
          actorRole: admin.role,
          action: 'order.rejected',
          detail: `Rejected order ${id.slice(0, 8)} (${reason})`,
        });
        return NextResponse.json({ ok: true, order: data });
      }
    }

    return NextResponse.json({ error: 'UNSUPPORTED_ACTION' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Commerce PATCH failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const admin = await getAdminSessionFromRequest(req);
  if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

  const kind = req.nextUrl.searchParams.get('kind');
  const id = req.nextUrl.searchParams.get('id');
  if (!kind || !id) return NextResponse.json({ error: 'kind and id required' }, { status: 400 });

  const table =
    kind === 'tier'
      ? 'ticket_tiers'
      : kind === 'promo'
        ? 'promo_codes'
        : kind === 'order'
          ? 'orders'
          : null;
  if (!table) return NextResponse.json({ error: 'Invalid kind' }, { status: 400 });

  const sb = getAdminSupabase();
  const { error } = await sb
    .from(table)
    .delete()
    .eq('id', id)
    .eq('organization_id', admin.organizationId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
