'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Coins,
  Copy,
  ExternalLink,
  History,
  ShieldAlert,
  Wallet,
} from 'lucide-react';
import type { PublicScammerProfile } from '@/lib/lookup';
import type { BtcAddressIntel, BtcLiveIntel } from '@/lib/btc';
import { formatSatsToBtc } from '@/lib/btc';
import type { RuggedToken, TokenChain, WalletChain } from '@/lib/constants';
import {
  getTokenExplorerLinks,
  getTxExplorerUrl,
  getTxOrCaExplorerUrl,
  getWalletExplorerUrl,
} from '@/lib/normalize';
import type { TokenLiveMeta } from '@/lib/token-meta';
import { parseSafeArchiveUrl } from '@/lib/validation';
import { ProofLightbox } from './ProofLightbox';
import { getTrustStateMeta, TrustBadge } from './TrustBadge';

function formatUsd(amount?: number | null): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '$0';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

function CopyButton({ value, inverted = false }: { value: string; inverted?: boolean }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title="Copy"
      className={`inline-flex items-center justify-center p-1.5 rounded-lg border transition-colors ${
        inverted
          ? 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:text-white hover:border-zinc-500'
          : 'border-zinc-200 bg-white/80 text-zinc-500 hover:text-[#09090B] hover:border-zinc-400'
      }`}
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

function TokenCard({ token }: { token: RuggedToken }) {
  const [liveMeta, setLiveMeta] = useState<TokenLiveMeta | null>(null);
  const links = getTokenExplorerLinks(token.chain, token.ca);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/v1/token-meta?ca=${encodeURIComponent(token.ca)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: TokenLiveMeta | null) => {
        if (!cancelled && data) setLiveMeta(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [token.ca]);

  const statusTone =
    liveMeta?.statusBadge === 'Dead / $0 Liquidity'
      ? 'bg-red-500/10 text-red-700 border-red-500/25'
      : liveMeta?.statusBadge === 'Active Pool'
        ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/25'
        : 'bg-zinc-100 text-zinc-600 border-zinc-200';

  return (
    <div className="rounded-xl border border-zinc-200/80 bg-white/75 p-4 space-y-3 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-[#09090B]">{token.name}</span>
            <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-white font-mono text-[11px]">
              {token.ticker}
            </span>
            <span className="px-2 py-0.5 rounded-md border border-zinc-200 bg-zinc-50 font-mono text-[11px] text-zinc-700">
              {token.chain}
            </span>
            <span className="px-2 py-0.5 rounded-md border border-amber-500/30 bg-amber-50 text-amber-800 font-mono text-[11px]">
              {token.rugType}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#52525B]">
            <span className="break-all">{token.ca}</span>
            <CopyButton value={token.ca} />
          </div>
        </div>

        <div className="text-right space-y-1">
          {typeof token.estimatedStolenUsd === 'number' && token.estimatedStolenUsd > 0 && (
            <div className="font-mono text-sm font-semibold text-[#09090B]">
              {formatUsd(token.estimatedStolenUsd)} <span className="text-[11px] font-normal text-[#52525B]">est. drained</span>
            </div>
          )}
          {token.ruggedAt && (
            <div className="font-mono text-[11px] text-[#52525B]">Rugged {token.ruggedAt}</div>
          )}
        </div>
      </div>

      {/* Live DexScreener On-Chain Status */}
      {liveMeta && (
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-zinc-200/70 text-[11px] font-mono">
          <span className={`px-2 py-0.5 rounded-full border ${statusTone}`}>
            {liveMeta.statusBadge}
          </span>
          {liveMeta.found ? (
            <>
              {liveMeta.liquidityUsd !== null && (
                <span className="text-[#52525B]">Liq: {formatUsd(liveMeta.liquidityUsd)}</span>
              )}
              {liveMeta.marketCap !== null && (
                <span className="text-[#52525B]">MC: {formatUsd(liveMeta.marketCap)}</span>
              )}
              {liveMeta.priceUsd && (
                <span className="text-[#52525B]">Price: ${liveMeta.priceUsd}</span>
              )}
              {liveMeta.priceChange24h !== null && (
                <span className={liveMeta.priceChange24h < 0 ? 'text-red-600' : 'text-emerald-600'}>
                  24h: {liveMeta.priceChange24h > 0 ? '+' : ''}
                  {liveMeta.priceChange24h.toFixed(1)}%
                </span>
              )}
            </>
          ) : (
            <span className="text-[#52525B]">DexScreener: No live liquidity pool</span>
          )}
        </div>
      )}

      {/* One-Click Blockchain Links */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        {links.map((item) => (
          <a
            key={item.label}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 bg-zinc-50/90 text-[11px] font-mono text-[#09090B] hover:bg-zinc-900 hover:text-white hover:border-zinc-900 transition-colors"
          >
            <span>{item.label}</span>
            <ExternalLink className="w-2.5 h-2.5" />
          </a>
        ))}
        {token.txHash && (
          <a
            href={getTxExplorerUrl(token.chain as TokenChain, token.txHash)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 bg-zinc-50/90 text-[11px] font-mono text-[#52525B] hover:text-[#09090B] hover:border-zinc-400 transition-colors"
          >
            <span>Rug TX</span>
            <ExternalLink className="w-2.5 h-2.5" />
          </a>
        )}
      </div>
    </div>
  );
}

interface DossierViewProps {
  profile: PublicScammerProfile;
  btcIntelList?: BtcLiveIntel[];
}

export function DossierView({ profile, btcIntelList = [] }: DossierViewProps) {
  const verdict = getTrustStateMeta(profile.trustState);
  const isBlack = profile.trustState === 'black';

  const btcAddressMap = new Map<string, BtcAddressIntel>();
  for (const item of btcIntelList) {
    if (item.kind === 'address') {
      btcAddressMap.set(item.address, item);
    }
  }

  return (
    <div className="space-y-5">
      {/* Verdict Header */}
      <section className={`rounded-2xl p-6 transition-all ${verdict.bannerClass}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <TrustBadge state={profile.trustState} />
              <span className={`text-xs font-mono uppercase tracking-wider ${verdict.mutedClass}`}>
                {verdict.sublabel} · {profile.severity}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-3">
              <h1 className="text-2xl sm:text-3xl font-mono font-semibold tracking-tight">
                @{profile.currentHandle}
              </h1>
              {profile.totalEstimatedStolenUsd > 0 && (
                <span
                  className={`px-3 py-1 rounded-full text-xs font-mono font-semibold ${
                    isBlack
                      ? 'bg-white/15 text-white border border-white/25'
                      : 'bg-zinc-900 text-white'
                  }`}
                >
                  Est. Stolen: {formatUsd(profile.totalEstimatedStolenUsd)}
                </span>
              )}
            </div>

            <div className={`flex flex-wrap items-center gap-3 text-xs ${verdict.mutedClass}`}>
              <span>
                Permanent X ID:{' '}
                <span className="font-mono font-medium">
                  {profile.xUserId ?? 'Pending Lock'}
                </span>
              </span>
              {profile.xUserId && <CopyButton value={profile.xUserId} inverted={isBlack} />}
              <span className="opacity-40">·</span>
              <span className="font-mono">
                Updated {new Date(profile.updatedAt).toISOString().slice(0, 10)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {profile.tags.map((tag) => (
              <span
                key={tag}
                className={`px-2.5 py-1 rounded-full border text-xs font-mono ${
                  isBlack
                    ? 'border-zinc-700 bg-zinc-900 text-zinc-200'
                    : 'border-zinc-200 bg-white/80 text-zinc-700'
                }`}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Handle History Timeline */}
      <section className="glass-card rounded-2xl p-5">
        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#52525B] mb-3">
          <History className="w-3.5 h-3.5" />
          <span>Handle History Timeline ({profile.handleHistory.length})</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {profile.handleHistory.map((h, idx) => (
            <div key={`${h}-${idx}`} className="flex items-center gap-2">
              <span
                className={`px-3 py-1 rounded-full border font-mono text-xs ${
                  h === profile.currentHandle
                    ? 'border-zinc-900 bg-zinc-900 text-white font-medium'
                    : 'border-zinc-200 bg-white/80 text-[#52525B]'
                }`}
              >
                @{h}
              </span>
              {idx < profile.handleHistory.length - 1 && (
                <ArrowRight className="w-3.5 h-3.5 text-zinc-400" />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Rugged Tokens & Contract Addresses */}
      <section className="glass-card rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#52525B]">
            <Coins className="w-3.5 h-3.5" />
            <span>Rugged / Bundled Token CAs ({profile.ruggedTokens.length})</span>
          </div>
          <span className="text-[11px] font-mono text-zinc-400">Live DexScreener status</span>
        </div>

        {profile.ruggedTokens.length === 0 ? (
          <p className="text-xs text-[#52525B]">No rugged token CAs recorded on this profile.</p>
        ) : (
          <div className="space-y-3">
            {profile.ruggedTokens.map((token, idx) => (
              <TokenCard key={`${token.chain}-${token.ca}-${idx}`} token={token} />
            ))}
          </div>
        )}
      </section>

      {/* Linked Wallets + Live BTC Telemetry */}
      <section className="glass-card rounded-2xl p-5">
        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#52525B] mb-3">
          <Wallet className="w-3.5 h-3.5" />
          <span>Linked On-Chain Wallets ({profile.linkedWallets.length})</span>
        </div>
        {profile.linkedWallets.length === 0 ? (
          <p className="text-xs text-[#52525B]">No linked on-chain addresses recorded yet.</p>
        ) : (
          <div className="space-y-2.5">
            {profile.linkedWallets.map((wallet, idx) => {
              const explorerUrl = getWalletExplorerUrl(wallet.chain as WalletChain, wallet.address);
              const liveBtc = wallet.chain === 'BTC' ? btcAddressMap.get(wallet.address) : undefined;
              const chainLabel =
                wallet.chain === 'ROBINHOOD' ? 'Robinhood Explorer' : 'Explorer';
              return (
                <div
                  key={`${wallet.chain}-${wallet.address}-${idx}`}
                  className="rounded-xl border border-zinc-200/80 bg-white/80 p-3.5 flex flex-col gap-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-white font-mono text-[11px]">
                        {wallet.chain}
                      </span>
                      {wallet.label && (
                        <span className="px-2 py-0.5 rounded-md border border-zinc-200 bg-zinc-50 text-[11px] font-mono text-zinc-700">
                          {wallet.label}
                        </span>
                      )}
                      {typeof wallet.estimatedStolenUsd === 'number' && wallet.estimatedStolenUsd > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-zinc-100 text-[11px] font-mono text-[#09090B]">
                          {formatUsd(wallet.estimatedStolenUsd)}
                        </span>
                      )}
                      <span className="font-mono text-xs sm:text-sm text-[#09090B] break-all">
                        {wallet.address}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <CopyButton value={wallet.address} />
                      <a
                        href={explorerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-mono text-[#09090B] hover:bg-zinc-900 hover:text-white hover:border-zinc-900 transition-colors"
                      >
                        <span>{chainLabel}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>

                  {liveBtc && (
                    <div className="pt-2 border-t border-zinc-200/70 flex flex-wrap items-center gap-4 text-xs font-mono text-[#52525B]">
                      <span>Confirmed: {formatSatsToBtc(liveBtc.confirmedBalanceSats)} BTC</span>
                      <span>Txs: {liveBtc.txCount}</span>
                      {liveBtc.hasUnconfirmedRbfRisk && (
                        <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Unconfirmed Opt-In RBF Activity
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Verified Reports & Evidence */}
      <section className="glass-card rounded-2xl p-5">
        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#52525B] mb-3">
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>Verified Evidence Reports ({profile.reports.length})</span>
        </div>
        {profile.reports.length === 0 ? (
          <p className="text-xs text-[#52525B]">No approved public incident reports attached yet.</p>
        ) : (
          <div className="space-y-3">
            {profile.reports.map((rep) => {
              const txLink = rep.txidOrCa ? getTxOrCaExplorerUrl(rep.txidOrCa) : null;
              const safeArchive = rep.archiveUrl ? parseSafeArchiveUrl(rep.archiveUrl) : null;
              return (
                <article
                  key={rep.id}
                  className="rounded-xl border border-zinc-200/80 bg-white/80 p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full border border-zinc-200 bg-zinc-50 font-mono text-[#09090B]">
                        {rep.scamType}
                      </span>
                      <span className="font-mono text-[#52525B]">
                        reported @{rep.submittedHandle}
                      </span>
                    </div>
                    <span className="font-mono text-[#52525B]">
                      {new Date(rep.createdAt).toISOString().replace('T', ' ').slice(0, 16)} UTC
                    </span>
                  </div>

                  <p className="text-sm text-zinc-800 leading-relaxed whitespace-pre-wrap">
                    {rep.description}
                  </p>

                  {(rep.txidOrCa || safeArchive) && (
                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-mono">
                      {rep.txidOrCa && txLink && (
                        <a
                          href={txLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#52525B] hover:text-[#09090B] underline underline-offset-4 break-all"
                        >
                          <span>TX / CA: {rep.txidOrCa}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      )}
                      {safeArchive && (
                        <a
                          href={safeArchive.toString()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#52525B] hover:text-[#09090B] underline underline-offset-4"
                        >
                          <span>Archive ({safeArchive.hostname.replace(/^www\./, '')})</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}

                  <ProofLightbox images={rep.proofImages} />
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
