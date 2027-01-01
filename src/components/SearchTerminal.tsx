'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  ExternalLink,
  History,
  Loader2,
  Search,
  ShieldPlus,
  Wallet,
  X,
} from 'lucide-react';
import type { LookupResult, PublicDirectoryEntry } from '@/lib/lookup';
import { formatSatsToBtc } from '@/lib/btc';
import { getTrustStateMeta, TrustBadge } from './TrustBadge';

interface SearchTerminalProps {
  featuredDossiers?: PublicDirectoryEntry[];
}

type SearchHintKey = 'handle' | 'xid' | 'ca' | 'wallet';

const SEARCH_HINTS: Array<{ key: SearchHintKey; label: string; placeholder: string }> = [
  {
    key: 'handle',
    label: '@handle',
    placeholder: 'Search @handle or https://x.com/handle...',
  },
  {
    key: 'xid',
    label: 'X User ID',
    placeholder: 'Paste permanent numeric X User ID (e.g. 1842901123456789012)...',
  },
  {
    key: 'ca',
    label: 'Token CA',
    placeholder: 'Paste Solana or EVM token contract address (CA)...',
  },
  {
    key: 'wallet',
    label: 'SOL / BTC Wallet',
    placeholder: 'Paste SOL, BTC, ETH, BASE, BSC, or Robinhood wallet / TXID...',
  },
];

const DEFAULT_PLACEHOLDER = 'Search @handle, x.com URL, X ID, Token CA, or wallet...';

function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatCompactUsd(amount: number): string {
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (amount >= 1_000) return `$${Math.round(amount / 1_000)}K`;
  return `$${amount}`;
}

export function SearchTerminal({ featuredDossiers = [] }: SearchTerminalProps) {
  const [query, setQuery] = useState('');
  const [activeHint, setActiveHint] = useState<SearchHintKey | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LookupResult | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          e.preventDefault();
          inputRef.current?.focus();
        }
      } else if (e.key === 'Escape' && document.activeElement === inputRef.current) {
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setResult(null);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/v1/lookup?q=${encodeURIComponent(trimmed)}`);
      const data = (await res.json()) as LookupResult & { error?: string };
      if (!res.ok) {
        setResult(null);
        setError(data.error ?? 'Unable to scan query.');
      } else {
        setResult(data);
      }
    } catch {
      setResult(null);
      setError('Network error while scanning database.');
    } finally {
      setLoading(false);
    }
  };

  const clearSearch = () => {
    setQuery('');
    setResult(null);
    setError(null);
    inputRef.current?.focus();
  };

  const activePlaceholder =
    SEARCH_HINTS.find((h) => h.key === activeHint)?.placeholder ?? DEFAULT_PLACEHOLDER;

  const profile = result?.profile ?? null;
  const btcIntel = result?.btcIntel ?? null;
  const tokenIntel = result?.tokenIntel ?? null;

  return (
    <div className="w-full max-w-5xl mx-auto px-4 space-y-8 text-center">
      {/* Hero Header */}
      <div className="space-y-4 max-w-2xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-white/10 bg-white/[0.04] backdrop-blur-md text-[11px] font-mono uppercase tracking-[0.12em] text-zinc-400">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
          </span>
          <span>Live Threat Terminal · SOL · BTC · ETH · BASE · BSC</span>
        </div>

        <div className="space-y-2.5">
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-white">
            On-Chain &amp; X Threat Intelligence
          </h1>
          <p className="text-sm sm:text-[15px] text-zinc-400 max-w-xl mx-auto leading-relaxed">
            Track handle rebrands, permanent X IDs, rugged token CAs, and linked wallets before you
            ape.
          </p>
        </div>
      </div>

      {/* Elevated Command Search Console */}
      <div className="w-full max-w-2xl mx-auto space-y-3">
        <form onSubmit={handleSearch} className="relative">
          <div className="glass-search rounded-2xl px-4 py-2.5 flex items-center transition-all">
            <Search className="w-4 h-4 text-zinc-500 shrink-0 mr-3" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={activePlaceholder}
              aria-label="Search X handle, user ID, wallet, or token CA"
              autoComplete="off"
              spellCheck={false}
              className="w-full bg-transparent text-sm font-mono text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
            />
            {query && !loading ? (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear query"
                className="p-1 text-zinc-500 hover:text-zinc-200 transition-colors mr-1.5"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <kbd
                title="Press / to focus search"
                className="hidden sm:inline-flex items-center justify-center px-2 py-0.5 rounded-md border border-white/10 bg-white/[0.04] font-mono text-[11px] text-zinc-500 mr-2 select-none"
              >
                /
              </kbd>
            )}
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-1.5 rounded-xl bg-zinc-100 text-[#09090B] text-xs font-semibold hover:bg-white disabled:opacity-50 transition-colors shrink-0 inline-flex items-center gap-1.5"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>Scan</span>}
            </button>
          </div>
        </form>

        {/* Subtle Interactive Search Type Chips */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {SEARCH_HINTS.map((hint) => {
            const active = activeHint === hint.key;
            return (
              <button
                key={hint.key}
                type="button"
                onClick={() => {
                  setActiveHint(active ? null : hint.key);
                  inputRef.current?.focus();
                }}
                className={`px-3 py-1 rounded-lg border font-mono text-[11px] transition-all ${
                  active
                    ? 'border-white/25 bg-white/[0.1] text-white'
                    : 'border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-zinc-200 hover:border-white/15'
                }`}
              >
                {hint.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="max-w-2xl mx-auto glass-card rounded-2xl border-amber-500/35 bg-amber-950/30 p-4 text-left text-xs text-amber-200 font-mono">
          {error}
        </div>
      )}

      {/* Inline Scan Result Card */}
      {result && !error && (
        <div className="max-w-2xl mx-auto glass-card rounded-2xl overflow-hidden text-left">
          {profile ? (
            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <TrustBadge state={profile.trustState} />
                    {result.matchedAssociate && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-200 font-mono text-[11px] font-medium">
                        Circle Associate: @{result.matchedAssociate}
                      </span>
                    )}
                    {profile.totalEstimatedStolenUsd > 0 && (
                      <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-zinc-200 font-mono text-[11px] font-medium">
                        {formatUsd(profile.totalEstimatedStolenUsd)} est. stolen
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-lg font-mono font-semibold text-white">
                      @{profile.currentHandle}
                    </span>
                    {profile.xUserId && (
                      <span className="text-xs font-mono text-zinc-500">ID: {profile.xUserId}</span>
                    )}
                  </div>
                </div>

                <Link
                  href={`/scammer/${profile.id}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-100 text-[#09090B] text-xs font-mono font-semibold hover:bg-white transition-colors"
                >
                  <span>Open Dossier</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {profile.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-0.5 rounded-full border border-white/10 bg-white/[0.04] text-[11px] font-mono text-zinc-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-zinc-500 mb-1.5">
                  <History className="w-3 h-3" />
                  <span>Handle History</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
                  {profile.handleHistory.map((handle, idx) => (
                    <div key={`${handle}-${idx}`} className="flex items-center gap-1.5">
                      <span
                        className={
                          handle === profile.currentHandle
                            ? 'text-white font-semibold'
                            : 'text-zinc-400'
                        }
                      >
                        @{handle}
                      </span>
                      {idx < profile.handleHistory.length - 1 && (
                        <ArrowRight className="w-3 h-3 text-zinc-600" />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-mono">
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-zinc-400">
                    <Wallet className="w-3.5 h-3.5" />
                    Linked Wallets
                  </span>
                  <span className="font-semibold text-white">{profile.linkedWallets.length}</span>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-zinc-400">
                    <Coins className="w-3.5 h-3.5" />
                    Rugged Token CAs
                  </span>
                  <span className="font-semibold text-white">{profile.ruggedTokens.length}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-emerald-300">No verified dossier matched</p>
                  <p className="text-xs font-mono text-zinc-500">
                    Target: {result.normalizedQuery}
                  </p>
                </div>
              </div>
              <Link
                href={`/submit${result.queryKind === 'handle' && result.normalizedQuery ? `?handle=${encodeURIComponent(result.normalizedQuery)}` : ''}`}
                className="text-xs font-mono text-zinc-200 underline underline-offset-4 hover:text-white"
              >
                Submit evidence →
              </Link>
            </div>
          )}

          {/* Live DexScreener Token CA Telemetry */}
          {tokenIntel && tokenIntel.found && (
            <div className="border-t border-white/[0.08] bg-white/[0.02] p-4 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                <span>LIVE DEXSCREENER TOKEN TELEMETRY</span>
                {tokenIntel.pairUrl && (
                  <a
                    href={tokenIntel.pairUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-zinc-200 hover:text-white hover:underline"
                  >
                    <span>DexScreener</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div className="flex flex-wrap gap-3 text-xs font-mono text-zinc-200">
                <span className="px-2 py-0.5 rounded bg-white/10 text-white">
                  {tokenIntel.statusBadge}
                </span>
                {tokenIntel.liquidityUsd !== null && (
                  <span>Liq: {formatUsd(tokenIntel.liquidityUsd)}</span>
                )}
                {tokenIntel.marketCap !== null && (
                  <span>MC: {formatUsd(tokenIntel.marketCap)}</span>
                )}
                {tokenIntel.priceUsd && <span>Price: ${tokenIntel.priceUsd}</span>}
              </div>
            </div>
          )}

          {/* Live BTC Mempool Telemetry */}
          {btcIntel && (
            <div className="border-t border-white/[0.08] bg-white/[0.02] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                  Live BTC Mempool Telemetry
                </span>
                <a
                  href={btcIntel.explorerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-mono text-zinc-400 hover:text-white"
                >
                  <span>mempool.space</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {btcIntel.kind === 'address' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-mono">
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5">
                    <div className="text-zinc-500 text-[10px] uppercase">Confirmed</div>
                    <div className="text-zinc-100 mt-0.5">
                      {formatSatsToBtc(btcIntel.confirmedBalanceSats)} BTC
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5">
                    <div className="text-zinc-500 text-[10px] uppercase">Unconfirmed</div>
                    <div className="text-zinc-100 mt-0.5">
                      {formatSatsToBtc(btcIntel.unconfirmedBalanceSats)} BTC
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5 col-span-2 sm:col-span-1">
                    <div className="text-zinc-500 text-[10px] uppercase">Transactions</div>
                    <div className="text-zinc-100 mt-0.5">{btcIntel.txCount}</div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5">
                    <div className="text-zinc-500 text-[10px] uppercase">Status</div>
                    <div
                      className={
                        btcIntel.confirmed ? 'text-emerald-400 mt-0.5' : 'text-amber-300 mt-0.5'
                      }
                    >
                      {btcIntel.confirmed ? `Conf #${btcIntel.blockHeight}` : 'Unconfirmed'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5">
                    <div className="text-zinc-500 text-[10px] uppercase">Total Output</div>
                    <div className="text-zinc-100 mt-0.5">
                      {formatSatsToBtc(btcIntel.totalOutputSats)} BTC
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5">
                    <div className="text-zinc-500 text-[10px] uppercase">Fee Rate</div>
                    <div className="text-zinc-100 mt-0.5">{btcIntel.feeRateSatVb} sat/vB</div>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5">
                    <div className="text-zinc-500 text-[10px] uppercase">RBF Signal</div>
                    <div
                      className={
                        btcIntel.unconfirmedRbfRisk ? 'text-rose-400 mt-0.5' : 'text-zinc-100 mt-0.5'
                      }
                    >
                      {btcIntel.rbfEnabled ? 'Opt-In RBF' : 'Final'}
                    </div>
                  </div>
                </div>
              )}

              {((btcIntel.kind === 'address' && btcIntel.hasUnconfirmedRbfRisk) ||
                (btcIntel.kind === 'tx' && btcIntel.unconfirmedRbfRisk)) && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-950/35 px-3 py-2 flex items-center gap-2 text-xs text-amber-200 font-mono">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Unconfirmed Replace-By-Fee (RBF) transaction detected — 0-conf settlement unsafe.
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 3-Column Live Verified Dossier Preview Bento + Community Callout */}
      {!result && !error && (
        <div className="space-y-4 max-w-4xl mx-auto">
          {featuredDossiers.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-left">
              {featuredDossiers.map((entry) => {
                const meta = getTrustStateMeta(entry.trustState);
                const prevHandle =
                  entry.handleHistory.length > 1
                    ? entry.handleHistory.find(
                        (h) => h.toLowerCase() !== entry.currentHandle.toLowerCase()
                      )
                    : null;

                const statsParts: string[] = [];
                if (entry.totalEstimatedStolenUsd > 0) {
                  statsParts.push(`${formatCompactUsd(entry.totalEstimatedStolenUsd)} est. stolen`);
                }
                if (entry.ruggedTokensCount > 0) {
                  statsParts.push(
                    `${entry.ruggedTokensCount} Rugged CA${entry.ruggedTokensCount === 1 ? '' : 's'}`
                  );
                }
                if (statsParts.length < 2 && entry.linkedWalletsCount > 0) {
                  statsParts.push(
                    `${entry.linkedWalletsCount} Wallet${entry.linkedWalletsCount === 1 ? '' : 's'}`
                  );
                }
                const statsLine =
                  statsParts.length > 0
                    ? statsParts.join(' · ')
                    : entry.trustState === 'green'
                      ? 'Locked X ID · Clean on-chain history'
                      : 'Verified intelligence dossier';

                return (
                  <Link
                    key={entry.id}
                    href={`/scammer/${entry.id}`}
                    className="group glass-card rounded-2xl p-4 sm:p-5 space-y-3 hover:border-white/20 hover:bg-[#151519]/90 transition-all"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium uppercase tracking-wider ${meta.pillClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                        <span>{meta.label}</span>
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-zinc-600 group-hover:text-zinc-200 transition-colors shrink-0" />
                    </div>

                    <div className="space-y-1">
                      <p className="font-mono text-sm sm:text-[15px] font-semibold text-white truncate">
                        @{entry.currentHandle}
                      </p>
                      <p className="font-mono text-xs text-zinc-500 truncate">
                        {prevHandle
                          ? `@${prevHandle} → @${entry.currentHandle}`
                          : entry.xUserId
                            ? `X ID ${entry.xUserId}`
                            : entry.tags[0] ?? 'Tracked profile'}
                      </p>
                    </div>

                    <p className="font-mono text-[11px] text-zinc-400 pt-1 border-t border-white/[0.06] truncate">
                      {statsLine}
                    </p>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Community Early Launch Report Bar */}
          <div className="glass-card rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
            <div className="flex items-center gap-3">
              <span className="p-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-zinc-200 shrink-0">
                <ShieldPlus className="w-4 h-4" />
              </span>
              <p className="text-xs sm:text-[13px] text-zinc-400 leading-snug">
                <span className="font-semibold text-zinc-100">Early Launch</span> — Help us grow the
                database. Know a rugger or drainer? Submit verified proof.
              </p>
            </div>
            <Link
              href="/submit"
              className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-white/15 bg-white/[0.05] text-xs font-mono text-zinc-100 hover:bg-white/[0.1] hover:border-white/25 transition-colors"
            >
              <span>Report a Scammer</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
