interface MinimalFooterProps {
  bmacUrl: string;
  xHandle: string;
  xUrl: string;
}

export function MinimalFooter({ bmacUrl, xHandle, xUrl }: MinimalFooterProps) {
  return (
    <footer className="w-full py-6 px-4 border-t border-zinc-200/70 bg-white/45 backdrop-blur-md flex items-center justify-center gap-6 text-xs text-[#52525B]">
      <a
        href={bmacUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="hover:text-[#09090B] transition-colors"
      >
        Buy me a coffee
      </a>
      <span className="text-zinc-300 select-none">·</span>
      <a
        href={xUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="font-mono hover:text-[#09090B] transition-colors"
      >
        {xHandle}
      </a>
    </footer>
  );
}
