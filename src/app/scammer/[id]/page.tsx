import { notFound } from 'next/navigation';
import { DossierView } from '@/components/DossierView';
import { MinimalFooter } from '@/components/MinimalFooter';
import { Navbar } from '@/components/Navbar';
import { getSiteConfig } from '@/lib/constants';
import { getVerifiedDossierById } from '@/lib/lookup';

export const dynamic = 'force-dynamic';

export default async function ScammerDossierPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const site = getSiteConfig();
  const { profile } = await getVerifiedDossierById(id);

  if (!profile) {
    notFound();
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar siteName={site.siteName} />
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-6 pb-14">
        <DossierView profile={profile} />
      </main>
      <MinimalFooter
        solAddress={site.solDonationAddress}
        bnbAddress={site.bnbDonationAddress}
        xHandle={site.xHandle}
        xUrl={site.xUrl}
      />
    </div>
  );
}
