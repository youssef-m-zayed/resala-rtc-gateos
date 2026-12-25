import { headers } from 'next/headers';
import { PublicEventLandingView } from '@/components/PublicEventLandingView';
import { loadPublicShowcaseData } from '@/lib/showcase-data';

export const dynamic = 'force-dynamic';

export default async function OrgTenantHomePage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const h = await headers();
  const initialData = await loadPublicShowcaseData({
    orgSlug,
    host: h.get('x-forwarded-host') || h.get('host'),
  });
  return <PublicEventLandingView initialOrgSlug={orgSlug} initialData={initialData} />;
}
