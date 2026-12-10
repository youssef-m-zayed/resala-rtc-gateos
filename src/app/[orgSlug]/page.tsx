import { PublicEventLandingView } from '@/components/PublicEventLandingView';

export default async function OrgTenantHomePage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  return <PublicEventLandingView initialOrgSlug={orgSlug} />;
}
