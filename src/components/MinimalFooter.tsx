'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MinimalFooterProps {
  solAddress: string;
  bnbAddress: string;
  xHandle: string;
  xUrl: string;
}

function shortenWallet(addr: string): string {
  if (addr.length <= 14) return addr;
  return `${addr.slice(0, 5)}...${addr.slice(-4)}`;
}

function WalletGiftPill({ label, address }: { label: string; address: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(address);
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
      title={`Copy ${label} address: ${address}`}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] hover:border-white/20 text-[11px] font-mono text-zinc-200 transition-all"
    >
      <span className="font-semibold text-zinc-400 uppercase">{label}:</span>
      <span>{shortenWallet(address)}</span>
      {copied ? (
        <Check className="w-3 h-3 text-emerald-400 shrink-0" />
      ) : (
        <Copy className="w-3 h-3 text-zinc-500 shrink-0" />
      )}
    </button>
  );
}

export function MinimalFooter({ solAddress, bnbAddress, xHandle, xUrl }: MinimalFooterProps) {
  return (
    <footer className="w-full py-5 px-4 border-t border-white/[0.07] bg-[#09090B]/60 backdrop-blur-md">
      <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs text-zinc-500">
        <span>Support:</span>
        <WalletGiftPill label="SOL" address={solAddress} />
        <WalletGiftPill label="BNB" address={bnbAddress} />
        <span className="hidden sm:inline text-zinc-700 select-none">·</span>
        <a
          href={xUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono text-zinc-400 hover:text-white transition-colors"
        >
          {xHandle}
        </a>
      </div>
    </footer>
  );
}
