import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getAdminSessionFromRequest } from '@/lib/session';
import { hashApiKey } from '@/lib/crypto';
import { logAudit } from '@/lib/realtime';

const VALID_ROLES = [
  'super_admin',
  'event_admin',
  'pr_coordinator',
  'logistics_lead',
  'gate_staff',
  'cert_officer',
  'media_team',
  'exhibitor',
] as const;

export async function GET(req: NextRequest) {
  const admin = await getAdminSessionFromRequest(req);
  if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

  const sb = getAdminSupabase();
  const { data, error } = await sb
    .from('organization_members')
    .select('id, user_id, email, full_name, role, committee, assigned_zone, shift_start, shift_end, shift_checked_in_at, created_at')
    .eq('organization_id', admin.organizationId)
    .order('created_at', { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ members: data || [] });
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    const fullName = String(body.fullName || '').trim();
    const role = String(body.role || 'gate_staff');
    const password = String(body.password || body.personalPin || '').trim();
    const committee = body.committee ? String(body.committee).trim() : null;
    const assignedZone = body.assignedZone ? String(body.assignedZone).trim() : null;
    const shiftStart = body.shiftStart ? String(body.shiftStart).trim() : null;
    const shiftEnd = body.shiftEnd ? String(body.shiftEnd).trim() : null;
    const sponsorId = body.sponsorId ? String(body.sponsorId).trim() : null;

    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'VALID_EMAIL_REQUIRED' }, { status: 400 });
    }
    if (!VALID_ROLES.includes(role as (typeof VALID_ROLES)[number])) {
      return NextResponse.json({ error: 'INVALID_ROLE' }, { status: 400 });
    }

    const sb = getAdminSupabase();
    let userId: string = crypto.randomUUID();
    let authCreated = false;
    let accessPinHash: string | null = null;

    if (password.length >= 4) {
      accessPinHash = hashApiKey(password);
    }

    if (password.length >= 6) {
      const { data: createdAuth, error: authErr } = await sb.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName || email },
      });
      if (!authErr && createdAuth.user) {
        userId = createdAuth.user.id;
        authCreated = true;
      }
    }

    const rowPayload: Record<string, unknown> = {
      organization_id: admin.organizationId,
      user_id: userId,
      email,
      full_name: fullName || null,
      role,
      committee,
      assigned_zone: assignedZone,
      shift_start: shiftStart,
      shift_end: shiftEnd,
      sponsor_id: sponsorId,
    };
    if (accessPinHash) rowPayload.access_pin_hash = accessPinHash;

    const { data, error } = await sb
      .from('organization_members')
      .upsert(rowPayload, { onConflict: 'organization_id,email' })
      .select('id, email, full_name, role, committee, assigned_zone, shift_start, shift_end, shift_checked_in_at, sponsor_id, created_at')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: admin.organizationId,
      actorRole: admin.role,
      action: 'team.member_saved',
      detail: `Saved ${email} as ${role}${committee ? ` (${committee})` : ''}${authCreated ? ' + Auth' : ''}`,
    });

    return NextResponse.json({ member: data, authCreated }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save team member' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const body = await req.json();
    const id = String(body.id || '').trim();
    if (!id) return NextResponse.json({ error: 'MEMBER_ID_REQUIRED' }, { status: 400 });

    const updates: Record<string, unknown> = {};
    if (body.role) {
      if (!VALID_ROLES.includes(String(body.role) as (typeof VALID_ROLES)[number])) {
        return NextResponse.json({ error: 'INVALID_ROLE' }, { status: 400 });
      }
      updates.role = String(body.role);
    }
    if (body.committee !== undefined) updates.committee = body.committee ? String(body.committee).trim() : null;
    if (body.assignedZone !== undefined) updates.assigned_zone = body.assignedZone ? String(body.assignedZone).trim() : null;
    if (body.shiftStart !== undefined) updates.shift_start = body.shiftStart ? String(body.shiftStart).trim() : null;
    if (body.shiftEnd !== undefined) updates.shift_end = body.shiftEnd ? String(body.shiftEnd).trim() : null;

    const sb = getAdminSupabase();
    const { data, error } = await sb
      .from('organization_members')
      .update(updates)
      .eq('id', id)
      .eq('organization_id', admin.organizationId)
      .select('id, email, full_name, role, committee, assigned_zone, shift_start, shift_end, shift_checked_in_at, created_at')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: admin.organizationId,
      actorRole: admin.role,
      action: 'team.role_updated',
      detail: `Updated team member ${data.email}`,
    });

    return NextResponse.json({ member: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Update failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await getAdminSessionFromRequest(req);
    if (!admin) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

    const id = req.nextUrl.searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

    const sb = getAdminSupabase();
    const { error } = await sb
      .from('organization_members')
      .delete()
      .eq('id', id)
      .eq('organization_id', admin.organizationId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAudit({
      organizationId: admin.organizationId,
      actorRole: admin.role,
      action: 'team.member_removed',
      detail: `Removed team member ${id}`,
    });

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Delete failed' },
      { status: 500 }
    );
  }
}
