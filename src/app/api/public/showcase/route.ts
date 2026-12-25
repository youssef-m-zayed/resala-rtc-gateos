import { NextRequest, NextResponse } from 'next/server';
import { loadPublicShowcaseData } from '@/lib/showcase-data';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const eventRef = req.nextUrl.searchParams.get('event') || req.nextUrl.searchParams.get('eventId');
    const orgParam = req.nextUrl.searchParams.get('org') || req.nextUrl.searchParams.get('orgSlug');
    const payload = await loadPublicShowcaseData({
      orgSlug: orgParam,
      eventRef,
      host: req.headers.get('host'),
    });
    return NextResponse.json(payload);
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Showcase load failed' },
      { status: 500 }
    );
  }
}
