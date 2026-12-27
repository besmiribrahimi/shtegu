import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { MinimalFooter } from '@/components/MinimalFooter';
import { SubmitForm } from '@/components/SubmitForm';
import { getSiteConfig } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export default async function SubmitPage({
  searchParams,
}: {
  searchParams: Promise<{ handle?: string }>;
}) {
  const site = getSiteConfig();
  const params = await searchParams;
  const initialHandle = typeof params.handle === 'string' ? params.handle : '';

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#09090B]">
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 py-10 space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-500 hover:text-zinc-200 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to search</span>
          </Link>
          <span className="text-xs font-mono text-zinc-500">Moderation Review Required</span>
        </div>

        <SubmitForm
          initialHandle={initialHandle}
          turnstileEnabled={site.turnstileEnabled}
          turnstileSiteKey={site.turnstileSiteKey}
        />
      </main>
      <MinimalFooter bmacUrl={site.bmacUrl} xHandle={site.xHandle} xUrl={site.xUrl} />
    </div>
  );
}
