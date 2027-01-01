import { AlertTriangle, CheckCircle2, ShieldBan } from 'lucide-react';
import type { TrustState } from '@/lib/constants';

export function getTrustStateMeta(state: TrustState) {
  switch (state) {
    case 'black':
      return {
        label: 'Black · Verified Threat',
        shortLabel: 'Blacklisted',
        sublabel: 'Confirmed Scammer',
        pillClass: 'bg-rose-500/12 text-rose-300 border border-rose-500/30',
        bannerClass:
          'glass-card border-rose-500/30 bg-rose-950/25 text-zinc-100 shadow-[0_12px_36px_rgba(0,0,0,0.55)]',
        mutedClass: 'text-rose-300',
        dotClass: 'bg-rose-500',
      };
    case 'yellow':
      return {
        label: 'Yellow · Caution',
        shortLabel: 'Watchlist',
        sublabel: 'Suspicious / Under Review',
        pillClass: 'bg-amber-500/12 text-amber-300 border border-amber-500/30',
        bannerClass: 'glass-card border-amber-500/30 bg-amber-950/20 text-zinc-100',
        mutedClass: 'text-amber-300',
        dotClass: 'bg-amber-400',
      };
    case 'green':
      return {
        label: 'Green · Verified Safe',
        shortLabel: 'Cleared',
        sublabel: 'Verified Safe',
        pillClass: 'bg-emerald-500/12 text-emerald-300 border border-emerald-500/30',
        bannerClass: 'glass-card border-emerald-500/30 bg-emerald-950/20 text-zinc-100',
        mutedClass: 'text-emerald-300',
        dotClass: 'bg-emerald-400',
      };
  }
}

export function TrustBadge({ state }: { state: TrustState }) {
  const meta = getTrustStateMeta(state);
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium uppercase tracking-wide ${meta.pillClass}`}
    >
      {state === 'black' ? (
        <ShieldBan className="w-3 h-3" />
      ) : state === 'yellow' ? (
        <AlertTriangle className="w-3 h-3" />
      ) : (
        <CheckCircle2 className="w-3 h-3" />
      )}
      <span>{meta.shortLabel}</span>
    </span>
  );
}
