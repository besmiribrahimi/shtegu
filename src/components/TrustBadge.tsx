import { AlertTriangle, CheckCircle2, ShieldBan } from 'lucide-react';
import type { TrustState } from '@/lib/constants';

export function getTrustStateMeta(state: TrustState) {
  switch (state) {
    case 'black':
      return {
        label: 'Blacklisted',
        sublabel: 'Confirmed Scammer',
        pillClass: 'bg-[#09090B] text-white border border-black shadow-xs',
        bannerClass: 'bg-zinc-950 text-white border border-zinc-800 shadow-[0_12px_36px_rgba(9,9,11,0.16)]',
        mutedClass: 'text-zinc-300',
        dotClass: 'bg-white',
      };
    case 'yellow':
      return {
        label: 'Watchlist',
        sublabel: 'Suspicious / Under Review',
        pillClass: 'bg-amber-500/12 text-amber-800 border border-amber-500/35',
        bannerClass: 'glass-card border-amber-400/50 bg-amber-50/70 text-[#09090B]',
        mutedClass: 'text-amber-800',
        dotClass: 'bg-amber-500',
      };
    case 'green':
      return {
        label: 'Cleared',
        sublabel: 'Verified Safe',
        pillClass: 'bg-emerald-500/12 text-emerald-800 border border-emerald-500/35',
        bannerClass: 'glass-card border-emerald-400/50 bg-emerald-50/70 text-[#09090B]',
        mutedClass: 'text-emerald-800',
        dotClass: 'bg-emerald-500',
      };
  }
}

export function TrustBadge({ state }: { state: TrustState }) {
  const meta = getTrustStateMeta(state);
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium ${meta.pillClass}`}
    >
      {state === 'black' ? (
        <ShieldBan className="w-3 h-3" />
      ) : state === 'yellow' ? (
        <AlertTriangle className="w-3 h-3" />
      ) : (
        <CheckCircle2 className="w-3 h-3" />
      )}
      <span>{meta.label}</span>
    </span>
  );
}
