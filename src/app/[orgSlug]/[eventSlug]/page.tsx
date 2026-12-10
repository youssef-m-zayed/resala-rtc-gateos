import { PublicEventLandingView } from '@/components/PublicEventLandingView';

export default async function OrgEventTenantPage({
  params,
}: {
  params: Promise<{ orgSlug: string; eventSlug: string }>;
}) {
  const { orgSlug, eventSlug } = await params;
  return <PublicEventLandingView initialOrgSlug={orgSlug} initialEventSlug={eventSlug} />;
}
