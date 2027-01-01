import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';

interface NavbarProps {
  siteName: string;
}

export function Navbar({ siteName }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 w-full bg-[#09090B]/75 backdrop-blur-xl border-b border-white/[0.08]">
      <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
        <Link href="/" className="inline-flex items-center gap-2.5 group shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt={siteName}
            width={28}
            height={28}
            className="w-7 h-7 rounded-full bg-white ring-1 ring-white/25 shadow-sm object-cover"
          />
          <span className="font-mono text-sm font-semibold tracking-tight text-white group-hover:text-zinc-300 transition-colors">
            {siteName}
          </span>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <Link
            href="/threat-report"
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg border border-white/12 bg-white/[0.04] text-[11px] sm:text-xs font-medium text-zinc-200 hover:border-white/25 hover:bg-white/[0.08] hover:text-white transition-all whitespace-nowrap"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span className="sm:hidden">Threat Report</span>
            <span className="hidden sm:inline">2026 Threat Report</span>
          </Link>
          <Link
            href="/submit"
            className="px-3.5 sm:px-4 py-1.5 rounded-lg bg-zinc-100 text-[#09090B] text-[11px] sm:text-xs font-semibold hover:bg-white shadow-sm transition-all whitespace-nowrap"
          >
            Report Account
          </Link>
        </nav>
      </div>
    </header>
  );
}
