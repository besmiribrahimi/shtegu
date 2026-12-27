interface MinimalFooterProps {
  bmacUrl: string;
  xHandle: string;
  xUrl: string;
}

export function MinimalFooter({ bmacUrl, xHandle, xUrl }: MinimalFooterProps) {
  return (
    <footer className="w-full py-6 px-4 flex items-center justify-center gap-6 text-xs text-zinc-500">
      <a
        href={bmacUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="hover:text-zinc-200 transition-colors"
      >
        Buy me a coffee
      </a>
      <span className="text-zinc-700 select-none">·</span>
      <a
        href={xUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="font-mono hover:text-zinc-200 transition-colors"
      >
        {xHandle}
      </a>
    </footer>
  );
}
