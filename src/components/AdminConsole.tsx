'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  Check,
  Clock,
  Coins,
  Copy,
  ExternalLink,
  Inbox,
  KeyRound,
  Layers,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Search,
  ShieldAlert,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  RUG_TYPES,
  SCAM_TAGS,
  SEVERITIES,
  TOKEN_CHAINS,
  TRUST_STATES,
  WALLET_CHAINS,
  WALLET_ROLES,
  type LinkedWallet,
  type RuggedToken,
  type ScamTag,
  type Severity,
  type TokenChain,
  type TrustState,
  type WalletChain,
} from '@/lib/constants';
import { parseSafeArchiveUrl } from '@/lib/validation';
import { ProofLightbox } from './ProofLightbox';
import { TrustBadge } from './TrustBadge';

interface AdminReport {
  id: string;
  submittedHandle: string;
  reportedBy?: string | null;
  scamType: string;
  description: string;
  archiveUrl: string | null;
  txidOrCa: string | null;
  proofImages: string[];
  submittedWallets: LinkedWallet[];
  submittedTokens: RuggedToken[];
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

interface InboxReport extends AdminReport {
  scammerId: string;
  dossier: {
    id: string;
    xUserId: string | null;
    currentHandle: string;
    handleHistory: string[];
    tags: ScamTag[];
    trustState: TrustState;
    severity: Severity;
    status: 'pending' | 'verified' | 'rejected';
    totalEstimatedStolenUsd: number;
    walletCount: number;
    tokenCount: number;
  };
}

interface AdminScammer {
  id: string;
  xUserId: string | null;
  currentHandle: string;
  handleHistory: string[];
  location: string | null;
  usernameChangesCount: number | null;
  tags: ScamTag[];
  linkedWallets: LinkedWallet[];
  ruggedTokens: RuggedToken[];
  totalEstimatedStolenUsd: number;
  trustState: TrustState;
  severity: Severity;
  status: 'pending' | 'verified' | 'rejected';
  createdAt: string;
  updatedAt: string;
  reports: AdminReport[];
}

interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  targetId: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

interface AdminConsoleProps {
  initialActor: string | null;
}

type MainSection = 'reports' | 'dossiers' | 'audit';
type ReportFilter = 'pending' | 'approved' | 'rejected' | 'all';
type DossierFilter = 'pending' | 'verified' | 'rejected';

function formatUtc(iso: string): string {
  return `${new Date(iso).toISOString().replace('T', ' ').slice(0, 16)} UTC`;
}

function CopyChip({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  return (
    <button
      type="button"
      onClick={onCopy}
      title={`Copy ${value}`}
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-white/10 bg-zinc-950/90 text-[11px] font-mono text-zinc-100 hover:border-white/25 transition-colors max-w-full"
    >
      <span className="truncate max-w-[260px] sm:max-w-[360px]">{label ?? value}</span>
      {copied ? (
        <Check className="w-3 h-3 text-emerald-400 shrink-0" />
      ) : (
        <Copy className="w-3 h-3 text-zinc-400 shrink-0" />
      )}
    </button>
  );
}

function ReportEvidenceDetails({ report }: { report: AdminReport }) {
  const safeArchive = report.archiveUrl ? parseSafeArchiveUrl(report.archiveUrl) : null;
  const hasWallets = (report.submittedWallets?.length ?? 0) > 0;
  const hasTokens = (report.submittedTokens?.length ?? 0) > 0;

  return (
    <div className="space-y-2.5">
      <p className="text-sm text-zinc-200 leading-relaxed whitespace-pre-wrap">
        {report.description}
      </p>

      {(report.txidOrCa || safeArchive || report.reportedBy) && (
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          {report.reportedBy && (
            <a
              href={`https://x.com/${encodeURIComponent(report.reportedBy.replace(/^@+/, ''))}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-white/10 bg-zinc-950/90 text-[11px] text-zinc-100 hover:border-white/25 transition-colors"
            >
              <span>Credited to @{report.reportedBy.replace(/^@+/, '')}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          {report.txidOrCa && (
            <div className="inline-flex items-center gap-1.5">
              <span className="text-[11px] uppercase text-zinc-400">TX / CA:</span>
              <CopyChip value={report.txidOrCa} />
            </div>
          )}
          {safeArchive && (
            <a
              href={safeArchive.toString()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-white/10 bg-zinc-950/90 text-[11px] text-zinc-100 hover:border-white/25 transition-colors"
            >
              <span>Ref ({safeArchive.hostname.replace(/^www\./, '')})</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}

      {hasWallets && (
        <div className="rounded-xl border border-white/[0.09] bg-white/[0.03] p-2.5 space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase text-zinc-400">
            <Wallet className="w-3 h-3" />
            <span>Submitted Wallets ({report.submittedWallets.length})</span>
          </div>
          <div className="space-y-1">
            {report.submittedWallets.map((w, idx) => (
              <div
                key={`${w.chain}-${w.address}-${idx}`}
                className="flex flex-wrap items-center gap-2 text-xs font-mono"
              >
                <span className="px-1.5 py-0.5 rounded bg-white/12 text-zinc-100 border border-white/15 text-[10px]">
                  {w.chain}
                </span>
                <CopyChip value={w.address} />
                {w.label && <span className="text-zinc-400 text-[11px]">{w.label}</span>}
                {typeof w.estimatedStolenUsd === 'number' && w.estimatedStolenUsd > 0 && (
                  <span className="text-rose-300 text-[11px]">
                    ~${w.estimatedStolenUsd.toLocaleString()}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {hasTokens && (
        <div className="rounded-xl border border-white/[0.09] bg-white/[0.03] p-2.5 space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase text-zinc-400">
            <Coins className="w-3 h-3" />
            <span>Submitted Token CAs ({report.submittedTokens.length})</span>
          </div>
          <div className="space-y-1">
            {report.submittedTokens.map((t, idx) => (
              <div
                key={`${t.chain}-${t.ca}-${idx}`}
                className="flex flex-wrap items-center gap-2 text-xs font-mono"
              >
                <span className="px-1.5 py-0.5 rounded bg-white/12 text-zinc-100 border border-white/15 text-[10px]">
                  {t.chain}
                </span>
                <span className="font-medium text-zinc-100">
                  {t.name} ({t.ticker})
                </span>
                <CopyChip value={t.ca} />
                <span className="text-zinc-400 text-[11px]">{t.rugType}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <ProofLightbox images={report.proofImages} basePath="/api/admin/uploads" />
    </div>
  );
}

function ReportInboxCard({
  report,
  onReviewed,
  onOpenDossierEditor,
}: {
  report: InboxReport;
  onReviewed: (msg: string) => void;
  onOpenDossierEditor: (handle: string, status: DossierFilter) => void;
}) {
  const [trustState, setTrustState] = useState<TrustState>(
    report.dossier.status === 'pending' ? 'black' : report.dossier.trustState
  );
  const [xUserId, setXUserId] = useState(report.dossier.xUserId ?? '');
  const [reportedBy, setReportedBy] = useState(report.reportedBy ?? '');
  const [mergeEvidence, setMergeEvidence] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submitReview = async (
    action: 'approve' | 'reject' | 'reopen',
    options?: { verifyDossier?: boolean; rejectPendingDossier?: boolean }
  ) => {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(`/api/admin/reports/${report.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          mergeEvidence,
          ...(action === 'approve'
            ? {
                verifyDossier: Boolean(options?.verifyDossier),
                trustState,
                xUserId: xUserId.trim() || undefined,
                reportedBy: reportedBy.trim() ? reportedBy.trim() : null,
              }
            : {}),
          ...(action === 'reject'
            ? { rejectPendingDossier: Boolean(options?.rejectPendingDossier) }
            : {}),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        merged?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setErr(data.error ?? 'Failed to update report.');
        return;
      }

      if (action === 'approve') {
        onReviewed(
          data.merged
            ? `Approved report & merged @${report.submittedHandle} into X ID ${xUserId.trim()}.`
            : options?.verifyDossier
              ? `Approved report & published @${report.dossier.currentHandle} (${trustState}).`
              : `Approved report for @${report.dossier.currentHandle}.`
        );
      } else if (action === 'reject') {
        onReviewed(`Rejected report for @${report.submittedHandle}.`);
      } else {
        onReviewed(`Reopened report for @${report.submittedHandle}.`);
      }
    } catch {
      setErr('Network error while reviewing report.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (
      !window.confirm(
        `Permanently delete this report for @${report.submittedHandle} and its uploaded proof images?`
      )
    ) {
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(`/api/admin/reports/${report.id}`, { method: 'DELETE' });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setErr(data.error ?? 'Delete failed.');
        return;
      }
      onReviewed(`Deleted report for @${report.submittedHandle}.`);
    } catch {
      setErr('Network error while deleting report.');
    } finally {
      setBusy(false);
    }
  };

  const statusTone =
    report.status === 'approved'
      ? 'border-emerald-500/35 bg-emerald-950/35 text-emerald-300'
      : report.status === 'rejected'
        ? 'border-rose-500/30 bg-rose-950/35 text-rose-300'
        : 'border-amber-500/35 bg-amber-950/35 text-amber-200';

  return (
    <article className="glass-card rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.09] pb-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-base font-semibold text-zinc-100">
              @{report.submittedHandle}
            </span>
            <span className={`px-2 py-0.5 rounded-full border text-[11px] font-mono uppercase ${statusTone}`}>
              report: {report.status}
            </span>
            <span className="px-2 py-0.5 rounded-full border border-white/10 bg-zinc-950/90 text-[11px] font-mono text-zinc-100">
              {report.scamType}
            </span>
            <TrustBadge state={report.dossier.trustState} />
            {report.reportedBy && (
              <a
                href={`https://x.com/${encodeURIComponent(report.reportedBy.replace(/^@+/, ''))}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-white/10 bg-zinc-950/90 text-[11px] font-mono text-zinc-100 hover:border-white/25"
              >
                <span>Credited to @{report.reportedBy.replace(/^@+/, '')}</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-zinc-400">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {formatUtc(report.createdAt)}
            </span>
            <span>·</span>
            <span>
              Dossier: @{report.dossier.currentHandle} ({report.dossier.status})
            </span>
            {report.dossier.xUserId && (
              <>
                <span>·</span>
                <span>X ID: {report.dossier.xUserId}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {report.dossier.status === 'verified' && (
            <Link
              href={`/scammer/${report.dossier.id}`}
              target="_blank"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/10 bg-zinc-950/90 text-[11px] font-mono text-zinc-100 hover:border-white/25"
            >
              <span>Public Dossier</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          )}
          <button
            type="button"
            onClick={() =>
              onOpenDossierEditor(report.dossier.currentHandle, report.dossier.status)
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/10 bg-zinc-950/90 text-[11px] font-mono text-zinc-400 hover:text-white hover:border-white/25"
          >
            <Layers className="w-3 h-3" />
            <span>Full Editor</span>
          </button>
        </div>
      </div>

      {err && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-950/35 px-3 py-2 text-xs font-mono text-rose-300">
          {err}
        </div>
      )}

      <ReportEvidenceDetails report={report} />

      {/* Quick Review Controls */}
      <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5 space-y-3">
        {report.status !== 'approved' && (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4 space-y-1">
              <label className="block text-[10px] font-mono uppercase text-zinc-400">
                Verdict Trust State
              </label>
              <div className="flex gap-1">
                {TRUST_STATES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setTrustState(st)}
                    className={`flex-1 py-1 rounded-lg border text-[11px] font-mono uppercase transition-all ${
                      trustState === st
                        ? st === 'black'
                          ? 'bg-zinc-100 text-[#09090B] border-zinc-100'
                          : st === 'yellow'
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-zinc-950/90 border-white/10 text-zinc-400'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="sm:col-span-3 space-y-1">
              <label className="block text-[10px] font-mono uppercase text-zinc-400">
                Permanent X User ID
              </label>
              <input
                type="text"
                value={xUserId}
                onChange={(e) => setXUserId(e.target.value)}
                placeholder="Numeric ID (auto-merges)"
                className="w-full rounded-lg border border-white/10 bg-zinc-950/90 px-2.5 py-1.5 text-xs font-mono text-zinc-100"
              />
            </div>

            <div className="sm:col-span-3 space-y-1">
              <label className="block text-[10px] font-mono uppercase text-zinc-400">
                Credit X Handle
              </label>
              <input
                type="text"
                value={reportedBy}
                onChange={(e) => setReportedBy(e.target.value)}
                placeholder="@CryptoScamLens"
                className="w-full rounded-lg border border-white/10 bg-zinc-950/90 px-2.5 py-1.5 text-xs font-mono text-zinc-100"
              />
            </div>

            <label className="sm:col-span-2 flex items-center gap-2 text-xs text-zinc-400 cursor-pointer pb-1">
              <input
                type="checkbox"
                checked={mergeEvidence}
                onChange={(e) => setMergeEvidence(e.target.checked)}
                className="rounded border-white/15"
              />
              <span>Merge CAs</span>
            </label>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap gap-2">
            {report.status !== 'approved' && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => submitReview('approve', { verifyDossier: true })}
                  className="px-3.5 py-1.5 rounded-xl bg-zinc-100 text-[#09090B] text-xs font-medium hover:bg-white disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Approve &amp; Publish ({trustState})</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => submitReview('approve', { verifyDossier: false })}
                  className="px-3 py-1.5 rounded-xl border border-emerald-500/35 bg-emerald-950/35 text-emerald-300 text-xs font-mono hover:bg-emerald-950/60 disabled:opacity-50"
                >
                  Approve Report Only
                </button>
              </>
            )}

            {report.status !== 'rejected' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => submitReview('reject', { rejectPendingDossier: true })}
                className="px-3 py-1.5 rounded-xl border border-rose-500/35 bg-rose-950/35 text-rose-300 text-xs font-mono hover:bg-rose-950/60 disabled:opacity-50"
              >
                Reject Report
              </button>
            )}

            {report.status !== 'pending' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => submitReview('reopen')}
                className="px-3 py-1.5 rounded-xl border border-white/10 bg-zinc-950/90 text-xs font-mono text-zinc-100 hover:border-white/25 disabled:opacity-50 inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Move to Pending</span>
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleDelete}
            className="px-2.5 py-1.5 rounded-xl text-xs font-mono text-zinc-400 hover:text-rose-400 inline-flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        </div>
      </div>
    </article>
  );
}

function QueueItemEditor({
  item,
  onSaved,
}: {
  item: AdminScammer;
  onSaved: (msg: string) => void;
}) {
  const [xUserId, setXUserId] = useState(item.xUserId ?? '');
  const [currentHandle, setCurrentHandle] = useState(item.currentHandle);
  const [historyText, setHistoryText] = useState(item.handleHistory.join(', '));
  const [location, setLocation] = useState(item.location ?? '');
  const [usernameChangesCount, setUsernameChangesCount] = useState(
    item.usernameChangesCount !== null && item.usernameChangesCount !== undefined
      ? String(item.usernameChangesCount)
      : ''
  );
  const [tags, setTags] = useState<ScamTag[]>(item.tags);
  const [trustState, setTrustState] = useState<TrustState>(item.trustState);
  const [severity, setSeverity] = useState<Severity>(item.severity);
  const [totalStolen, setTotalStolen] = useState(String(item.totalEstimatedStolenUsd ?? 0));
  const [wallets, setWallets] = useState<LinkedWallet[]>(item.linkedWallets);
  const [tokens, setTokens] = useState<RuggedToken[]>(item.ruggedTokens ?? []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const toggleTag = (tag: ScamTag) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const importReporterEvidence = (rep: AdminReport) => {
    if (rep.submittedWallets?.length) {
      setWallets((prev) => {
        const keys = new Set(prev.map((w) => `${w.chain}:${w.address.toLowerCase()}`));
        const additions = rep.submittedWallets.filter(
          (w) => !keys.has(`${w.chain}:${w.address.toLowerCase()}`)
        );
        return [...prev, ...additions];
      });
    }
    if (rep.submittedTokens?.length) {
      setTokens((prev) => {
        const keys = new Set(prev.map((t) => `${t.chain}:${t.ca.toLowerCase()}`));
        const additions = rep.submittedTokens.filter(
          (t) => !keys.has(`${t.chain}:${t.ca.toLowerCase()}`)
        );
        return [...prev, ...additions];
      });
    }
  };

  const reviewSingleReport = async (
    rep: AdminReport,
    action: 'approve' | 'reject' | 'delete'
  ) => {
    if (
      action === 'delete' &&
      !window.confirm(`Delete report for @${rep.submittedHandle} permanently?`)
    ) {
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const res =
        action === 'delete'
          ? await fetch(`/api/admin/reports/${rep.id}`, { method: 'DELETE' })
          : await fetch(`/api/admin/reports/${rep.id}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action,
                mergeEvidence: action === 'approve',
                verifyDossier: false,
              }),
            });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setErr(data.error ?? 'Report action failed.');
        return;
      }
      onSaved(`Report ${action === 'delete' ? 'deleted' : `${action}d`} on @${item.currentHandle}.`);
    } catch {
      setErr('Network error updating report.');
    } finally {
      setBusy(false);
    }
  };

  const submitPatch = async (
    nextStatus?: 'verified' | 'rejected' | 'pending',
    reportAction?: 'approve_all' | 'reject_all'
  ) => {
    setBusy(true);
    setErr(null);

    const handleHistory = historyText
      .split(',')
      .map((s) => s.trim().replace(/^@+/, '').toLowerCase())
      .filter(Boolean);

    const cleanedWallets = wallets
      .map((w) => ({
        chain: w.chain as WalletChain,
        address: w.address.trim(),
        ...(w.label?.trim() ? { label: w.label.trim() } : {}),
        ...(typeof w.estimatedStolenUsd === 'number'
          ? { estimatedStolenUsd: w.estimatedStolenUsd }
          : {}),
      }))
      .filter((w) => w.address.length > 0);

    const cleanedTokens = tokens
      .map((t) => ({
        ...t,
        name: t.name.trim(),
        ticker: t.ticker.trim(),
        ca: t.ca.trim(),
      }))
      .filter((t) => t.ca.length > 0 && t.name.length > 0);

    try {
      const res = await fetch(`/api/admin/scammers/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          xUserId: xUserId.trim() || null,
          currentHandle,
          handleHistory,
          location: location.trim() || null,
          usernameChangesCount:
            usernameChangesCount.trim() === '' ? null : Number(usernameChangesCount),
          tags,
          trustState,
          severity,
          totalEstimatedStolenUsd: Number(totalStolen) || 0,
          linkedWallets: cleanedWallets,
          ruggedTokens: cleanedTokens,
          ...(nextStatus ? { status: nextStatus } : {}),
          ...(reportAction ? { reportAction } : {}),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; merged?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setErr(data.error ?? 'Update failed.');
        return;
      }
      onSaved(
        data.merged
          ? `Merged @${currentHandle} into existing X User ID ${xUserId.trim()}.`
          : `Saved @${currentHandle} (${trustState}).`
      );
    } catch {
      setErr('Network error while saving dossier.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Permanently delete dossier @${item.currentHandle} and its reports?`)) {
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(`/api/admin/scammers/${item.id}`, { method: 'DELETE' });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setErr(data.error ?? 'Delete failed.');
        return;
      }
      onSaved(`Deleted @${item.currentHandle}.`);
    } catch {
      setErr('Network error deleting dossier.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="glass-card rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-base font-semibold text-zinc-100">
            @{item.currentHandle}
          </span>
          <TrustBadge state={trustState} />
          <span className="px-2 py-0.5 rounded-full border border-white/10 bg-zinc-950/90 text-[11px] font-mono uppercase text-zinc-400">
            {item.status}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {item.status === 'verified' && (
            <Link
              href={`/scammer/${item.id}`}
              target="_blank"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/10 bg-zinc-950/90 text-[11px] font-mono text-zinc-100 hover:border-white/25"
            >
              <span>View Public</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          )}
          <span className="text-xs font-mono text-zinc-400">UUID: {item.id.slice(0, 8)}...</span>
        </div>
      </div>

      {err && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-950/35 px-3 py-2 text-xs font-mono text-rose-300">
          {err}
        </div>
      )}

      {/* 3-State Switcher + Identity */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="space-y-1">
          <label className="block text-[11px] font-mono uppercase text-zinc-400">
            Trust State
          </label>
          <div className="flex gap-1">
            {TRUST_STATES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setTrustState(st)}
                className={`flex-1 py-1.5 rounded-lg border text-[11px] font-mono uppercase transition-all ${
                  trustState === st
                    ? st === 'black'
                      ? 'bg-zinc-100 text-[#09090B] border-zinc-100'
                      : st === 'yellow'
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-zinc-950/90 border-white/10 text-zinc-400'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-mono uppercase text-zinc-400">
            Permanent X User ID
          </label>
          <input
            type="text"
            value={xUserId}
            onChange={(e) => setXUserId(e.target.value)}
            placeholder="Numeric ID (auto-merges)"
            className="w-full rounded-lg border border-white/10 bg-zinc-950/90 px-2.5 py-1.5 text-xs font-mono text-zinc-100"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-mono uppercase text-zinc-400">
            Current Handle
          </label>
          <input
            type="text"
            value={currentHandle}
            onChange={(e) => setCurrentHandle(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-zinc-950/90 px-2.5 py-1.5 text-xs font-mono text-zinc-100"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="block text-[11px] font-mono uppercase text-zinc-400">
              Severity
            </label>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as Severity)}
              className="w-full rounded-lg border border-white/10 bg-zinc-950/90 px-2 py-1.5 text-xs font-mono"
            >
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-mono uppercase text-zinc-400">
              Stolen ($)
            </label>
            <input
              type="number"
              min={0}
              value={totalStolen}
              onChange={(e) => setTotalStolen(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-zinc-950/90 px-2 py-1.5 text-xs font-mono"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 space-y-1">
          <label className="block text-[11px] font-mono uppercase text-zinc-400">
            Handle History (comma-separated)
          </label>
          <input
            type="text"
            value={historyText}
            onChange={(e) => setHistoryText(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-zinc-950/90 px-2.5 py-1.5 text-xs font-mono"
          />
        </div>
        <div className="md:col-span-4 space-y-1">
          <label className="block text-[11px] font-mono uppercase text-zinc-400">
            Account Location (X / App Store)
          </label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Pakistan (X metadata & App Store)"
            className="w-full rounded-lg border border-white/10 bg-zinc-950/90 px-2.5 py-1.5 text-xs font-mono text-zinc-100"
          />
        </div>
        <div className="md:col-span-2 space-y-1">
          <label className="block text-[11px] font-mono uppercase text-zinc-400">
            Handle Changes
          </label>
          <input
            type="number"
            min={0}
            value={usernameChangesCount}
            onChange={(e) => setUsernameChangesCount(e.target.value)}
            placeholder="e.g. 31"
            className="w-full rounded-lg border border-white/10 bg-zinc-950/90 px-2.5 py-1.5 text-xs font-mono text-zinc-100"
          />
        </div>
      </div>

      {/* Tags */}
      <div className="flex flex-wrap gap-1.5">
        {SCAM_TAGS.map((tag) => {
          const active = tags.includes(tag);
          return (
            <button
              key={tag}
              type="button"
              onClick={() => toggleTag(tag)}
              className={`px-2.5 py-1 rounded-full border text-xs font-mono transition-colors ${
                active
                  ? 'border-zinc-100 bg-zinc-100 text-[#09090B] font-medium'
                  : 'border-white/10 bg-zinc-950/90 text-zinc-400'
              }`}
            >
              {tag}
            </button>
          );
        })}
      </div>

      {/* Wallets Editor */}
      <div className="space-y-2 border-t border-white/10 pt-3">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-mono uppercase text-zinc-400">
            Linked Wallets ({wallets.length})
          </label>
          <button
            type="button"
            onClick={() =>
              setWallets((prev) => [...prev, { chain: 'SOL', address: '', label: 'Dev Deployer' }])
            }
            className="inline-flex items-center gap-1 text-xs font-mono text-zinc-100"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add wallet</span>
          </button>
        </div>

        {wallets.map((w, idx) => (
          <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
            <select
              value={w.chain}
              onChange={(e) =>
                setWallets((prev) =>
                  prev.map((row, i) =>
                    i === idx ? { ...row, chain: e.target.value as WalletChain } : row
                  )
                )
              }
              className="sm:col-span-2 rounded-lg border border-white/10 bg-zinc-950/90 px-2 py-1.5 text-xs font-mono"
            >
              {WALLET_CHAINS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={w.address}
              onChange={(e) =>
                setWallets((prev) =>
                  prev.map((row, i) => (i === idx ? { ...row, address: e.target.value } : row))
                )
              }
              placeholder="Address"
              className="sm:col-span-5 rounded-lg border border-white/10 bg-zinc-950/90 px-2.5 py-1.5 text-xs font-mono"
            />
            <select
              value={w.label ?? 'Dev Deployer'}
              onChange={(e) =>
                setWallets((prev) =>
                  prev.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row))
                )
              }
              className="sm:col-span-3 rounded-lg border border-white/10 bg-zinc-950/90 px-2 py-1.5 text-xs font-mono"
            >
              {WALLET_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={0}
              value={w.estimatedStolenUsd ?? ''}
              onChange={(e) =>
                setWallets((prev) =>
                  prev.map((row, i) =>
                    i === idx
                      ? {
                          ...row,
                          estimatedStolenUsd: e.target.value ? Number(e.target.value) : undefined,
                        }
                      : row
                  )
                )
              }
              placeholder="$"
              className="sm:col-span-1 rounded-lg border border-white/10 bg-zinc-950/90 px-2 py-1.5 text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => setWallets((prev) => prev.filter((_, i) => i !== idx))}
              className="sm:col-span-1 inline-flex justify-center text-zinc-400 hover:text-rose-400"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Rugged Tokens Editor */}
      <div className="space-y-2 border-t border-white/10 pt-3">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-mono uppercase text-zinc-400">
            Rugged Token CAs ({tokens.length})
          </label>
          <button
            type="button"
            onClick={() =>
              setTokens((prev) => [
                ...prev,
                { name: '', ticker: '$', ca: '', chain: 'SOL', rugType: 'Pump.fun Bundler' },
              ])
            }
            className="inline-flex items-center gap-1 text-xs font-mono text-zinc-100"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add token CA</span>
          </button>
        </div>

        {tokens.map((t, idx) => (
          <div key={idx} className="rounded-xl border border-white/10 bg-white/[0.04] p-3 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                value={t.name}
                onChange={(e) =>
                  setTokens((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                  )
                }
                placeholder="Name"
                className="sm:col-span-3 rounded-lg border border-white/10 px-2 py-1 text-xs"
              />
              <input
                type="text"
                value={t.ticker}
                onChange={(e) =>
                  setTokens((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, ticker: e.target.value } : row))
                  )
                }
                placeholder="$TICKER"
                className="sm:col-span-2 rounded-lg border border-white/10 px-2 py-1 text-xs font-mono"
              />
              <select
                value={t.chain}
                onChange={(e) =>
                  setTokens((prev) =>
                    prev.map((row, i) =>
                      i === idx ? { ...row, chain: e.target.value as TokenChain } : row
                    )
                  )
                }
                className="sm:col-span-2 rounded-lg border border-white/10 px-2 py-1 text-xs font-mono"
              >
                {TOKEN_CHAINS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={t.rugType}
                onChange={(e) =>
                  setTokens((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, rugType: e.target.value } : row))
                  )
                }
                className="sm:col-span-4 rounded-lg border border-white/10 px-2 py-1 text-xs font-mono"
              >
                {RUG_TYPES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setTokens((prev) => prev.filter((_, i) => i !== idx))}
                className="sm:col-span-1 inline-flex justify-center items-center text-zinc-400 hover:text-rose-400"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                value={t.ca}
                onChange={(e) =>
                  setTokens((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, ca: e.target.value } : row))
                  )
                }
                placeholder="CA"
                className="sm:col-span-5 rounded-lg border border-white/10 px-2 py-1 text-xs font-mono"
              />
              <input
                type="number"
                min={0}
                value={t.estimatedStolenUsd ?? ''}
                onChange={(e) =>
                  setTokens((prev) =>
                    prev.map((row, i) =>
                      i === idx
                        ? {
                            ...row,
                            estimatedStolenUsd: e.target.value ? Number(e.target.value) : undefined,
                          }
                        : row
                    )
                  )
                }
                placeholder="Stolen $"
                className="sm:col-span-2 rounded-lg border border-white/10 px-2 py-1 text-xs font-mono"
              />
              <input
                type="text"
                value={t.ruggedAt ?? ''}
                onChange={(e) =>
                  setTokens((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, ruggedAt: e.target.value } : row))
                  )
                }
                placeholder="Date"
                className="sm:col-span-2 rounded-lg border border-white/10 px-2 py-1 text-xs font-mono"
              />
              <input
                type="text"
                value={t.txHash ?? ''}
                onChange={(e) =>
                  setTokens((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, txHash: e.target.value } : row))
                  )
                }
                placeholder="TX Hash"
                className="sm:col-span-3 rounded-lg border border-white/10 px-2 py-1 text-xs font-mono"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Attached Reports with Per-Report Controls */}
      <div className="space-y-2 border-t border-white/10 pt-3">
        <p className="text-[11px] font-mono uppercase text-zinc-400">
          Submitted Reports ({item.reports.length})
        </p>
        {item.reports.map((rep) => (
          <div
            key={rep.id}
            className="rounded-xl border border-white/10 bg-white/[0.05] p-3.5 space-y-2.5 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-zinc-100">
                  [{rep.scamType}] @{rep.submittedHandle}
                </span>
                <span className="text-[11px] text-zinc-400">{formatUtc(rep.createdAt)}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] uppercase border ${
                    rep.status === 'approved'
                      ? 'border-emerald-500/35 bg-emerald-950/35 text-emerald-300'
                      : rep.status === 'rejected'
                        ? 'border-rose-500/30 bg-rose-950/35 text-rose-300'
                        : 'border-amber-500/35 bg-amber-950/35 text-amber-200'
                  }`}
                >
                  {rep.status}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {((rep.submittedWallets?.length ?? 0) > 0 ||
                  (rep.submittedTokens?.length ?? 0) > 0) && (
                  <button
                    type="button"
                    onClick={() => importReporterEvidence(rep)}
                    className="px-2 py-0.5 rounded-md bg-white/12 text-zinc-100 border border-white/15 text-[11px]"
                  >
                    Import Wallets/CAs
                  </button>
                )}
                {rep.status !== 'approved' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => reviewSingleReport(rep, 'approve')}
                    className="px-2 py-0.5 rounded-md border border-emerald-500/35 bg-emerald-950/35 text-emerald-300 text-[11px] hover:bg-emerald-950/60 disabled:opacity-50"
                  >
                    Approve
                  </button>
                )}
                {rep.status !== 'rejected' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => reviewSingleReport(rep, 'reject')}
                    className="px-2 py-0.5 rounded-md border border-rose-500/30 bg-rose-950/35 text-rose-300 text-[11px] hover:bg-rose-950/60 disabled:opacity-50"
                  >
                    Reject
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => reviewSingleReport(rep, 'delete')}
                  className="p-1 text-zinc-400 hover:text-rose-400"
                  aria-label="Delete report"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <ReportEvidenceDetails report={rep} />
          </div>
        ))}
      </div>

      {/* Dossier Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => submitPatch('verified', 'approve_all')}
            className="px-3.5 py-1.5 rounded-xl bg-zinc-100 text-[#09090B] text-xs font-medium hover:bg-white disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Verify &amp; Publish ({trustState})</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => submitPatch('rejected', 'reject_all')}
            className="px-3 py-1.5 rounded-xl border border-rose-500/35 bg-rose-950/35 text-rose-300 text-xs font-mono hover:bg-rose-950/60 disabled:opacity-50"
          >
            Reject Dossier
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => submitPatch()}
            className="px-3 py-1.5 rounded-xl border border-white/10 bg-zinc-950/90 text-xs font-mono text-zinc-100 hover:border-white/25 disabled:opacity-50"
          >
            Save Draft
          </button>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleDelete}
          className="px-2.5 py-1.5 rounded-xl text-xs font-mono text-zinc-400 hover:text-rose-400 inline-flex items-center gap-1"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete Dossier</span>
        </button>
      </div>
    </div>
  );
}

export function AdminConsole({ initialActor }: AdminConsoleProps) {
  const [actor, setActor] = useState<string | null>(initialActor);
  const [loginSecret, setLoginSecret] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [section, setSection] = useState<MainSection>('reports');
  const [reportFilter, setReportFilter] = useState<ReportFilter>('pending');
  const [dossierFilter, setDossierFilter] = useState<DossierFilter>('pending');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);

  const [inboxReports, setInboxReports] = useState<InboxReport[]>([]);
  const [reportCounts, setReportCounts] = useState({
    pending: 0,
    approved: 0,
    rejected: 0,
    all: 0,
    verifiedDossiers: 0,
  });

  const [dossierItems, setDossierItems] = useState<AdminScammer[]>([]);
  const [dossierCounts, setDossierCounts] = useState({
    pending: 0,
    verified: 0,
    rejected: 0,
    pendingReports: 0,
  });

  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      if (section === 'reports') {
        const res = await fetch(`/api/admin/reports?status=${reportFilter}`);
        if (res.status === 401) {
          setActor(null);
          return;
        }
        const data = (await res.json()) as {
          items: InboxReport[];
          counts: typeof reportCounts;
        };
        setInboxReports(data.items ?? []);
        if (data.counts) setReportCounts(data.counts);
      } else if (section === 'dossiers') {
        const res = await fetch(`/api/admin/queue?status=${dossierFilter}`);
        if (res.status === 401) {
          setActor(null);
          return;
        }
        const data = (await res.json()) as {
          items: AdminScammer[];
          counts: typeof dossierCounts;
        };
        setDossierItems(data.items ?? []);
        if (data.counts) {
          setDossierCounts(data.counts);
          setReportCounts((prev) => ({
            ...prev,
            pending: data.counts.pendingReports ?? prev.pending,
            verifiedDossiers: data.counts.verified,
          }));
        }
      } else {
        const res = await fetch('/api/admin/audit?limit=120');
        if (res.status === 401) {
          setActor(null);
          return;
        }
        const data = (await res.json()) as { logs: AuditLogEntry[] };
        setAuditEntries(data.logs ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [section, reportFilter, dossierFilter]);

  useEffect(() => {
    if (actor) {
      void fetchData();
    }
  }, [actor, fetchData]);

  const filteredReports = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return inboxReports;
    return inboxReports.filter((r) => {
      const hay = [
        r.submittedHandle,
        r.dossier.currentHandle,
        r.scamType,
        r.description,
        r.txidOrCa ?? '',
        ...r.submittedWallets.map((w) => w.address),
        ...r.submittedTokens.map((t) => `${t.name} ${t.ticker} ${t.ca}`),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [inboxReports, searchTerm]);

  const filteredDossiers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return dossierItems;
    return dossierItems.filter((d) => {
      const hay = [
        d.currentHandle,
        d.xUserId ?? '',
        d.location ?? '',
        ...d.handleHistory,
        ...d.tags,
        ...d.linkedWallets.map((w) => w.address),
        ...d.ruggedTokens.map((t) => `${t.name} ${t.ticker} ${t.ca}`),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [dossierItems, searchTerm]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError(null);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          secret: loginSecret,
          actor: 'admin',
        }),
      });
      const data = (await res.json()) as { ok?: boolean; actor?: string; error?: string };
      if (!res.ok || !data.ok) {
        setLoginError(data.error ?? 'Authentication failed.');
        return;
      }
      setActor(data.actor ?? 'admin');
      setLoginSecret('');
    } catch {
      setLoginError('Network error.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    setActor(null);
  };

  if (!actor) {
    return (
      <div className="max-w-sm mx-auto mt-16">
        <form onSubmit={handleLogin} className="glass-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-zinc-400">
            <KeyRound className="w-4 h-4" />
            <span>Restricted Access</span>
          </div>

          {loginError && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-950/35 px-3 py-2 text-xs font-mono text-rose-300">
              {loginError}
            </div>
          )}

          <input
            type="password"
            required
            autoFocus
            autoComplete="current-password"
            aria-label="Access key"
            value={loginSecret}
            onChange={(e) => setLoginSecret(e.target.value)}
            placeholder="••••••••••••"
            className="w-full rounded-xl border border-white/10 bg-zinc-950/90 px-3.5 py-2.5 text-xs font-mono text-zinc-100"
          />

          <button
            type="submit"
            disabled={loggingIn}
            className="w-full py-2.5 rounded-xl bg-zinc-100 text-[#09090B] text-xs font-medium hover:bg-white disabled:opacity-50"
          >
            {loggingIn ? 'Checking...' : 'Continue'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="w-4 h-4 text-zinc-100" />
          <h1 className="text-base font-mono font-semibold text-zinc-100">
            Review Console
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/10 bg-zinc-950/90 text-xs font-mono text-zinc-100 hover:border-white/25 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/10 bg-zinc-950/90 text-xs font-mono text-zinc-100 hover:border-white/25"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => {
            setSection('reports');
            setReportFilter('pending');
          }}
          className="glass-card rounded-2xl p-3.5 text-left hover:border-white/25 transition-colors"
        >
          <p className="text-[11px] font-mono uppercase text-zinc-400">Pending Reports</p>
          <p className="text-2xl font-mono font-semibold text-amber-400 mt-1">
            {reportCounts.pending}
          </p>
        </button>
        <button
          type="button"
          onClick={() => {
            setSection('reports');
            setReportFilter('approved');
          }}
          className="glass-card rounded-2xl p-3.5 text-left hover:border-white/25 transition-colors"
        >
          <p className="text-[11px] font-mono uppercase text-zinc-400">Approved Reports</p>
          <p className="text-2xl font-mono font-semibold text-emerald-300 mt-1">
            {reportCounts.approved}
          </p>
        </button>
        <button
          type="button"
          onClick={() => {
            setSection('dossiers');
            setDossierFilter('verified');
          }}
          className="glass-card rounded-2xl p-3.5 text-left hover:border-white/25 transition-colors"
        >
          <p className="text-[11px] font-mono uppercase text-zinc-400">Verified Dossiers</p>
          <p className="text-2xl font-mono font-semibold text-zinc-100 mt-1">
            {reportCounts.verifiedDossiers}
          </p>
        </button>
        <button
          type="button"
          onClick={() => {
            setSection('reports');
            setReportFilter('rejected');
          }}
          className="glass-card rounded-2xl p-3.5 text-left hover:border-white/25 transition-colors"
        >
          <p className="text-[11px] font-mono uppercase text-zinc-400">Rejected Reports</p>
          <p className="text-2xl font-mono font-semibold text-zinc-400 mt-1">
            {reportCounts.rejected}
          </p>
        </button>
      </div>

      {/* Main Section Switcher + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSection('reports')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-mono transition-colors ${
              section === 'reports'
                ? 'bg-zinc-100 text-[#09090B] font-medium'
                : 'glass-card text-zinc-400 hover:text-white'
            }`}
          >
            <Inbox className="w-3.5 h-3.5" />
            <span>Report Inbox ({reportCounts.pending})</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('dossiers')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-mono transition-colors ${
              section === 'dossiers'
                ? 'bg-zinc-100 text-[#09090B] font-medium'
                : 'glass-card text-zinc-400 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Dossier Queue</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('audit')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-mono transition-colors ${
              section === 'audit'
                ? 'bg-zinc-100 text-[#09090B] font-medium'
                : 'glass-card text-zinc-400 hover:text-white'
            }`}
          >
            <ScrollText className="w-3.5 h-3.5" />
            <span>Audit Logs</span>
          </button>
        </div>

        {section !== 'audit' && (
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter @handle, wallet, CA..."
              className="w-full rounded-full border border-white/10 bg-white/[0.05] pl-8 pr-7 py-1.5 text-xs font-mono text-zinc-100 focus:outline-none focus:border-white/30"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Sub-filter Pills */}
      {section === 'reports' && (
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['pending', `Pending (${reportCounts.pending})`],
              ['approved', `Approved (${reportCounts.approved})`],
              ['rejected', `Rejected (${reportCounts.rejected})`],
              ['all', `All (${reportCounts.all})`],
            ] as Array<[ReportFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setReportFilter(key)}
              className={`px-3 py-1 rounded-lg border text-xs font-mono transition-colors ${
                reportFilter === key
                  ? 'border-zinc-100 bg-zinc-100 text-[#09090B] font-medium'
                  : 'border-white/10 bg-zinc-950/90 text-zinc-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {section === 'dossiers' && (
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['pending', `Pending (${dossierCounts.pending})`],
              ['verified', `Verified (${dossierCounts.verified})`],
              ['rejected', `Rejected (${dossierCounts.rejected})`],
            ] as Array<[DossierFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setDossierFilter(key)}
              className={`px-3 py-1 rounded-lg border text-xs font-mono transition-colors ${
                dossierFilter === key
                  ? 'border-zinc-100 bg-zinc-100 text-[#09090B] font-medium'
                  : 'border-white/10 bg-zinc-950/90 text-zinc-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {toast && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-3.5 py-2 text-xs font-mono text-emerald-300 flex items-center justify-between">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Body */}
      {loading ? (
        <div className="py-12 flex items-center justify-center text-zinc-400 text-xs font-mono gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading...</span>
        </div>
      ) : section === 'reports' ? (
        filteredReports.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center text-xs font-mono text-zinc-400">
            No {reportFilter === 'all' ? '' : `${reportFilter} `}reports found.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredReports.map((rep) => (
              <ReportInboxCard
                key={`${rep.id}-${rep.status}-${rep.dossier.status}`}
                report={rep}
                onReviewed={(msg) => {
                  setToast(msg);
                  void fetchData();
                }}
                onOpenDossierEditor={(handle, status) => {
                  setSection('dossiers');
                  setDossierFilter(status);
                  setSearchTerm(handle);
                }}
              />
            ))}
          </div>
        )
      ) : section === 'dossiers' ? (
        filteredDossiers.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center text-xs font-mono text-zinc-400">
            No dossiers in {dossierFilter} queue.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredDossiers.map((item) => (
              <QueueItemEditor
                key={`${item.id}-${item.updatedAt}`}
                item={item}
                onSaved={(msg) => {
                  setToast(msg);
                  void fetchData();
                }}
              />
            ))}
          </div>
        )
      ) : (
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 flex items-center gap-2 text-xs font-mono uppercase text-zinc-400">
            <ScrollText className="w-3.5 h-3.5" />
            <span>Audit Trail ({auditEntries.length})</span>
          </div>
          <div className="divide-y divide-white/[0.08]">
            {auditEntries.map((log) => (
              <div key={log.id} className="p-3.5 text-xs font-mono space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-white/12 text-zinc-100 border border-white/15">{log.action}</span>
                    <span className="text-zinc-400">by {log.actor}</span>
                  </div>
                  <span className="text-zinc-400">
                    {new Date(log.createdAt).toISOString().replace('T', ' ').slice(0, 19)} UTC
                  </span>
                </div>
                {log.targetId && (
                  <div className="text-zinc-400 text-[11px]">targetId: {log.targetId}</div>
                )}
                <pre className="text-[11px] text-zinc-400 overflow-x-auto">
                  {JSON.stringify(log.details)}
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
