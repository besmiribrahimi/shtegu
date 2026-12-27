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
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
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
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-zinc-200/90 bg-white/80 hover:bg-white hover:border-zinc-400 text-[11px] font-mono text-[#09090B] transition-all"
    >
      <span className="font-semibold text-[#52525B] uppercase">{label}</span>
      <span className="sm:hidden">{shortenWallet(address)}</span>
      <span className="hidden sm:inline">{address}</span>
      {copied ? (
        <Check className="w-3 h-3 text-emerald-600 shrink-0" />
      ) : (
        <Copy className="w-3 h-3 text-zinc-400 shrink-0" />
      )}
    </button>
  );
}

export function MinimalFooter({ solAddress, bnbAddress, xHandle, xUrl }: MinimalFooterProps) {
  return (
    <footer className="w-full py-5 px-4 border-t border-zinc-200/70 bg-white/45 backdrop-blur-md">
      <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-x-3.5 gap-y-2 text-xs text-[#52525B]">
        <span>Any gift would help make this better</span>
        <WalletGiftPill label="Solana" address={solAddress} />
        <WalletGiftPill label="BNB Chain" address={bnbAddress} />
        <span className="hidden sm:inline text-zinc-300 select-none">·</span>
        <a
          href={xUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono hover:text-[#09090B] transition-colors"
        >
          {xHandle}
        </a>
      </div>
    </footer>
  );
}
