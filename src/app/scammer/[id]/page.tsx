import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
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
  const { profile, btcWalletIntel } = await getVerifiedDossierById(id);

  if (!profile) {
    notFound();
  }

  return (
    <div className="min-h-screen flex flex-col justify-between">
      <Navbar siteName={site.siteName} />
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-10 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-mono text-[#52525B] hover:text-[#09090B] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to directory</span>
          </Link>
          <span className="text-[11px] font-mono text-[#52525B] truncate">{profile.id}</span>
        </div>

        <DossierView profile={profile} btcIntelList={btcWalletIntel} />
      </main>
      <MinimalFooter bmacUrl={site.bmacUrl} xHandle={site.xHandle} xUrl={site.xUrl} />
    </div>
  );
}
