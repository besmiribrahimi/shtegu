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

function sanitizeSafeUrl(raw: string, fallback: string): string {
  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol === 'https:' ||
      (parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'))
    ) {
      return parsed.toString();
    }
  } catch {
    // Fall back to safe default
  }
  return fallback;
}

export function getSiteConfig() {
  const xHandleRaw =
    (process.env.FOOTER_X_HANDLE || '@shtegu')
      .trim()
      .replace(/^@+/, '')
      .replace(/[^a-zA-Z0-9_]/g, '') || 'shtegu';
  const xHandle = `@${xHandleRaw}`;
  const xUrl = `https://x.com/${xHandleRaw}`;
  const bmacUrl = sanitizeSafeUrl(
    (process.env.FOOTER_BMAC_URL || 'https://buymeacoffee.com/shtegu').trim(),
    'https://buymeacoffee.com/shtegu'
  );
  const siteName = (process.env.SITE_NAME || 'shtegu.app').trim();
  const siteUrl = sanitizeSafeUrl(
    (process.env.SITE_URL || 'https://shtegu.app').trim(),
    'https://shtegu.app'
  ).replace(/\/+$/, '');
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
