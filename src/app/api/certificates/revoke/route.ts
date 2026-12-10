import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';

export async function PATCH(req: NextRequest) {
  try {
    const { serialNumber, status, reason } = await req.json();
    const sb = getAdminSupabase();
    const nextStatus = status === 'valid' ? 'valid' : 'revoked';
    const { data, error } = await sb
      .from('certificates')
      .update({
        status: nextStatus,
        revoked_at: nextStatus === 'revoked' ? new Date().toISOString() : null,
        revoke_reason: reason || null,
      })
      .eq('serial_number', serialNumber)
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ certificate: data });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Revoke error' }, { status: 500 });
  }
}
