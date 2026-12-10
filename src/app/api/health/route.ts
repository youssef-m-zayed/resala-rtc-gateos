import { NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';

export async function GET() {
  try {
    const sb = getAdminSupabase();
    const { error } = await sb.from('organizations').select('id').limit(1);
    return NextResponse.json({
      status: error ? 'degraded' : 'ok',
      db: error ? error.message : 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    return NextResponse.json({
      status: 'unconfigured',
      message: err instanceof Error ? err.message : 'Set Supabase env vars',
      timestamp: new Date().toISOString(),
    });
  }
}

export async function POST() {
  return NextResponse.json({
    status: 'ok',
    pong: true,
    timestamp: new Date().toISOString(),
  });
}
