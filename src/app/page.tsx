import { MinimalFooter } from '@/components/MinimalFooter';
import { SearchTerminal } from '@/components/SearchTerminal';
import { getSiteConfig } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const site = getSiteConfig();

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#09090B]">
      <main className="flex-1 flex flex-col items-center justify-center py-16">
        <SearchTerminal />
      </main>
      <MinimalFooter bmacUrl={site.bmacUrl} xHandle={site.xHandle} xUrl={site.xUrl} />
    </div>
  );
}
