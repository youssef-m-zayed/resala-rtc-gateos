import { headers } from 'next/headers';
import { PublicEventLandingView } from '@/components/PublicEventLandingView';
import { loadPublicShowcaseData } from '@/lib/showcase-data';

export const dynamic = 'force-dynamic';

export default async function PublicEventHomePage({
  searchParams,
}: {
  searchParams: Promise<{ org?: string; event?: string }>;
}) {
  const sp = await searchParams;
  const h = await headers();
  const initialData = await loadPublicShowcaseData({
    orgSlug: sp.org || null,
    eventRef: sp.event || null,
    host: h.get('x-forwarded-host') || h.get('host'),
  });
  return <PublicEventLandingView initialData={initialData} />;
}
