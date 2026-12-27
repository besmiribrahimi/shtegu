'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  ScrollText,
  ShieldAlert,
  Trash2,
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
import { ProofLightbox } from './ProofLightbox';
import { TrustBadge } from './TrustBadge';

interface AdminReport {
  id: string;
  submittedHandle: string;
  scamType: string;
  description: string;
  archiveUrl: string | null;
  txidOrCa: string | null;
  proofImages: string[];
  submittedWallets: LinkedWallet[];
  submittedTokens: RuggedToken[];
  status: string;
  createdAt: string;
}

interface AdminScammer {
  id: string;
  xUserId: string | null;
  currentHandle: string;
  handleHistory: string[];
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

type AdminTab = 'pending' | 'verified' | 'rejected' | 'audit';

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
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-base font-semibold text-[#09090B]">
            @{item.currentHandle}
          </span>
          <TrustBadge state={trustState} />
          <span className="px-2 py-0.5 rounded-full border border-zinc-200 bg-white text-[11px] font-mono uppercase text-[#52525B]">
            {item.status}
          </span>
        </div>
        <span className="text-xs font-mono text-[#52525B]">UUID: {item.id}</span>
      </div>

      {err && (
        <div className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-mono text-red-700">
          {err}
        </div>
      )}

      {/* 3-State Switcher + Identity */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="space-y-1">
          <label className="block text-[11px] font-mono uppercase text-[#52525B]">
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
                      ? 'bg-[#09090B] text-white border-black'
                      : st === 'yellow'
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white border-zinc-200 text-[#52525B]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-mono uppercase text-[#52525B]">
            Permanent X User ID
          </label>
          <input
            type="text"
            value={xUserId}
            onChange={(e) => setXUserId(e.target.value)}
            placeholder="Numeric ID (auto-merges)"
            className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-mono text-[#09090B]"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-mono uppercase text-[#52525B]">
            Current Handle
          </label>
          <input
            type="text"
            value={currentHandle}
            onChange={(e) => setCurrentHandle(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-mono text-[#09090B]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="block text-[11px] font-mono uppercase text-[#52525B]">
              Severity
            </label>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as Severity)}
              className="w-full rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs font-mono"
            >
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-mono uppercase text-[#52525B]">
              Stolen ($)
            </label>
            <input
              type="number"
              min={0}
              value={totalStolen}
              onChange={(e) => setTotalStolen(e.target.value)}
              className="w-full rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs font-mono"
            />
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <label className="block text-[11px] font-mono uppercase text-[#52525B]">
          Handle History (comma-separated)
        </label>
        <input
          type="text"
          value={historyText}
          onChange={(e) => setHistoryText(e.target.value)}
          className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-mono"
        />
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
                  ? 'border-zinc-900 bg-zinc-900 text-white'
                  : 'border-zinc-200 bg-white text-[#52525B]'
              }`}
            >
              {tag}
            </button>
          );
        })}
      </div>

      {/* Wallets Editor */}
      <div className="space-y-2 border-t border-zinc-200 pt-3">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-mono uppercase text-[#52525B]">
            Linked Wallets ({wallets.length})
          </label>
          <button
            type="button"
            onClick={() =>
              setWallets((prev) => [...prev, { chain: 'SOL', address: '', label: 'Dev Deployer' }])
            }
            className="inline-flex items-center gap-1 text-xs font-mono text-[#09090B]"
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
              className="sm:col-span-2 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs font-mono"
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
              className="sm:col-span-5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-mono"
            />
            <select
              value={w.label ?? 'Dev Deployer'}
              onChange={(e) =>
                setWallets((prev) =>
                  prev.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row))
                )
              }
              className="sm:col-span-3 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs font-mono"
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
              className="sm:col-span-1 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => setWallets((prev) => prev.filter((_, i) => i !== idx))}
              className="sm:col-span-1 inline-flex justify-center text-zinc-400 hover:text-red-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Rugged Tokens Editor */}
      <div className="space-y-2 border-t border-zinc-200 pt-3">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-mono uppercase text-[#52525B]">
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
            className="inline-flex items-center gap-1 text-xs font-mono text-[#09090B]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add token CA</span>
          </button>
        </div>

        {tokens.map((t, idx) => (
          <div key={idx} className="rounded-xl border border-zinc-200 bg-white/80 p-3 space-y-2">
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
                className="sm:col-span-3 rounded-lg border border-zinc-200 px-2 py-1 text-xs"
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
                className="sm:col-span-2 rounded-lg border border-zinc-200 px-2 py-1 text-xs font-mono"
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
                className="sm:col-span-2 rounded-lg border border-zinc-200 px-2 py-1 text-xs font-mono"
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
                className="sm:col-span-4 rounded-lg border border-zinc-200 px-2 py-1 text-xs font-mono"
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
                className="sm:col-span-1 inline-flex justify-center items-center text-zinc-400 hover:text-red-600"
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
                className="sm:col-span-5 rounded-lg border border-zinc-200 px-2 py-1 text-xs font-mono"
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
                className="sm:col-span-2 rounded-lg border border-zinc-200 px-2 py-1 text-xs font-mono"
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
                className="sm:col-span-2 rounded-lg border border-zinc-200 px-2 py-1 text-xs font-mono"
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
                className="sm:col-span-3 rounded-lg border border-zinc-200 px-2 py-1 text-xs font-mono"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Reports & Proofs */}
      <div className="space-y-2 border-t border-zinc-200 pt-3">
        <p className="text-[11px] font-mono uppercase text-[#52525B]">
          Submitted Reports ({item.reports.length})
        </p>
        {item.reports.map((rep) => (
          <div
            key={rep.id}
            className="rounded-xl border border-zinc-200 bg-white/80 p-3 space-y-1.5 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
              <span className="text-[#09090B]">
                [{rep.scamType}] @{rep.submittedHandle}
              </span>
              <div className="flex items-center gap-2">
                {((rep.submittedWallets?.length ?? 0) > 0 || (rep.submittedTokens?.length ?? 0) > 0) && (
                  <button
                    type="button"
                    onClick={() => importReporterEvidence(rep)}
                    className="px-2 py-0.5 rounded bg-zinc-900 text-white text-[11px]"
                  >
                    Import Wallets/CAs
                  </button>
                )}
                <span className="text-[#52525B]">{rep.status}</span>
              </div>
            </div>
            <p className="text-zinc-700 whitespace-pre-wrap">{rep.description}</p>
            <ProofLightbox images={rep.proofImages} basePath="/api/admin/uploads" />
          </div>
        ))}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-200">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => submitPatch('verified', 'approve_all')}
            className="px-3.5 py-1.5 rounded-xl bg-[#09090B] text-white text-xs font-medium hover:bg-zinc-800 disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Verify &amp; Publish ({trustState})</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => submitPatch('rejected', 'reject_all')}
            className="px-3 py-1.5 rounded-xl border border-red-300 bg-red-50 text-red-700 text-xs font-mono hover:bg-red-100 disabled:opacity-50"
          >
            Reject
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => submitPatch()}
            className="px-3 py-1.5 rounded-xl border border-zinc-200 bg-white text-xs font-mono text-[#09090B] hover:border-zinc-400 disabled:opacity-50"
          >
            Save Draft
          </button>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleDelete}
          className="px-2.5 py-1.5 rounded-xl text-xs font-mono text-[#52525B] hover:text-red-600 inline-flex items-center gap-1"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete</span>
        </button>
      </div>
    </div>
  );
}

export function AdminConsole({ initialActor }: AdminConsoleProps) {
  const [actor, setActor] = useState<string | null>(initialActor);
  const [loginActor, setLoginActor] = useState('');
  const [loginSecret, setLoginSecret] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>('pending');
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<AdminScammer[]>([]);
  const [counts, setCounts] = useState({ pending: 0, verified: 0, rejected: 0 });
  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const fetchData = useCallback(async (targetTab: AdminTab) => {
    setLoading(true);
    try {
      if (targetTab === 'audit') {
        const res = await fetch('/api/admin/audit?limit=120');
        if (res.status === 401) {
          setActor(null);
          return;
        }
        const data = (await res.json()) as { logs: AuditLogEntry[] };
        setAuditEntries(data.logs ?? []);
      } else {
        const res = await fetch(`/api/admin/queue?status=${targetTab}`);
        if (res.status === 401) {
          setActor(null);
          return;
        }
        const data = (await res.json()) as {
          items: AdminScammer[];
          counts: { pending: number; verified: number; rejected: number };
        };
        setItems(data.items ?? []);
        if (data.counts) setCounts(data.counts);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (actor) {
      void fetchData(tab);
    }
  }, [actor, tab, fetchData]);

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
          actor: loginActor.trim() || 'mod-1',
        }),
      });
      const data = (await res.json()) as { ok?: boolean; actor?: string; error?: string };
      if (!res.ok || !data.ok) {
        setLoginError(data.error ?? 'Authentication failed.');
        return;
      }
      setActor(data.actor ?? 'mod-1');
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
      <div className="max-w-md mx-auto mt-16">
        <form onSubmit={handleLogin} className="glass-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#52525B]">
            <KeyRound className="w-4 h-4" />
            <span>Moderator Authentication</span>
          </div>

          {loginError && (
            <div className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-mono text-red-700">
              {loginError}
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-[11px] font-mono uppercase text-[#52525B]">
              Operator Tag (Audit Log)
            </label>
            <input
              type="text"
              value={loginActor}
              onChange={(e) => setLoginActor(e.target.value)}
              placeholder="e.g. mod-1 or analyst-ai"
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-mono text-[#09090B]"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-mono uppercase text-[#52525B]">
              Access Secret
            </label>
            <input
              type="password"
              required
              value={loginSecret}
              onChange={(e) => setLoginSecret(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-mono text-[#09090B]"
            />
          </div>

          <button
            type="submit"
            disabled={loggingIn}
            className="w-full py-2 rounded-xl bg-[#09090B] text-white text-xs font-medium hover:bg-zinc-800 disabled:opacity-50"
          >
            {loggingIn ? 'Verifying...' : 'Unlock Queue'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="w-4 h-4 text-[#09090B]" />
          <h1 className="text-base font-mono font-semibold text-[#09090B]">Moderation Queue</h1>
          <span className="px-2.5 py-0.5 rounded-full border border-zinc-200 bg-white text-[11px] font-mono text-[#52525B]">
            operator: {actor}
          </span>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-200 bg-white text-xs font-mono text-[#09090B] hover:border-zinc-400"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign out</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['pending', `Pending (${counts.pending})`],
            ['verified', `Verified (${counts.verified})`],
            ['rejected', `Rejected (${counts.rejected})`],
            ['audit', 'Audit Logs'],
          ] as Array<[AdminTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-mono transition-colors ${
              tab === key
                ? 'bg-[#09090B] text-white font-medium'
                : 'glass-card text-[#52525B] hover:text-[#09090B]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-mono text-emerald-800 flex items-center justify-between">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-12 flex items-center justify-center text-[#52525B] text-xs font-mono gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading...</span>
        </div>
      ) : tab === 'audit' ? (
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-200 flex items-center gap-2 text-xs font-mono uppercase text-[#52525B]">
            <ScrollText className="w-3.5 h-3.5" />
            <span>Audit Trail ({auditEntries.length})</span>
          </div>
          <div className="divide-y divide-zinc-200/70">
            {auditEntries.map((log) => (
              <div key={log.id} className="p-3.5 text-xs font-mono space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-zinc-900 text-white">{log.action}</span>
                    <span className="text-[#52525B]">by {log.actor}</span>
                  </div>
                  <span className="text-[#52525B]">
                    {new Date(log.createdAt).toISOString().replace('T', ' ').slice(0, 19)} UTC
                  </span>
                </div>
                {log.targetId && (
                  <div className="text-[#52525B] text-[11px]">targetId: {log.targetId}</div>
                )}
                <pre className="text-[11px] text-zinc-600 overflow-x-auto">
                  {JSON.stringify(log.details)}
                </pre>
              </div>
            ))}
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="glass-card rounded-2xl p-8 text-center text-xs font-mono text-[#52525B]">
          No records in {tab} queue.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <QueueItemEditor
              key={`${item.id}-${item.updatedAt}`}
              item={item}
              onSaved={(msg) => {
                setToast(msg);
                void fetchData(tab);
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
