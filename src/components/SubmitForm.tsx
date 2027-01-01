'use client';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import Script from 'next/script';
import { CheckCircle2, Coins, ImagePlus, Loader2, Plus, Trash2, Wallet, X } from 'lucide-react';
import {
  RUG_TYPES,
  SCAM_TAGS,
  TOKEN_CHAINS,
  WALLET_CHAINS,
  WALLET_ROLES,
  type LinkedWallet,
  type RuggedToken,
  type ScamTag,
  type TokenChain,
  type WalletChain,
} from '@/lib/constants';

interface SubmitFormProps {
  initialHandle?: string;
  turnstileEnabled: boolean;
  turnstileSiteKey: string;
}

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: { sitekey: string; theme?: 'dark' | 'light'; callback: (token: string) => void }
      ) => string;
      reset: (widgetId?: string) => void;
    };
  }
}

async function compressImageClient(file: File): Promise<File> {
  if (file.size <= 700 * 1024 || file.type === 'image/gif') {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const scale = bitmap.width > 1600 ? 1600 / bitmap.width : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/webp', 0.82)
    );
    if (!blob || blob.size >= file.size) return file;
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'proof';
    return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
  } catch {
    return file;
  }
}

export function SubmitForm({
  initialHandle = '',
  turnstileEnabled,
  turnstileSiteKey,
}: SubmitFormProps) {
  const [handle, setHandle] = useState(initialHandle);
  const [scamType, setScamType] = useState<ScamTag>('Rugger / Bundler');
  const [description, setDescription] = useState('');
  const [txidOrCa, setTxidOrCa] = useState('');
  const [archiveUrl, setArchiveUrl] = useState('');
  const [reportedBy, setReportedBy] = useState('');
  const [wallets, setWallets] = useState<LinkedWallet[]>([]);
  const [tokens, setTokens] = useState<RuggedToken[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const turnstileRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!turnstileEnabled || !turnstileSiteKey) return;
    const interval = setInterval(() => {
      if (window.turnstile && turnstileRef.current && !widgetIdRef.current) {
        widgetIdRef.current = window.turnstile.render(turnstileRef.current, {
          sitekey: turnstileSiteKey,
          theme: 'dark',
          callback: (token) => setTurnstileToken(token),
        });
        clearInterval(interval);
      }
    }, 250);
    return () => clearInterval(interval);
  }, [turnstileEnabled, turnstileSiteKey]);

  const addWalletRow = () => {
    setWallets((prev) => [
      ...prev,
      { chain: 'SOL', address: '', label: 'Dev Deployer', estimatedStolenUsd: undefined },
    ]);
  };

  const addTokenRow = () => {
    setTokens((prev) => [
      ...prev,
      {
        name: '',
        ticker: '$',
        ca: '',
        chain: 'SOL',
        rugType: 'Pump.fun Bundler',
        estimatedStolenUsd: undefined,
        ruggedAt: '',
        txHash: '',
      },
    ]);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(e.target.files ?? []);
    if (incoming.length === 0) return;

    const combined = [...files, ...incoming].slice(0, 4);
    for (const file of combined) {
      if (file.size > 5 * 1024 * 1024) {
        setError(`"${file.name}" exceeds the 5 MB per-image limit.`);
        return;
      }
    }
    setError(null);
    setFiles(combined);
    e.target.value = '';
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (description.trim().length < 20) {
      setError('Evidence description must be at least 20 characters.');
      return;
    }

    if (turnstileEnabled && !turnstileToken) {
      setError('Complete the verification check before submitting.');
      return;
    }

    const cleanedWallets = wallets.filter((w) => w.address.trim().length > 0);
    const cleanedTokens = tokens.filter((t) => t.ca.trim().length > 0 && t.name.trim().length > 0);

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('submittedHandle', handle);
      formData.append('scamType', scamType);
      formData.append('description', description);
      if (txidOrCa.trim()) formData.append('txidOrCa', txidOrCa.trim());
      if (archiveUrl.trim()) formData.append('archiveUrl', archiveUrl.trim());
      if (reportedBy.trim()) formData.append('reportedBy', reportedBy.trim());
      if (cleanedWallets.length > 0) {
        formData.append('submittedWallets', JSON.stringify(cleanedWallets));
      }
      if (cleanedTokens.length > 0) {
        formData.append('submittedTokens', JSON.stringify(cleanedTokens));
      }
      if (turnstileToken) formData.append('turnstileToken', turnstileToken);
      for (const file of files) {
        const optimized = await compressImageClient(file);
        formData.append('images', optimized);
      }

      const res = await fetch('/api/reports', {
        method: 'POST',
        body: formData,
      });

      const data = (await res.json()) as { ok?: boolean; reportId?: string; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? 'Failed to submit evidence report.');
        if (turnstileEnabled && window.turnstile && widgetIdRef.current) {
          window.turnstile.reset(widgetIdRef.current);
          setTurnstileToken('');
        }
        return;
      }

      setSubmittedRef(data.reportId ?? 'queued');
      setHandle('');
      setDescription('');
      setTxidOrCa('');
      setArchiveUrl('');
      setReportedBy('');
      setWallets([]);
      setTokens([]);
      setFiles([]);
    } catch {
      setError('Network error submitting report.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRef) {
    return (
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-emerald-300">
          <CheckCircle2 className="w-5 h-5" />
          <h2 className="text-base font-semibold">Report Queued for Review</h2>
        </div>
        <p className="text-sm text-zinc-400 leading-relaxed">
          All community submissions stay <span className="font-mono text-amber-300 font-medium">pending</span>{' '}
          until a moderator locks the permanent X User ID, trust state, and on-chain links.
        </p>
        <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs font-mono text-zinc-100">
          Reference ID: {submittedRef}
        </div>
        <button
          type="button"
          onClick={() => setSubmittedRef(null)}
          className="px-4 py-2 rounded-xl border border-white/10 bg-zinc-950/90 text-xs font-mono text-zinc-100 hover:border-white/25 transition-colors"
        >
          Submit another report
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="glass-card rounded-2xl p-6 space-y-5">
      {turnstileEnabled && (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
        />
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-950/35 px-4 py-3 text-xs font-mono text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400">
            Target X Handle or URL *
          </label>
          <input
            type="text"
            required
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="@handle or https://x.com/handle"
            className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2 text-sm font-mono text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-white/30"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400">
            Threat Classification *
          </label>
          <select
            value={scamType}
            onChange={(e) => setScamType(e.target.value as ScamTag)}
            className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2 text-sm font-mono text-zinc-100 focus:outline-none focus:border-white/30"
          >
            {SCAM_TAGS.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400">
            Incident Breakdown *
          </label>
          <span className="text-[11px] font-mono text-zinc-400">
            {description.trim().length}/20 min chars
          </span>
        </div>
        <textarea
          required
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Document what happened, bundler wallets, rugged token CAs, or drain links..."
          className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-white/30"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400">
            Primary TXID / CA (Optional)
          </label>
          <input
            type="text"
            value={txidOrCa}
            onChange={(e) => setTxidOrCa(e.target.value)}
            placeholder="TX hash or token contract address"
            className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2 text-xs font-mono text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-white/30"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400">
            Archive / Explorer URL (Optional)
          </label>
          <input
            type="url"
            value={archiveUrl}
            onChange={(e) => setArchiveUrl(e.target.value)}
            placeholder="https://pump.fun/coin/... or archive.ph"
            className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2 text-xs font-mono text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-white/30"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400">
          Credit Your X Handle (Optional)
        </label>
        <input
          type="text"
          value={reportedBy}
          onChange={(e) => setReportedBy(e.target.value)}
          placeholder="@CryptoScamLens or https://x.com/handle (leave blank for anonymous)"
          className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2 text-xs font-mono text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-white/30"
        />
      </div>

      {/* Attach Wallets */}
      <div className="rounded-xl border border-white/[0.09] bg-white/[0.03] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase text-zinc-400">
            <Wallet className="w-3.5 h-3.5" />
            <span>Wallets (SOL, BTC, BSC, ETH, BASE, ROBINHOOD)</span>
          </span>
          <button
            type="button"
            onClick={addWalletRow}
            className="inline-flex items-center gap-1 text-xs font-mono text-zinc-100 hover:underline"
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
              placeholder="Wallet address"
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
              placeholder="$ USD"
              className="sm:col-span-1 rounded-lg border border-white/10 bg-zinc-950/90 px-2 py-1.5 text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => setWallets((prev) => prev.filter((_, i) => i !== idx))}
              className="sm:col-span-1 inline-flex justify-center p-1.5 text-zinc-400 hover:text-rose-400"
              aria-label="Remove wallet"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Attach Rugged Token CAs */}
      <div className="rounded-xl border border-white/[0.09] bg-white/[0.03] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase text-zinc-400">
            <Coins className="w-3.5 h-3.5" />
            <span>Rugged Token CAs</span>
          </span>
          <button
            type="button"
            onClick={addTokenRow}
            className="inline-flex items-center gap-1 text-xs font-mono text-zinc-100 hover:underline"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add token CA</span>
          </button>
        </div>

        {tokens.map((t, idx) => (
          <div key={idx} className="rounded-xl border border-white/10 bg-zinc-950/90 p-3 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                value={t.name}
                onChange={(e) =>
                  setTokens((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                  )
                }
                placeholder="Token Name"
                className="sm:col-span-4 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs"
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
                className="sm:col-span-2 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-mono"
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
                className="sm:col-span-2 rounded-lg border border-white/10 px-2 py-1.5 text-xs font-mono"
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
                className="sm:col-span-3 rounded-lg border border-white/10 px-2 py-1.5 text-xs font-mono"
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
                aria-label="Remove token"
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
                placeholder="Contract Address (CA)"
                className="sm:col-span-6 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-mono"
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
                placeholder="Est. Stolen USD"
                className="sm:col-span-3 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-mono"
              />
              <input
                type="text"
                value={t.ruggedAt ?? ''}
                onChange={(e) =>
                  setTokens((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, ruggedAt: e.target.value } : row))
                  )
                }
                placeholder="Date (YYYY-MM-DD)"
                className="sm:col-span-3 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Proof Screenshots */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400">
            Proof Screenshots (Max 4 · 5MB each)
          </label>
          <span className="text-[11px] font-mono text-zinc-400">EXIF stripped automatically</span>
        </div>

        {files.length < 4 && (
          <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-white/[0.03] px-4 py-4 text-xs font-mono text-zinc-400 hover:border-white/30 hover:text-white cursor-pointer transition-colors">
            <ImagePlus className="w-4 h-4" />
            <span>Attach PNG, JPG, WebP, or GIF ({files.length}/4)</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        )}

        {files.length > 0 && (
          <div className="space-y-1.5">
            {files.map((file, idx) => (
              <div
                key={`${file.name}-${idx}`}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-950/90 px-3 py-2 text-xs font-mono text-zinc-100"
              >
                <span className="truncate">{file.name}</span>
                <button
                  type="button"
                  onClick={() => removeFile(idx)}
                  className="text-zinc-400 hover:text-rose-400 ml-2 shrink-0"
                  aria-label="Remove screenshot"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {turnstileEnabled && <div ref={turnstileRef} />}

      <button
        type="submit"
        disabled={submitting}
        className="w-full py-2.5 rounded-xl bg-zinc-100 text-[#09090B] text-sm font-medium hover:bg-white disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Processing &amp; Stripping Metadata...</span>
          </>
        ) : (
          <span>Submit Evidence for Verification</span>
        )}
      </button>
    </form>
  );
}
