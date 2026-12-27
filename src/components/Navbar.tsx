import Link from 'next/link';

interface NavbarProps {
  siteName: string;
}

export function Navbar({ siteName }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 w-full bg-white/70 backdrop-blur-xl border-b border-zinc-200/75">
      <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-2.5 group">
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

        <nav className="flex items-center gap-3">
          <Link
            href="/"
            className="px-3 py-1.5 rounded-full text-xs font-medium text-[#52525B] hover:text-[#09090B] hover:bg-zinc-900/5 transition-colors"
          >
            Directory
          </Link>
          <Link
            href="/submit"
            className="px-4 py-1.5 rounded-full bg-[#09090B] text-white text-xs font-medium hover:bg-zinc-800 shadow-xs transition-all"
          >
            Report Account
          </Link>
        </nav>
      </div>
    </header>
  );
}
