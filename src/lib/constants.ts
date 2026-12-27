export const SCAM_TAGS = [
  'Drainer',
  'Rugger / Bundler',
  'Fake Dev',
  'Impersonator',
  'Phishing',
  'Paid Shill',
] as const;

export type ScamTag = (typeof SCAM_TAGS)[number];

export const SEVERITIES = ['critical', 'high', 'medium'] as const;
export type Severity = (typeof SEVERITIES)[number];

export const SCAMMER_STATUSES = ['pending', 'verified', 'rejected'] as const;
export type ScammerStatus = (typeof SCAMMER_STATUSES)[number];

export const REPORT_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const WALLET_CHAINS = ['BTC', 'SOL', 'EVM'] as const;
export type WalletChain = (typeof WALLET_CHAINS)[number];

export interface LinkedWallet {
  chain: WalletChain;
  address: string;
  label?: string;
}

export function getSiteConfig() {
  const xHandleRaw = (process.env.FOOTER_X_HANDLE || '@shtegu').trim();
  const xHandle = xHandleRaw.startsWith('@') ? xHandleRaw : `@${xHandleRaw}`;
  const xUrl = `https://x.com/${xHandle.slice(1)}`;
  const bmacUrl = (process.env.FOOTER_BMAC_URL || 'https://buymeacoffee.com/shtegu').trim();
  const siteName = (process.env.SITE_NAME || 'shtegu.app').trim();
  const siteUrl = (process.env.SITE_URL || 'https://shtegu.app').trim().replace(/\/+$/, '');
  const turnstileSiteKey = (process.env.TURNSTILE_SITE_KEY || '').trim();
  const turnstileEnabled = Boolean(turnstileSiteKey && (process.env.TURNSTILE_SECRET_KEY || '').trim());

  return {
    siteName,
    siteUrl,
    xHandle,
    xUrl,
    bmacUrl,
    turnstileSiteKey,
    turnstileEnabled,
  };
}
