import type { Metadata } from 'next';
import { MinimalFooter } from '@/components/MinimalFooter';
import { Navbar } from '@/components/Navbar';
import { ThreatReportView } from '@/components/ThreatReportView';
import { getSiteConfig } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  const site = getSiteConfig();
  return {
    title: `The Shtegu 2026 Crypto Threat Intelligence Report — ${site.siteName}`,
    description:
      'Scammer scripts, shill networks, Token-2022 & ClickFix traps, Red vs. Green matrix, and the 5-minute verification checklist.',
    openGraph: {
      title: `The Shtegu 2026 Crypto Threat Intelligence Report — ${site.siteName}`,
      description:
        'Scammer scripts, shill networks, Token-2022 & ClickFix traps, Red vs. Green matrix, and the 5-minute verification checklist.',
      type: 'article',
    },
  };
}

export default function ThreatReportPage() {
  const site = getSiteConfig();

  return (
    <div className="min-h-screen flex flex-col justify-between">
      <Navbar siteName={site.siteName} />
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-8 sm:py-10">
        <ThreatReportView />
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
