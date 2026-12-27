'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  History,
  ShieldAlert,
  Wallet,
} from 'lucide-react';
import type { PublicScammerProfile } from '@/lib/lookup';
import type { BtcAddressIntel, BtcLiveIntel } from '@/lib/btc';
import { formatSatsToBtc } from '@/lib/btc';
import { getTxOrCaExplorerUrl, getWalletExplorerUrl } from '@/lib/normalize';
import { parseSafeArchiveUrl } from '@/lib/validation';
import type { WalletChain } from '@/lib/constants';
import { ProofLightbox } from './ProofLightbox';

function CopyButton({ value }: { value: string }) {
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
      className="inline-flex items-center justify-center p-1.5 rounded border border-[#27272A] bg-[#09090B] text-zinc-400 hover:text-zinc-100 hover:border-zinc-600 transition-colors"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

interface DossierViewProps {
  profile: PublicScammerProfile;
  btcIntelList?: BtcLiveIntel[];
}

export function DossierView({ profile, btcIntelList = [] }: DossierViewProps) {
  const severityTone =
    profile.severity === 'critical'
      ? 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]'
      : profile.severity === 'high'
        ? 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]'
        : 'border-zinc-700 bg-zinc-800/60 text-zinc-300';

  const btcAddressMap = new Map<string, BtcAddressIntel>();
  for (const item of btcIntelList) {
    if (item.kind === 'address') {
      btcAddressMap.set(item.address, item);
    }
  }

  return (
    <div className="space-y-4">
      {/* Verdict Header */}
      <section className="rounded-lg border border-[#EF4444]/40 bg-[#111113] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#EF4444]">
              <ShieldAlert className="w-4 h-4" />
              <span>Verified Threat Dossier</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-xl sm:text-2xl font-mono font-semibold text-zinc-100">
                @{profile.currentHandle}
              </h1>
              <span className={`px-2 py-0.5 rounded border text-xs font-mono uppercase ${severityTone}`}>
                {profile.severity}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
              <span>
                X ID:{' '}
                <span className="font-mono text-zinc-200">
                  {profile.xUserId ?? 'Pending Lock'}
                </span>
              </span>
              {profile.xUserId && <CopyButton value={profile.xUserId} />}
              <span className="text-zinc-700">·</span>
              <span className="font-mono">
                Updated {new Date(profile.updatedAt).toISOString().slice(0, 10)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {profile.tags.map((tag) => (
              <span
                key={tag}
                className="px-2.5 py-1 rounded border border-[#27272A] bg-[#09090B] text-xs font-mono text-zinc-300"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Handle History Timeline */}
      <section className="rounded-lg border border-[#27272A] bg-[#111113] p-5">
        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-zinc-400 mb-3">
          <History className="w-3.5 h-3.5" />
          <span>Handle History Timeline ({profile.handleHistory.length})</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {profile.handleHistory.map((h, idx) => (
            <div key={`${h}-${idx}`} className="flex items-center gap-2">
              <span
                className={`px-2.5 py-1 rounded border font-mono text-xs ${
                  h === profile.currentHandle
                    ? 'border-[#EF4444]/40 bg-[#EF4444]/10 text-zinc-100'
                    : 'border-[#27272A] bg-[#09090B] text-zinc-400'
                }`}
              >
                @{h}
              </span>
              {idx < profile.handleHistory.length - 1 && (
                <ArrowRight className="w-3.5 h-3.5 text-zinc-600" />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Linked Wallets + Live BTC telemetry */}
      <section className="rounded-lg border border-[#27272A] bg-[#111113] p-5">
        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-zinc-400 mb-3">
          <Wallet className="w-3.5 h-3.5" />
          <span>Linked On-Chain Wallets ({profile.linkedWallets.length})</span>
        </div>
        {profile.linkedWallets.length === 0 ? (
          <p className="text-xs text-zinc-500">No linked on-chain addresses recorded yet.</p>
        ) : (
          <div className="space-y-2.5">
            {profile.linkedWallets.map((wallet, idx) => {
              const explorerUrl = getWalletExplorerUrl(wallet.chain as WalletChain, wallet.address);
              const liveBtc = wallet.chain === 'BTC' ? btcAddressMap.get(wallet.address) : undefined;
              return (
                <div
                  key={`${wallet.chain}-${wallet.address}-${idx}`}
                  className="rounded-md border border-[#27272A] bg-[#09090B] p-3 flex flex-col gap-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-1.5 py-0.5 rounded border border-[#27272A] bg-[#111113] font-mono text-[11px] text-zinc-300">
                        {wallet.chain}
                      </span>
                      <span className="font-mono text-xs sm:text-sm text-zinc-200 break-all">
                        {wallet.address}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <CopyButton value={wallet.address} />
                      <a
                        href={explorerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#27272A] bg-[#111113] text-xs text-zinc-300 hover:text-white hover:border-zinc-600 transition-colors"
                      >
                        <span>Explorer</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                  {wallet.label && <p className="text-xs text-zinc-500">{wallet.label}</p>}
                  {liveBtc && (
                    <div className="pt-2 border-t border-[#27272A]/70 flex flex-wrap items-center gap-4 text-xs font-mono text-zinc-400">
                      <span>Confirmed: {formatSatsToBtc(liveBtc.confirmedBalanceSats)} BTC</span>
                      <span>Txs: {liveBtc.txCount}</span>
                      {liveBtc.hasUnconfirmedRbfRisk && (
                        <span className="inline-flex items-center gap-1 text-[#F59E0B]">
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
      <section className="rounded-lg border border-[#27272A] bg-[#111113] p-5">
        <h2 className="text-xs font-mono uppercase tracking-wider text-zinc-400 mb-3">
          Verified Evidence Reports ({profile.reports.length})
        </h2>
        {profile.reports.length === 0 ? (
          <p className="text-xs text-zinc-500">No approved public incident narratives attached yet.</p>
        ) : (
          <div className="space-y-3">
            {profile.reports.map((rep) => {
              const txLink = rep.txidOrCa ? getTxOrCaExplorerUrl(rep.txidOrCa) : null;
              const safeArchive = rep.archiveUrl ? parseSafeArchiveUrl(rep.archiveUrl) : null;
              return (
                <article
                  key={rep.id}
                  className="rounded-md border border-[#27272A] bg-[#09090B] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded border border-[#27272A] bg-[#111113] font-mono text-zinc-300">
                        {rep.scamType}
                      </span>
                      <span className="font-mono text-zinc-500">
                        reported @{rep.submittedHandle}
                      </span>
                    </div>
                    <span className="font-mono text-zinc-500">
                      {new Date(rep.createdAt).toISOString().replace('T', ' ').slice(0, 16)} UTC
                    </span>
                  </div>

                  <p className="text-sm text-zinc-200 leading-relaxed whitespace-pre-wrap">
                    {rep.description}
                  </p>

                  {(rep.txidOrCa || safeArchive) && (
                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-mono">
                      {rep.txidOrCa && txLink && (
                        <a
                          href={txLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-zinc-400 hover:text-zinc-100 underline underline-offset-4 break-all"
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
                          className="inline-flex items-center gap-1 text-zinc-400 hover:text-zinc-100 underline underline-offset-4"
                        >
                          <span>Archive Proof ({safeArchive.hostname.replace(/^www\./, '')})</span>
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
