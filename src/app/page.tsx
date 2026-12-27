import { MinimalFooter } from '@/components/MinimalFooter';
import { Navbar } from '@/components/Navbar';
import { SearchTerminal } from '@/components/SearchTerminal';
import { getSiteConfig } from '@/lib/constants';
import { getPublicDirectory, type PublicDirectoryEntry } from '@/lib/lookup';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const site = getSiteConfig();

  let entries: PublicDirectoryEntry[] = [];
  try {
    entries = await getPublicDirectory();
  } catch {
    entries = [];
  }

  const counts = {
    all: entries.length,
    black: entries.filter((e) => e.trustState === 'black').length,
    yellow: entries.filter((e) => e.trustState === 'yellow').length,
    green: entries.filter((e) => e.trustState === 'green').length,
  };

  return (
    <div className="min-h-screen flex flex-col justify-between">
      <Navbar siteName={site.siteName} />
      <main className="flex-1 py-10 sm:py-14">
        <SearchTerminal initialDirectory={entries} counts={counts} />
      </main>
      <MinimalFooter bmacUrl={site.bmacUrl} xHandle={site.xHandle} xUrl={site.xUrl} />
    </div>
  );
}
