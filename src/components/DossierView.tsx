'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  AtSign,
  Check,
  Coins,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  History,
  Loader2,
  Orbit,
  Send,
  ShieldAlert,
  Users,
  Wallet,
} from 'lucide-react';
import type { PublicScammerProfile } from '@/lib/lookup';
import type { RelatedLink, RuggedToken, TokenChain, WalletChain } from '@/lib/constants';
import {
  getTokenExplorerLinks,
  getTxExplorerUrl,
  getTxOrCaExplorerUrl,
  getWalletExplorerUrl,
} from '@/lib/normalize';
import type { TokenIntelResponse } from '@/lib/token-intel';
import type { WalletIntelResponse } from '@/lib/wallet-intel';
import { parseSafeArchiveUrl } from '@/lib/validation';
import { CircleGraphSection } from './CircleGraphSection';
import { ProofLightbox } from './ProofLightbox';
import { TrustBadge } from './TrustBadge';

function formatUsd(amount?: number | null): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '$0';
  if (amount > 0 && amount < 1) return `$${amount.toFixed(6).replace(/0+$/, '').replace(/\.$/, '')}`;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: amount >= 1000 ? 0 : 2,
  }).format(amount);
}

function formatCompactNumber(val: number): string {
  if (!Number.isFinite(val)) return '0';
  return new Intl.NumberFormat('en-US', {
    notation: val >= 10_000 ? 'compact' : 'standard',
    maximumFractionDigits: 2,
  }).format(val);
}

function shortenAddr(addr: string): string {
  if (addr.length <= 16) return addr;
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function formatTimeAgo(iso: string | null): string {
  if (!iso) return 'Recent';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

function formatCompactLocation(loc: string): string {
  const base = loc.split('(')[0]?.trim();
  return base && base.length > 0 ? base : loc;
}

function formatSeverityLabel(severity: string): { label: string; className: string } {
  if (severity === 'critical') {
    return {
      label: 'Critical Risk',
      className: 'bg-rose-500/12 border-rose-500/30 text-rose-300',
    };
  }
  if (severity === 'high') {
    return {
      label: 'High Risk',
      className: 'bg-amber-500/12 border-amber-500/30 text-amber-300',
    };
  }
  return {
    label: 'Standard Watch',
    className: 'bg-white/[0.06] border-white/10 text-zinc-300',
  };
}

function CopyButton({ value, label }: { value: string; label?: string }) {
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
      title="Copy to clipboard"
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/10 bg-white/[0.05] text-[11px] font-mono text-zinc-400 hover:text-white hover:border-white/25 transition-colors shrink-0"
    >
      {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
      {label && <span>{copied ? 'Copied' : label}</span>}
    </button>
  );
}

/**
 * Splits report text cleanly around HTTPS URLs and turns approved domains into clickable links.
 */
function LinkifiedDescription({ text }: { text: string }) {
  const parts = text.split(/(https:\/\/[^\s)]+)/g);
  return (
    <p className="text-sm text-zinc-200 leading-relaxed whitespace-pre-wrap">
      {parts.map((part, idx) => {
        if (part.startsWith('https://')) {
          const safe = parseSafeArchiveUrl(part);
          if (safe) {
            return (
              <a
                key={`${part}-${idx}`}
                href={safe.toString()}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-xs text-zinc-100 underline decoration-zinc-400 underline-offset-4 hover:decoration-[#09090B]"
              >
                {part}
              </a>
            );
          }
        }
        return <Fragment key={idx}>{part}</Fragment>;
      })}
    </p>
  );
}

function ChannelIcon({ kind, url }: { kind?: RelatedLink['kind']; url: string }) {
  if (kind === 'telegram' || url.includes('t.me/')) {
    return <Send className="w-3.5 h-3.5 text-sky-600 shrink-0" />;
  }
  if (kind === 'x' || url.includes('x.com/') || url.includes('twitter.com/')) {
    return <AtSign className="w-3.5 h-3.5 text-zinc-100 shrink-0" />;
  }
  return <Globe className="w-3.5 h-3.5 text-zinc-400 shrink-0" />;
}

type SelectedTarget =
  | { kind: 'token'; token: RuggedToken; index: number }
  | { kind: 'wallet'; wallet: PublicScammerProfile['linkedWallets'][number]; index: number }
  | null;
type TxnWindowKey = 'm5' | 'h1' | 'h6' | 'h24';

interface DossierViewProps {
  profile: PublicScammerProfile;
}

export function DossierView({ profile }: DossierViewProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [circleModalOpen, setCircleModalOpen] = useState(false);

  const [selected, setSelected] = useState<SelectedTarget>(() => {
    if (profile.ruggedTokens[0]) {
      return { kind: 'token', token: profile.ruggedTokens[0], index: 0 };
    }
    if (profile.linkedWallets[0]) {
      return { kind: 'wallet', wallet: profile.linkedWallets[0], index: 0 };
    }
    return null;
  });

  const [txnWindow, setTxnWindow] = useState<TxnWindowKey>('h24');
  const [tokenIntel, setTokenIntel] = useState<TokenIntelResponse | null>(null);
  const [walletIntel, setWalletIntel] = useState<WalletIntelResponse | null>(null);
  const [loadingInspector, setLoadingInspector] = useState(false);

  // Deduplicate connected channels from profile.relatedLinks + token socials + safe report archives
  const channelLinks = useMemo<RelatedLink[]>(() => {
    const map = new Map<string, RelatedLink>();
    const addLink = (item: RelatedLink) => {
      const safe = parseSafeArchiveUrl(item.url);
      if (!safe) return;
      const key = safe.toString().toLowerCase();
      if (!map.has(key)) {
        map.set(key, { ...item, url: safe.toString() });
      }
    };

    addLink({
      label: `X · @${profile.currentHandle}`,
      url: `https://x.com/${encodeURIComponent(profile.currentHandle)}`,
      kind: 'x',
    });

    for (const link of profile.relatedLinks ?? []) {
      addLink(link);
    }

    for (const tok of profile.ruggedTokens) {
      if (tok.xUrl) {
        addLink({ label: `${tok.ticker} X`, url: tok.xUrl, kind: 'x' });
      }
      if (tok.telegramUrl) {
        addLink({ label: `${tok.ticker} Telegram`, url: tok.telegramUrl, kind: 'telegram' });
      }
    }

    for (const rep of profile.reports) {
      if (rep.archiveUrl) {
        const host = rep.archiveUrl.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] || 'Archive';
        const slug = rep.archiveUrl.split('/').filter(Boolean).pop() || host;
        addLink({
          label: host === 't.me' ? `Telegram · ${slug}` : `Archive · ${host}`,
          url: rep.archiveUrl,
          kind: host === 't.me' ? 'telegram' : host === 'x.com' || host === 'twitter.com' ? 'x' : 'other',
        });
      }
    }

    return [...map.values()];
  }, [profile]);

  const creditedReporters = useMemo(() => {
    const seen = new Map<string, string>();
    for (const rep of profile.reports) {
      const clean = rep.reportedBy?.trim().replace(/^@+/, '');
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.set(clean.toLowerCase(), clean);
      }
    }
    return [...seen.values()];
  }, [profile.reports]);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    setLoadingInspector(true);

    if (selected.kind === 'token') {
      setWalletIntel(null);
      fetch(
        `/api/v1/token-intel?ca=${encodeURIComponent(selected.token.ca)}&chain=${encodeURIComponent(selected.token.chain)}`
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((data: TokenIntelResponse | null) => {
          if (!cancelled) {
            setTokenIntel(data);
            setLoadingInspector(false);
          }
        })
        .catch(() => {
          if (!cancelled) setLoadingInspector(false);
        });
    } else {
      setTokenIntel(null);
      fetch(
        `/api/v1/wallet-intel?address=${encodeURIComponent(selected.wallet.address)}&chain=${encodeURIComponent(selected.wallet.chain)}`
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((data: WalletIntelResponse | null) => {
          if (!cancelled) {
            setWalletIntel(data);
            setLoadingInspector(false);
          }
        })
        .catch(() => {
          if (!cancelled) setLoadingInspector(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [selected]);

  const activeWindowStats = tokenIntel?.txns[txnWindow] ?? { buys: 0, sells: 0 };
  const totalWindowTxns = activeWindowStats.buys + activeWindowStats.sells;
  const buyPct =
    totalWindowTxns > 0 ? Math.round((activeWindowStats.buys / totalWindowTxns) * 100) : 50;
  const sev = formatSeverityLabel(profile.severity);
  const hasOnChainAssets =
    profile.ruggedTokens.length > 0 || profile.linkedWallets.length > 0;

  return (
    <div className="space-y-6">
      {/* ZONE 1: IDENTITY, STATUS & CONNECTED CHANNELS HERO */}
      <section className="glass-card rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/10 bg-white/[0.05] text-xs font-mono text-zinc-400 hover:text-white hover:border-white/25 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Search</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            {profile.associates.length > 0 && (
              <button
                type="button"
                onClick={() => setCircleModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/15 bg-zinc-950/90 text-zinc-100 font-medium hover:bg-zinc-100 hover:text-[#09090B] transition-colors shadow-2xs"
              >
                <Orbit className="w-3.5 h-3.5" />
                <span>{`The Circle (${profile.associates.length})`}</span>
              </button>
            )}
            {profile.reports.length > 0 && (
              <a
                href="#evidence"
                className="px-3 py-1.5 rounded-full border border-white/10 bg-white/[0.05] text-zinc-400 hover:text-white hover:border-white/25 transition-colors"
              >
                Evidence ({profile.reports.length})
              </a>
            )}
            {(profile.ruggedTokens.length > 0 || profile.linkedWallets.length > 0) && (
              <a
                href="#onchain"
                className="px-3 py-1.5 rounded-full border border-white/10 bg-white/[0.05] text-zinc-400 hover:text-white hover:border-white/25 transition-colors"
              >
                On-Chain ({profile.ruggedTokens.length + profile.linkedWallets.length})
              </a>
            )}
            <a
              href={`https://x.com/${encodeURIComponent(profile.currentHandle)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-zinc-100 text-[#09090B] font-semibold hover:bg-white transition-colors"
            >
              <span>Open X Profile</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {/* Core Identity Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            {!avatarFailed ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`https://unavatar.io/x/${encodeURIComponent(profile.currentHandle)}`}
                alt={`@${profile.currentHandle}`}
                width={56}
                height={56}
                onError={() => setAvatarFailed(true)}
                className="w-14 h-14 rounded-2xl border border-white/10 bg-zinc-950/90 object-cover shrink-0 shadow-sm"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-zinc-100 text-[#09090B] font-mono text-base font-semibold flex items-center justify-center shrink-0 shadow-sm">
                {profile.currentHandle.slice(0, 2).toUpperCase()}
              </div>
            )}

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-mono font-bold text-zinc-100 tracking-tight">
                  @{profile.currentHandle}
                </h1>
                <TrustBadge state={profile.trustState} />
                <span
                  className={`px-2.5 py-0.5 rounded-full border text-[11px] font-mono font-medium ${sev.className}`}
                >
                  {sev.label}
                </span>
                {profile.totalEstimatedStolenUsd > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-zinc-100 text-[#09090B] font-mono text-[11px] font-semibold">
                    Est. Drained: {formatUsd(profile.totalEstimatedStolenUsd)}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-white/10 bg-white/[0.05] font-mono">
                  <span>Permanent X ID:</span>
                  <strong className="text-zinc-100 font-semibold">
                    {profile.xUserId ?? 'Pending Lock'}
                  </strong>
                </span>
                {profile.xUserId && <CopyButton value={profile.xUserId} label="Copy ID" />}
                {profile.location && (
                  <span
                    title={profile.location}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-white/10 bg-white/[0.05] font-mono text-[11px] font-medium text-zinc-100"
                  >
                    <span aria-hidden="true">📍</span>
                    <span>{formatCompactLocation(profile.location)}</span>
                  </span>
                )}
                {typeof profile.usernameChangesCount === 'number' && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-amber-500/30 bg-amber-500/10 font-mono text-[11px] font-medium text-amber-200">
                    <History className="w-3 h-3 text-amber-300 shrink-0" />
                    <span>
                      {profile.usernameChangesCount}{' '}
                      {profile.usernameChangesCount === 1 ? 'handle change' : 'handle changes'}
                    </span>
                  </span>
                )}
                {creditedReporters.map((reporter) => (
                  <a
                    key={`top-credit-${reporter.toLowerCase()}`}
                    href={`https://x.com/${encodeURIComponent(reporter)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-white/10 bg-white/[0.05] font-mono text-[11px] font-medium text-zinc-100 hover:bg-zinc-100 hover:text-[#09090B] hover:border-zinc-100 transition-colors"
                  >
                    <span>{`Credited to @${reporter}`}</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                ))}
                <span className="font-mono text-[11px] text-zinc-400">
                  Updated {new Date(profile.updatedAt).toISOString().slice(0, 10)}
                </span>
              </div>
            </div>
          </div>

          {/* Classification Tags */}
          <div className="flex flex-wrap items-center gap-1.5">
            {profile.tags.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-full border border-white/10 bg-white/[0.05] text-xs font-mono font-medium text-zinc-100 shadow-2xs"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        {/* Connected Channels & External Links Strip */}
        {channelLinks.length > 0 && (
          <div className="pt-4 border-t border-white/[0.08] space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
              Connected Channels &amp; Token Socials
            </div>
            <div className="flex flex-wrap gap-2">
              {channelLinks.map((link) => (
                <a
                  key={link.url}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-white/10 bg-white/[0.05] text-xs font-mono text-zinc-100 hover:bg-white/[0.1] hover:border-white/25 shadow-2xs transition-all"
                >
                  <ChannelIcon kind={link.kind} url={link.url} />
                  <span>{link.label}</span>
                  <ExternalLink className="w-3 h-3 text-zinc-400" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Quick Summary Tiles + Handle History */}
        <div className="pt-4 border-t border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="text-zinc-400 uppercase tracking-wider mr-1">
              Handle History ({profile.handleHistory.length}):
            </span>
            {profile.handleHistory.map((h, idx) => (
              <div key={`${h}-${idx}`} className="flex items-center gap-1.5">
                <span
                  className={`px-2.5 py-0.5 rounded-full border ${
                    h === profile.currentHandle
                      ? 'border-zinc-100 bg-zinc-100 text-[#09090B] font-medium'
                      : 'border-white/10 bg-white/[0.05] text-zinc-400'
                  }`}
                >
                  @{h}
                </span>
                {idx < profile.handleHistory.length - 1 && (
                  <ArrowRight className="w-3 h-3 text-zinc-400" />
                )}
              </div>
            ))}
          </div>

          <div
            className={`grid ${
              profile.associates.length > 0 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
            } gap-2 shrink-0 text-center font-mono`}
          >
            {profile.associates.length > 0 && (
              <button
                type="button"
                onClick={() => setCircleModalOpen(true)}
                className="px-3 py-1.5 rounded-xl border border-white/[0.09] bg-white/[0.05] hover:border-white/30 transition-colors"
              >
                <div className="text-[10px] uppercase text-zinc-400">The Circle</div>
                <div className="text-sm font-bold text-zinc-100">{profile.associates.length}</div>
              </button>
            )}
            <div className="px-3 py-1.5 rounded-xl border border-white/[0.09] bg-white/[0.03]">
              <div className="text-[10px] uppercase text-zinc-400">Tokens</div>
              <div className="text-sm font-bold text-zinc-100">{profile.ruggedTokens.length}</div>
            </div>
            <div className="px-3 py-1.5 rounded-xl border border-white/[0.09] bg-white/[0.03]">
              <div className="text-[10px] uppercase text-zinc-400">Wallets</div>
              <div className="text-sm font-bold text-zinc-100">{profile.linkedWallets.length}</div>
            </div>
            <div className="px-3 py-1.5 rounded-xl border border-white/[0.09] bg-white/[0.03]">
              <div className="text-[10px] uppercase text-zinc-400">Proofs</div>
              <div className="text-sm font-bold text-zinc-100">{profile.reports.length}</div>
            </div>
          </div>
        </div>
      </section>

      {/* THE CIRCLE: ANIMATED RADIAL ASSOCIATE NETWORK */}
      {profile.associates.length > 0 && (
        <CircleGraphSection
          centerHandle={profile.currentHandle}
          centerXUserId={profile.xUserId}
          trustState={profile.trustState}
          associates={profile.associates}
          isModalOpen={circleModalOpen}
          onOpenModal={() => setCircleModalOpen(true)}
          onCloseModal={() => setCircleModalOpen(false)}
        />
      )}

      {/* ZONE 2: VISUAL EVIDENCE & VERIFIED INCIDENT REPORTS */}
      <section id="evidence" className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-zinc-100" />
            <h2 className="font-mono text-xs uppercase tracking-wider font-semibold text-zinc-100">
              Verified Evidence &amp; Incident Reports ({profile.reports.length})
            </h2>
          </div>
          <span className="text-[11px] font-mono text-zinc-400">
            Screenshots stripped of EXIF &amp; archived
          </span>
        </div>

        {profile.reports.length === 0 ? (
          <div className="glass-card rounded-3xl p-8 text-center text-xs font-mono text-zinc-400">
            No approved incident reports attached to this profile yet.
          </div>
        ) : (
          <div className="space-y-4">
            {profile.reports.map((rep, idx) => {
              const hasImages = rep.proofImages.length > 0;
              const useFullWidthGallery = rep.proofImages.length >= 3;
              const safeArchive = rep.archiveUrl ? parseSafeArchiveUrl(rep.archiveUrl) : null;
              const matchedToken = rep.txidOrCa
                ? profile.ruggedTokens.find(
                    (t) => t.ca.toLowerCase() === rep.txidOrCa!.toLowerCase()
                  )
                : undefined;
              const txLink = rep.txidOrCa ? getTxOrCaExplorerUrl(rep.txidOrCa) : null;

              return (
                <article
                  key={rep.id}
                  className="glass-card rounded-3xl p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
                >
                  <div
                    className={`${
                      hasImages && !useFullWidthGallery ? 'lg:col-span-7' : 'lg:col-span-12'
                    } space-y-4`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-1 rounded-full bg-zinc-100 text-[#09090B] font-mono text-[11px] font-medium">
                          {rep.scamType}
                        </span>
                        <span className="px-2.5 py-1 rounded-full border border-white/10 bg-white/[0.05] font-mono text-[11px] text-zinc-400">
                          Report #{idx + 1} · @{rep.submittedHandle}
                        </span>
                        {rep.reportedBy && (
                          <a
                            href={`https://x.com/${encodeURIComponent(rep.reportedBy.replace(/^@+/, ''))}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-white/10 bg-zinc-950/90 text-zinc-100 font-mono text-[11px] font-medium hover:bg-zinc-100 hover:text-[#09090B] hover:border-zinc-100 transition-colors"
                          >
                            <span>{`Credited to @${rep.reportedBy.replace(/^@+/, '')}`}</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                      <span className="font-mono text-xs text-zinc-400">
                        {new Date(rep.createdAt).toISOString().slice(0, 10)}
                      </span>
                    </div>

                    <div className="rounded-2xl border border-white/[0.09] bg-white/[0.04] p-4">
                      <LinkifiedDescription text={rep.description} />
                    </div>

                    {(rep.txidOrCa || safeArchive) && (
                      <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-4 space-y-3">
                        {rep.txidOrCa && (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[10px] font-mono uppercase text-zinc-400">
                                Referenced Contract / TXID
                              </div>
                              <div className="font-mono text-xs text-zinc-100 break-all mt-0.5">
                                {rep.txidOrCa}
                              </div>
                            </div>
                            <CopyButton value={rep.txidOrCa} label="Copy" />
                          </div>
                        )}

                        <div className="flex flex-wrap gap-1.5">
                          {matchedToken &&
                            getTokenExplorerLinks(matchedToken.chain, matchedToken.ca).map(
                              (link) => (
                                <a
                                  key={`proof-tok-${link.label}`}
                                  href={link.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/10 bg-zinc-950/90 text-[11px] font-mono text-zinc-100 hover:bg-zinc-100 hover:text-[#09090B] hover:border-zinc-100 transition-colors"
                                >
                                  <span>{link.label}</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              )
                            )}

                          {!matchedToken && rep.txidOrCa && txLink && (
                            <a
                              href={txLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/10 bg-zinc-950/90 text-[11px] font-mono text-zinc-100 hover:bg-zinc-100 hover:text-[#09090B] transition-colors"
                            >
                              <span>Explorer Lookup</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}

                          {safeArchive && (
                            <a
                              href={safeArchive.toString()}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/10 bg-zinc-950/90 text-[11px] font-mono text-zinc-100 hover:bg-zinc-100 hover:text-[#09090B] transition-colors"
                            >
                              <span>Source Link</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {hasImages && (
                    <div className={useFullWidthGallery ? 'lg:col-span-12 space-y-2' : 'lg:col-span-5'}>
                      {useFullWidthGallery && (
                        <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                          Attached Chart &amp; Evidence Screenshots ({rep.proofImages.length})
                        </div>
                      )}
                      <ProofLightbox images={rep.proofImages} layout="feature" />
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ZONE 3: ON-CHAIN TOKENS, LINKED WALLETS & LIVE TELEMETRY INSPECTOR */}
      <section id="onchain" className="space-y-3">
        {!hasOnChainAssets ? (
          <div className="glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-zinc-100">
                <Wallet className="w-3.5 h-3.5 text-zinc-400" />
                <span>On-Chain Wallet / Token Attribution Pending</span>
              </div>
              <p className="text-xs text-zinc-400">
                No wallet addresses or token contract addresses have been linked to @{profile.currentHandle} yet.
              </p>
            </div>
            <Link
              href={`/submit?handle=${encodeURIComponent(profile.currentHandle)}`}
              className="px-4 py-2 rounded-full bg-zinc-100 text-[#09090B] text-xs font-mono hover:bg-white transition-colors shrink-0"
            >
              Submit Wallet / CA →
            </Link>
          </div>
        ) : (
          <>
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-zinc-100" />
            <h2 className="font-mono text-xs uppercase tracking-wider font-semibold text-zinc-100">
              On-Chain Tokens, Wallets &amp; Live Inspector
            </h2>
          </div>
          <span className="text-[11px] font-mono text-zinc-400">
            Click any token or wallet on the left to inspect live data
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* LEFT COLUMN: Tokens + Wallets Both Visible Immediately */}
          <div className="lg:col-span-5 space-y-4">
            {/* Tokens Panel */}
            <div className="glass-card rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider font-semibold text-zinc-100">
                  <Coins className="w-3.5 h-3.5" />
                  <span>Tokens ({profile.ruggedTokens.length})</span>
                </span>
              </div>

              {profile.ruggedTokens.length === 0 ? (
                <p className="py-4 text-xs font-mono text-zinc-400 text-center">
                  No token contract addresses recorded.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {profile.ruggedTokens.map((token, idx) => {
                    const isActive =
                      selected?.kind === 'token' && selected.index === idx;
                    return (
                      <div
                        key={`${token.chain}-${token.ca}-${idx}`}
                        className={`rounded-2xl p-3.5 border transition-all space-y-2.5 ${
                          isActive
                            ? 'bg-zinc-950/90 border-white/30 ring-1 ring-[#09090B] shadow-sm'
                            : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.1] hover:border-white/25'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelected({ kind: 'token', token, index: idx })}
                          className="w-full text-left space-y-1.5 focus:outline-none"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-semibold text-sm text-zinc-100 truncate">
                                {token.name}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-zinc-100 text-[#09090B] font-mono text-[10px]">
                                {token.ticker}
                              </span>
                            </div>
                            <span className="px-2 py-0.5 rounded border border-white/10 bg-white/[0.03] font-mono text-[10px] text-zinc-400 shrink-0">
                              {token.chain}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                            <span className="text-zinc-400 truncate">{token.ca}</span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                            <span
                              className={
                                token.rugType === 'Live Reference Feed'
                                  ? 'text-emerald-300 font-medium'
                                  : 'text-amber-300 font-medium'
                              }
                            >
                              {token.rugType}
                              {token.ruggedAt ? ` · ${token.ruggedAt}` : ''}
                            </span>
                            {isActive && (
                              <span className="text-[10px] text-zinc-100 font-semibold">
                                ● Live Inspector
                              </span>
                            )}
                          </div>
                        </button>

                        {/* Compact Direct Trace Row */}
                        <div className="pt-2 border-t border-white/[0.08] flex flex-wrap items-center gap-1">
                          <CopyButton value={token.ca} label="CA" />
                          {getTokenExplorerLinks(token.chain, token.ca).map((link) => (
                            <a
                              key={`${token.ca}-${link.label}`}
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-white/10 bg-white/[0.04] text-[10px] font-mono text-zinc-100 hover:bg-zinc-100 hover:text-[#09090B] transition-colors"
                            >
                              <span>{link.label}</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Linked Wallets Panel */}
            <div className="glass-card rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider font-semibold text-zinc-100">
                  <Wallet className="w-3.5 h-3.5" />
                  <span>Linked Wallets ({profile.linkedWallets.length})</span>
                </span>
              </div>

              {profile.linkedWallets.length === 0 ? (
                <p className="py-4 text-xs font-mono text-zinc-400 text-center">
                  No linked wallets attached yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {profile.linkedWallets.map((wallet, idx) => {
                    const isActive =
                      selected?.kind === 'wallet' && selected.index === idx;
                    return (
                      <div
                        key={`${wallet.chain}-${wallet.address}-${idx}`}
                        className={`rounded-2xl p-3.5 border transition-all space-y-2.5 ${
                          isActive
                            ? 'bg-zinc-950/90 border-white/30 ring-1 ring-[#09090B] shadow-sm'
                            : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.1] hover:border-white/25'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelected({ kind: 'wallet', wallet, index: idx })}
                          className="w-full text-left space-y-1.5 focus:outline-none"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded bg-zinc-100 text-[#09090B] font-mono text-[10px]">
                                {wallet.chain}
                              </span>
                              {wallet.label && (
                                <span className="px-2 py-0.5 rounded border border-white/10 bg-white/[0.03] font-mono text-[10px] text-zinc-100">
                                  {wallet.label}
                                </span>
                              )}
                            </div>
                            {typeof wallet.estimatedStolenUsd === 'number' &&
                              wallet.estimatedStolenUsd > 0 && (
                                <span className="font-mono text-[11px] font-semibold text-zinc-100">
                                  {formatUsd(wallet.estimatedStolenUsd)}
                                </span>
                              )}
                          </div>
                          <p className="font-mono text-xs text-zinc-400 break-all">
                            {wallet.address}
                          </p>
                        </button>

                        <div className="pt-2 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <CopyButton value={wallet.address} label="Copy" />
                            <a
                              href={getWalletExplorerUrl(
                                wallet.chain as WalletChain,
                                wallet.address
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-white/10 bg-white/[0.04] text-[10px] font-mono text-zinc-100 hover:bg-zinc-100 hover:text-[#09090B] transition-colors"
                            >
                              <span>Explorer</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelected({ kind: 'wallet', wallet, index: idx })}
                            className="text-[11px] font-mono font-medium text-zinc-100 hover:underline"
                          >
                            {isActive ? '● Inspecting TXs' : 'Inspect TXs →'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: LIVE ON-CHAIN TELEMETRY INSPECTOR */}
          <div className="lg:col-span-7 glass-card rounded-3xl overflow-hidden min-h-[520px] flex flex-col">
            {!selected ? (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-center text-xs font-mono text-zinc-400 gap-2">
                <Activity className="w-5 h-5 text-zinc-400" />
                <span>Select a Token CA or Wallet to view live on-chain telemetry.</span>
              </div>
            ) : selected.kind === 'token' ? (
              <>
                <div className="px-5 py-4 border-b border-white/[0.08] bg-white/[0.03] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="text-base font-semibold text-zinc-100">
                        {selected.token.name}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-zinc-100 text-[#09090B] font-mono text-[11px]">
                        {selected.token.ticker}
                      </span>
                      <span className="px-2 py-0.5 rounded border border-white/10 bg-zinc-950/90 font-mono text-[11px] text-zinc-400">
                        {selected.token.chain}
                      </span>
                      {tokenIntel?.isDemoFallback && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 font-mono text-[10px]">
                          Simulated Demo Feed
                        </span>
                      )}
                    </div>
                    <CopyButton value={selected.token.ca} label="Copy CA" />
                  </div>

                  <div className="font-mono text-xs text-zinc-400 break-all">
                    {selected.token.ca}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {getTokenExplorerLinks(selected.token.chain, selected.token.ca).map((link) => (
                      <a
                        key={link.label}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/10 bg-white/[0.06] text-[11px] font-mono text-zinc-100 hover:bg-zinc-100 hover:text-[#09090B] hover:border-zinc-100 transition-colors"
                      >
                        <span>{link.label}</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ))}
                    {selected.token.txHash && (
                      <a
                        href={getTxExplorerUrl(selected.token.chain as TokenChain, selected.token.txHash)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/10 bg-white/[0.06] text-[11px] font-mono text-zinc-400 hover:text-white"
                      >
                        <span>Deployer TX</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                    {selected.token.xUrl && (
                      <a
                        href={selected.token.xUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/10 bg-white/[0.06] text-[11px] font-mono text-zinc-100 hover:bg-zinc-100 hover:text-[#09090B] transition-colors"
                      >
                        <span>Coin X</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                    {selected.token.telegramUrl && (
                      <a
                        href={selected.token.telegramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/10 bg-white/[0.06] text-[11px] font-mono text-zinc-100 hover:bg-zinc-100 hover:text-[#09090B] transition-colors"
                      >
                        <span>Coin TG</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  {loadingInspector && !tokenIntel ? (
                    <div className="py-16 flex items-center justify-center gap-2 text-xs font-mono text-zinc-400">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Fetching live DexScreener, GeckoTerminal swaps &amp; RugCheck...</span>
                    </div>
                  ) : tokenIntel ? (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="rounded-xl border border-white/[0.09] bg-white/[0.05] p-3">
                          <div className="text-[10px] font-mono uppercase text-zinc-400">Price</div>
                          <div className="text-sm font-mono font-semibold text-zinc-100 mt-0.5 truncate">
                            {tokenIntel.priceUsd ? `$${tokenIntel.priceUsd}` : '—'}
                          </div>
                        </div>
                        <div className="rounded-xl border border-white/[0.09] bg-white/[0.05] p-3">
                          <div className="text-[10px] font-mono uppercase text-zinc-400">Liquidity</div>
                          <div className="text-sm font-mono font-semibold text-zinc-100 mt-0.5">
                            {formatUsd(tokenIntel.liquidityUsd)}
                          </div>
                        </div>
                        <div className="rounded-xl border border-white/[0.09] bg-white/[0.05] p-3">
                          <div className="text-[10px] font-mono uppercase text-zinc-400">Market Cap</div>
                          <div className="text-sm font-mono font-semibold text-zinc-100 mt-0.5">
                            {formatUsd(tokenIntel.marketCap ?? tokenIntel.fdv)}
                          </div>
                        </div>
                        <div className="rounded-xl border border-white/[0.09] bg-white/[0.05] p-3">
                          <div className="text-[10px] font-mono uppercase text-zinc-400">24h Change</div>
                          <div
                            className={`text-sm font-mono font-semibold mt-0.5 ${
                              (tokenIntel.priceChange24h ?? 0) < 0
                                ? 'text-rose-400'
                                : 'text-emerald-400'
                            }`}
                          >
                            {tokenIntel.priceChange24h !== null
                              ? `${tokenIntel.priceChange24h > 0 ? '+' : ''}${tokenIntel.priceChange24h.toFixed(1)}%`
                              : '—'}
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl border border-white/[0.09] bg-white/[0.05] p-3.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                          <span className="text-zinc-400 uppercase">
                            Buy vs. Sell Activity ({tokenIntel.dexId ?? selected.token.chain})
                          </span>
                          <div className="inline-flex gap-1">
                            {(['m5', 'h1', 'h6', 'h24'] as TxnWindowKey[]).map((w) => (
                              <button
                                key={w}
                                type="button"
                                onClick={() => setTxnWindow(w)}
                                className={`px-2 py-0.5 rounded-md uppercase transition-colors ${
                                  txnWindow === w
                                    ? 'bg-zinc-100 text-[#09090B]'
                                    : 'bg-white/[0.06] text-zinc-400 hover:text-white'
                                }`}
                              >
                                {w}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="h-2.5 w-full rounded-full overflow-hidden bg-rose-500/80 flex">
                          <div
                            className="h-full bg-emerald-500 transition-all"
                            style={{ width: `${buyPct}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-xs font-mono">
                          <span className="text-emerald-300 font-medium">
                            Buys: {activeWindowStats.buys.toLocaleString('en-US')} ({buyPct}%)
                          </span>
                          <span className="text-rose-300 font-medium">
                            Sells: {activeWindowStats.sells.toLocaleString('en-US')} ({100 - buyPct}%)
                          </span>
                        </div>
                      </div>

                      {tokenIntel.rugCheck && (
                        <div className="rounded-xl border border-white/[0.09] bg-white/[0.05] p-3.5 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                            <span className="inline-flex items-center gap-1.5 font-medium text-zinc-100">
                              <ShieldAlert className="w-3.5 h-3.5" />
                              <span>RugCheck Security Summary</span>
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {typeof tokenIntel.rugCheck.insidersDetected === 'number' &&
                                tokenIntel.rugCheck.insidersDetected > 0 && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[11px] font-medium">
                                    <Users className="w-3 h-3" />
                                    {tokenIntel.rugCheck.insidersDetected} Insiders Flagged
                                  </span>
                                )}
                              {tokenIntel.rugCheck.lpLockedPct !== null && (
                                <span className="px-2 py-0.5 rounded bg-white/[0.06] text-zinc-100 text-[11px]">
                                  LP Locked: {tokenIntel.rugCheck.lpLockedPct.toFixed(1)}%
                                </span>
                              )}
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                  tokenIntel.rugCheck.scoreNormalised >= 50
                                    ? 'bg-rose-500/15 text-rose-300'
                                    : tokenIntel.rugCheck.scoreNormalised >= 15
                                      ? 'bg-amber-500/15 text-amber-300'
                                      : 'bg-emerald-500/15 text-emerald-300'
                                }`}
                              >
                                Risk Score: {tokenIntel.rugCheck.scoreNormalised}/100
                              </span>
                            </div>
                          </div>

                          {tokenIntel.rugCheck.creator && (
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/[0.08] text-[11px] font-mono">
                              <span className="text-zinc-400">
                                On-Chain Creator:{' '}
                                <a
                                  href={`https://solscan.io/account/${encodeURIComponent(tokenIntel.rugCheck.creator)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-zinc-100 font-medium hover:underline"
                                >
                                  {shortenAddr(tokenIntel.rugCheck.creator)}
                                </a>
                              </span>
                              <CopyButton value={tokenIntel.rugCheck.creator} label="Copy Creator" />
                            </div>
                          )}

                          {tokenIntel.rugCheck.risks.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {tokenIntel.rugCheck.risks.map((risk, rIdx) => (
                                <span
                                  key={`${risk.name}-${rIdx}`}
                                  title={risk.description}
                                  className="px-2 py-0.5 rounded-md border border-white/10 bg-white/[0.03] text-[11px] font-mono text-zinc-400"
                                >
                                  {risk.name}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="rounded-xl border border-white/[0.09] bg-white/[0.05] overflow-hidden">
                        <div className="px-3.5 py-2.5 border-b border-white/[0.08] flex items-center justify-between text-[11px] font-mono uppercase text-zinc-400">
                          <span>
                            {tokenIntel.isDemoFallback
                              ? 'Recent Trades (Simulated Demo Feed)'
                              : 'Live Recent Swaps (GeckoTerminal)'}
                          </span>
                          <span>{tokenIntel.trades.length} shown</span>
                        </div>

                        {tokenIntel.trades.length === 0 ? (
                          <div className="p-6 text-center text-xs font-mono text-zinc-400">
                            No recent trades indexed for this pool.
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs font-mono">
                              <thead>
                                <tr className="border-b border-white/[0.08] text-[10px] uppercase text-zinc-400 bg-white/[0.03]">
                                  <th className="py-2 px-3">Type</th>
                                  <th className="py-2 px-3">USD</th>
                                  <th className="py-2 px-3">Tokens</th>
                                  <th className="py-2 px-3">Maker</th>
                                  <th className="py-2 px-3 text-right">Time</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-zinc-200/60">
                                {tokenIntel.trades.map((tr, tIdx) => {
                                  const makerHref =
                                    selected.token.chain === 'SOL'
                                      ? `https://solscan.io/account/${encodeURIComponent(tr.maker)}`
                                      : getWalletExplorerUrl(selected.token.chain, tr.maker);
                                  return (
                                    <tr
                                      key={`${tr.txHash}-${tIdx}`}
                                      className="hover:bg-white/[0.08] transition-colors"
                                    >
                                      <td className="py-2 px-3">
                                        <span
                                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                                            tr.kind === 'buy'
                                              ? 'bg-emerald-500/15 text-emerald-300'
                                              : 'bg-rose-500/15 text-rose-300'
                                          }`}
                                        >
                                          {tr.kind}
                                        </span>
                                      </td>
                                      <td className="py-2 px-3 font-medium text-zinc-100">
                                        {formatUsd(tr.volumeUsd)}
                                      </td>
                                      <td className="py-2 px-3 text-zinc-400">
                                        {formatCompactNumber(tr.tokenAmount)}
                                      </td>
                                      <td className="py-2 px-3">
                                        <a
                                          href={makerHref}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 text-zinc-100 hover:underline"
                                        >
                                          <span>{shortenAddr(tr.maker)}</span>
                                          <ExternalLink className="w-2.5 h-2.5 text-zinc-400" />
                                        </a>
                                      </td>
                                      <td className="py-2 px-3 text-right text-zinc-400">
                                        {tokenIntel.isDemoFallback ? (
                                          <span>{formatTimeAgo(tr.timestamp)}</span>
                                        ) : (
                                          <a
                                            href={getTxExplorerUrl(selected.token.chain, tr.txHash)}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 hover:text-white hover:underline"
                                          >
                                            <span>{formatTimeAgo(tr.timestamp)}</span>
                                            <ExternalLink className="w-2.5 h-2.5 text-zinc-400" />
                                          </a>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </>
                  ) : null}
                </div>
              </>
            ) : (
              /* WALLET INSPECTOR */
              <>
                <div className="px-5 py-4 border-b border-white/[0.08] bg-white/[0.03] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded bg-zinc-100 text-[#09090B] font-mono text-[11px]">
                        {selected.wallet.chain}
                      </span>
                      {selected.wallet.label && (
                        <span className="px-2.5 py-0.5 rounded border border-white/10 bg-zinc-950/90 font-mono text-[11px] text-zinc-100">
                          {selected.wallet.label}
                        </span>
                      )}
                      {typeof selected.wallet.estimatedStolenUsd === 'number' &&
                        selected.wallet.estimatedStolenUsd > 0 && (
                          <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] font-mono text-[11px] font-semibold text-zinc-100">
                            Est. Stolen: {formatUsd(selected.wallet.estimatedStolenUsd)}
                          </span>
                        )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <CopyButton value={selected.wallet.address} label="Copy" />
                      <a
                        href={getWalletExplorerUrl(
                          selected.wallet.chain as WalletChain,
                          selected.wallet.address
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/10 bg-zinc-950/90 text-[11px] font-mono text-zinc-100 hover:bg-zinc-100 hover:text-[#09090B] transition-colors"
                      >
                        <span>Explorer</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>

                  <div className="font-mono text-xs text-zinc-400 break-all">
                    {selected.wallet.address}
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  {loadingInspector && !walletIntel ? (
                    <div className="py-16 flex items-center justify-center gap-2 text-xs font-mono text-zinc-400">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading live wallet transactions...</span>
                    </div>
                  ) : walletIntel ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div className="rounded-xl border border-white/[0.09] bg-white/[0.05] p-3">
                          <div className="text-[10px] font-mono uppercase text-zinc-400">Source</div>
                          <div className="text-xs font-mono font-semibold text-zinc-100 mt-1">
                            {walletIntel.source}
                          </div>
                        </div>
                        <div className="rounded-xl border border-white/[0.09] bg-white/[0.05] p-3">
                          <div className="text-[10px] font-mono uppercase text-zinc-400">Balance</div>
                          <div className="text-xs font-mono font-semibold text-zinc-100 mt-1">
                            {walletIntel.balanceLabel ?? 'Check Explorer'}
                          </div>
                        </div>
                        <div className="rounded-xl border border-white/[0.09] bg-white/[0.05] p-3">
                          <div className="text-[10px] font-mono uppercase text-zinc-400">Activity</div>
                          <div className="text-xs font-mono font-semibold text-zinc-100 mt-1">
                            {walletIntel.txCountLabel ?? `${walletIntel.transactions.length} txs`}
                          </div>
                        </div>
                      </div>

                      {walletIntel.rbfWarning && (
                        <div className="rounded-xl border border-amber-500/35 bg-amber-950/35 px-3.5 py-2.5 flex items-center gap-2 text-xs font-mono text-amber-200">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>Unconfirmed Replace-By-Fee (RBF) activity detected on this BTC wallet.</span>
                        </div>
                      )}

                      <div className="rounded-xl border border-white/[0.09] bg-white/[0.05] overflow-hidden">
                        <div className="px-3.5 py-2.5 border-b border-white/[0.08] flex items-center justify-between text-[11px] font-mono uppercase text-zinc-400">
                          <span>Recent Wallet Transactions</span>
                          <span>{walletIntel.transactions.length} shown</span>
                        </div>

                        {walletIntel.transactions.length === 0 ? (
                          <div className="p-6 text-center text-xs font-mono text-zinc-400">
                            No recent transactions returned by public RPC; use Explorer link above.
                          </div>
                        ) : (
                          <div className="divide-y divide-zinc-200/60">
                            {walletIntel.transactions.map((tx, idx) => (
                              <div
                                key={`${tx.hash}-${idx}`}
                                className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono hover:bg-white/[0.08]"
                              >
                                <div className="space-y-0.5 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="px-2 py-0.5 rounded bg-white/12 text-zinc-100 border border-white/15 text-[10px]">
                                      {tx.type}
                                    </span>
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] ${
                                        tx.status === 'Confirmed'
                                          ? 'bg-emerald-500/15 text-emerald-300'
                                          : tx.status === 'Pending'
                                            ? 'bg-amber-500/15 text-amber-300'
                                            : 'bg-rose-500/15 text-rose-300'
                                      }`}
                                    >
                                      {tx.status}
                                    </span>
                                  </div>
                                  <div className="text-zinc-400 truncate">{tx.amountLabel}</div>
                                </div>

                                <div className="flex items-center gap-3 shrink-0 text-zinc-400">
                                  {tx.timestamp && <span>{formatTimeAgo(tx.timestamp)}</span>}
                                  <a
                                    href={tx.explorerUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-zinc-100 hover:underline"
                                  >
                                    <span>{shortenAddr(tx.hash)}</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  ) : null}
                </div>
              </>
            )}
          </div>
        </div>
          </>
        )}
      </section>
    </div>
  );
}
