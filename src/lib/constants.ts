export const SCAM_TAGS = [
  'Drainer',
  'Rugger / Bundler',
  'Fake Dev',
  'Impersonator',
  'Phishing',
  'Paid Shill',
] as const;

export type ScamTag = (typeof SCAM_TAGS)[number];

export const TRUST_STATES = ['green', 'yellow', 'black'] as const;
export type TrustState = (typeof TRUST_STATES)[number];

export const SEVERITIES = ['critical', 'high', 'medium'] as const;
export type Severity = (typeof SEVERITIES)[number];

export const SCAMMER_STATUSES = ['pending', 'verified', 'rejected'] as const;
export type ScammerStatus = (typeof SCAMMER_STATUSES)[number];

export const REPORT_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const WALLET_CHAINS = ['SOL', 'BTC', 'BSC', 'ETH', 'BASE', 'ROBINHOOD'] as const;
export type WalletChain = (typeof WALLET_CHAINS)[number];

export const TOKEN_CHAINS = ['SOL', 'BSC', 'ROBINHOOD', 'ETH', 'BASE'] as const;
export type TokenChain = (typeof TOKEN_CHAINS)[number];

export const WALLET_ROLES = [
  'Dev Deployer',
  'Bundler Wallet',
  'Drainer',
  'CEX Cashout',
  'Other',
] as const;
export type WalletRole = (typeof WALLET_ROLES)[number];

export const RUG_TYPES = [
  'Pump.fun Bundler',
  'Dev Dump',
  'LP Pull',
  'Honeypot',
  'Soft Rug',
] as const;
export type RugType = (typeof RUG_TYPES)[number];

export interface LinkedWallet {
  chain: WalletChain;
  address: string;
  label?: string;
  estimatedStolenUsd?: number;
}

export interface RelatedLink {
  label: string;
  url: string;
  kind?: 'x' | 'telegram' | 'website' | 'other';
}

export interface AssociateAccount {
  handle: string;
  label?: string;
  xUserId?: string | null;
}

export interface RuggedToken {
  name: string;
  ticker: string;
  ca: string;
  chain: TokenChain;
  rugType: string;
  estimatedStolenUsd?: number;
  ruggedAt?: string;
  txHash?: string;
  xUrl?: string;
  telegramUrl?: string;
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
  const xHandleInput = (process.env.FOOTER_X_HANDLE || '@shteguapp')
    .trim()
    .replace(/^https?:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\//i, '')
    .split(/[/?#]/)[0] ?? '';
  const xHandleRaw =
    xHandleInput.replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '') || 'shteguapp';
  const xHandle = `@${xHandleRaw}`;
  const xUrl = `https://x.com/${xHandleRaw}`;
  const solDonationAddress =
    (process.env.FOOTER_SOL_ADDRESS || '9kSD5myCSWJxeAAekjmknoimmxfLTZqB5vHNLKAfZycJ').trim() ||
    '9kSD5myCSWJxeAAekjmknoimmxfLTZqB5vHNLKAfZycJ';
  const bnbDonationAddress =
    (process.env.FOOTER_BNB_ADDRESS || '0xee8A14e76Fd4457b2A96A6b07A3B1db24B1B3834').trim() ||
    '0xee8A14e76Fd4457b2A96A6b07A3B1db24B1B3834';
  const siteName = (process.env.SITE_NAME || 'shtegu.app').trim();
  const siteUrl = sanitizeSafeUrl(
    (process.env.SITE_URL || 'https://shtegu.app').trim(),
    'https://shtegu.app'
  ).replace(/\/+$/, '');
  const turnstileSiteKey = (process.env.TURNSTILE_SITE_KEY || '').trim();
  const turnstileEnabled = Boolean(
    turnstileSiteKey && (process.env.TURNSTILE_SECRET_KEY || '').trim()
  );

  return {
    siteName,
    siteUrl,
    xHandle,
    xUrl,
    solDonationAddress,
    bnbDonationAddress,
    turnstileSiteKey,
    turnstileEnabled,
  };
}
