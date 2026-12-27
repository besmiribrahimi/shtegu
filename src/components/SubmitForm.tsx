'use client';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import Script from 'next/script';
import { CheckCircle2, ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { SCAM_TAGS, type ScamTag } from '@/lib/constants';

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
  // Keep small images untouched; downscale large screenshots to stay under Vercel's 4.5 MB request cap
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

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('submittedHandle', handle);
      formData.append('scamType', scamType);
      formData.append('description', description);
      if (txidOrCa.trim()) formData.append('txidOrCa', txidOrCa.trim());
      if (archiveUrl.trim()) formData.append('archiveUrl', archiveUrl.trim());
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
      setFiles([]);
    } catch {
      setError('Network error submitting report.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRef) {
    return (
      <div className="rounded-lg border border-[#F59E0B]/40 bg-[#111113] p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#10B981]">
          <CheckCircle2 className="w-5 h-5" />
          <h2 className="text-base font-medium">Report Queued for Review</h2>
        </div>
        <p className="text-sm text-zinc-400 leading-relaxed">
          All community submissions default to <span className="font-mono text-[#F59E0B]">pending</span>{' '}
          until a moderator locks the permanent X User ID and verifies the on-chain evidence.
        </p>
        <div className="rounded border border-[#27272A] bg-[#09090B] px-3 py-2 text-xs font-mono text-zinc-300">
          Reference ID: {submittedRef}
        </div>
        <button
          type="button"
          onClick={() => setSubmittedRef(null)}
          className="px-3.5 py-2 rounded border border-[#27272A] bg-[#09090B] text-xs font-mono text-zinc-200 hover:border-zinc-500 transition-colors"
        >
          Submit another report
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-lg border border-[#27272A] bg-[#111113] p-6 space-y-5">
      {turnstileEnabled && (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
        />
      )}

      {error && (
        <div className="rounded border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs font-mono text-[#EF4444]">
          {error}
        </div>
      )}

      <div className="space-y-1.5">
        <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400">
          Target X Handle or Profile URL *
        </label>
        <input
          type="text"
          required
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          placeholder="@handle or https://x.com/handle"
          className="w-full rounded-md border border-[#27272A] bg-[#09090B] px-3 py-2 text-sm font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400">
          Threat Classification *
        </label>
        <select
          value={scamType}
          onChange={(e) => setScamType(e.target.value as ScamTag)}
          className="w-full rounded-md border border-[#27272A] bg-[#09090B] px-3 py-2 text-sm font-mono text-zinc-100 focus:outline-none focus:border-zinc-500"
        >
          {SCAM_TAGS.map((tag) => (
            <option key={tag} value={tag}>
              {tag}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400">
            Incident Breakdown *
          </label>
          <span className="text-[11px] font-mono text-zinc-500">
            {description.trim().length}/20 min chars
          </span>
        </div>
        <textarea
          required
          rows={5}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Document what happened, wallet interactions, bundle pattern, or impersonation vector..."
          className="w-full rounded-md border border-[#27272A] bg-[#09090B] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400">
            Wallet / CA / TXID (Optional)
          </label>
          <input
            type="text"
            value={txidOrCa}
            onChange={(e) => setTxidOrCa(e.target.value)}
            placeholder="BTC / SOL / EVM address or TXID"
            className="w-full rounded-md border border-[#27272A] bg-[#09090B] px-3 py-2 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400">
            Archive Link (Optional)
          </label>
          <input
            type="url"
            value={archiveUrl}
            onChange={(e) => setArchiveUrl(e.target.value)}
            placeholder="https://archive.ph/..."
            className="w-full rounded-md border border-[#27272A] bg-[#09090B] px-3 py-2 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
          />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="block text-xs font-mono uppercase tracking-wider text-zinc-400">
            Proof Screenshots (Max 4 · 5MB each)
          </label>
          <span className="text-[11px] font-mono text-zinc-500">EXIF stripped automatically</span>
        </div>

        {files.length < 4 && (
          <label className="flex items-center justify-center gap-2 rounded-md border border-dashed border-[#27272A] bg-[#09090B] px-4 py-4 text-xs font-mono text-zinc-400 hover:border-zinc-500 hover:text-zinc-200 cursor-pointer transition-colors">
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
                className="flex items-center justify-between rounded border border-[#27272A] bg-[#09090B] px-3 py-1.5 text-xs font-mono text-zinc-300"
              >
                <span className="truncate">{file.name}</span>
                <button
                  type="button"
                  onClick={() => removeFile(idx)}
                  className="text-zinc-500 hover:text-[#EF4444] ml-2 shrink-0"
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
        className="w-full py-2.5 rounded-md bg-zinc-100 text-[#09090B] text-sm font-medium hover:bg-white disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Processing & Stripping Metadata...</span>
          </>
        ) : (
          <span>Submit Evidence to Pending Queue</span>
        )}
      </button>
    </form>
  );
}
