import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { AdminConsole } from '@/components/AdminConsole';
import { Navbar } from '@/components/Navbar';
import { getAdminSession, isAdminEnabled } from '@/lib/auth';
import { getSiteConfig } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  if (!isAdminEnabled()) {
    notFound();
  }

  const site = getSiteConfig();
  const session = await getAdminSession();

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar siteName={site.siteName} />
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-10 space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-mono text-[#52525B] hover:text-[#09090B] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Public Directory</span>
        </Link>

        <AdminConsole initialActor={session?.actor ?? null} />
      </main>
    </div>
  );
}
