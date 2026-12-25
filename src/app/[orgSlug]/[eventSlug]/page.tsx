import { headers } from 'next/headers';
import { PublicEventLandingView } from '@/components/PublicEventLandingView';
import { loadPublicShowcaseData } from '@/lib/showcase-data';

export const dynamic = 'force-dynamic';

export default async function OrgEventTenantPage({
  params,
}: {
  params: Promise<{ orgSlug: string; eventSlug: string }>;
}) {
  const { orgSlug, eventSlug } = await params;
  const h = await headers();
  const initialData = await loadPublicShowcaseData({
    orgSlug,
    eventRef: eventSlug,
    host: h.get('x-forwarded-host') || h.get('host'),
  });
  return (
    <PublicEventLandingView
      initialOrgSlug={orgSlug}
      initialEventSlug={eventSlug}
      initialData={initialData}
    />
  );
}
