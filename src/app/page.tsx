import { MinimalFooter } from '@/components/MinimalFooter';
import { Navbar } from '@/components/Navbar';
import { SearchTerminal } from '@/components/SearchTerminal';
import { getSiteConfig } from '@/lib/constants';
import { getPublicDirectory, type PublicDirectoryEntry } from '@/lib/lookup';

export const dynamic = 'force-dynamic';

function pickFeaturedDossiers(entries: PublicDirectoryEntry[]): PublicDirectoryEntry[] {
  if (entries.length <= 3) return entries;

  const picked: PublicDirectoryEntry[] = [];
  const usedIds = new Set<string>();

  for (const preferredState of ['black', 'yellow', 'green'] as const) {
    const match = entries.find((e) => e.trustState === preferredState && !usedIds.has(e.id));
    if (match) {
      picked.push(match);
      usedIds.add(match.id);
    }
  }

  for (const entry of entries) {
    if (picked.length >= 3) break;
    if (!usedIds.has(entry.id)) {
      picked.push(entry);
      usedIds.add(entry.id);
    }
  }

  return picked;
}

export default async function HomePage() {
  const site = getSiteConfig();

  let featuredDossiers: PublicDirectoryEntry[] = [];
  try {
    const directory = await getPublicDirectory('all');
    featuredDossiers = pickFeaturedDossiers(directory);
  } catch {
    featuredDossiers = [];
  }

  return (
    <div className="min-h-screen flex flex-col justify-between">
      <Navbar siteName={site.siteName} />
      <main className="flex-1 flex flex-col items-center justify-center py-10 sm:py-14">
        <SearchTerminal featuredDossiers={featuredDossiers} />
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
