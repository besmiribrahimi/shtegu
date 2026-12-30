import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';

interface NavbarProps {
  siteName: string;
}

export function Navbar({ siteName }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 w-full bg-white/70 backdrop-blur-xl border-b border-zinc-200/75">
      <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
        <Link href="/" className="inline-flex items-center gap-2.5 group shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt={siteName}
            width={28}
            height={28}
            className="w-7 h-7 rounded-full border border-zinc-200/90 shadow-xs object-cover"
          />
          <span className="font-mono text-sm font-semibold tracking-tight text-[#09090B] group-hover:text-zinc-600 transition-colors">
            {siteName}
          </span>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <Link
            href="/threat-report"
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full border border-zinc-200/90 bg-white/85 text-[11px] sm:text-xs font-medium text-[#09090B] hover:border-zinc-400 hover:bg-white shadow-2xs transition-all whitespace-nowrap"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span className="sm:hidden">Threat Report</span>
            <span className="hidden sm:inline">2026 Threat Report</span>
          </Link>
          <Link
            href="/submit"
            className="px-3.5 sm:px-4 py-1.5 rounded-full bg-[#09090B] text-white text-[11px] sm:text-xs font-medium hover:bg-zinc-800 shadow-xs transition-all whitespace-nowrap"
          >
            Report Account
          </Link>
        </nav>
      </div>
    </header>
  );
}
