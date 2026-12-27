import 'dotenv/config';
import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, pool, auditLogs, reports, scammers } from './index';
import type { LinkedWallet, ScamTag } from '@/lib/constants';

function fakeIpHash(tag: string): string {
  return createHash('sha256').update(`seed:${tag}`).digest('hex');
}

interface SeedScammerInput {
  xUserId: string | null;
  currentHandle: string;
  handleHistory: string[];
  tags: ScamTag[];
  linkedWallets: LinkedWallet[];
  severity: 'critical' | 'high' | 'medium';
  status: 'pending' | 'verified' | 'rejected';
  report: {
    submittedHandle: string;
    scamType: ScamTag;
    description: string;
    archiveUrl: string | null;
    txidOrCa: string | null;
    status: 'pending' | 'approved' | 'rejected';
  };
}

const SEED_DOSSIERS: SeedScammerInput[] = [
  {
    xUserId: '1842901123456789012',
    currentHandle: 'sol_alpha_vault',
    handleHistory: ['moonbundler_dev', 'pump_sniper_vip', 'sol_alpha_vault'],
    tags: ['Rugger / Bundler', 'Fake Dev'],
    linkedWallets: [
      { chain: 'SOL', address: '7xKp3vM9qR2nL8wZ4cT6yH1dF5sJ9bN3mV8pQ2xW4kL9', label: 'Primary Bundler Deployer' },
      { chain: 'BTC', address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', label: 'BTC Exit Offramp' },
    ],
    severity: 'critical',
    status: 'verified',
    report: {
      submittedHandle: 'moonbundler_dev',
      scamType: 'Rugger / Bundler',
      description:
        'Launched 4 bundled Pump.fun meme coins controlling 68% of supply across 14 fresh wallets via Jito bundles, dumped entire treasury into buyers within 180 seconds, then deleted tweets and rebranded X handle twice.',
      archiveUrl: 'https://archive.ph/wip/example-bundler-01',
      txidOrCa: '7xKp3vM9qR2nL8wZ4cT6yH1dF5sJ9bN3mV8pQ2xW4kL9',
      status: 'approved',
    },
  },
  {
    xUserId: '1709334455667788990',
    currentHandle: 'eth_claim_portal',
    handleHistory: ['airdrop_verify_x', 'eth_claim_portal'],
    tags: ['Drainer', 'Phishing', 'Impersonator'],
    linkedWallets: [
      { chain: 'EVM', address: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e', label: 'Permit2 Drainer Contract' },
      { chain: 'SOL', address: '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1', label: 'Solana Sweeper Sink' },
    ],
    severity: 'critical',
    status: 'verified',
    report: {
      submittedHandle: 'airdrop_verify_x',
      scamType: 'Drainer',
      description:
        'Poses as official token claim support in reply threads using stolen blue-check engagement bots. Redirects victims to disguised Permit2 / SetApprovalForAll drainer modal and routes swept ETH/SOL to centralized mixer hops.',
      archiveUrl: 'https://web.archive.org/web/20260101000000/https://x.com/airdrop_verify_x',
      txidOrCa: '0x742d35cc6634c0532925a3b844bc454e4438f44e',
      status: 'approved',
    },
  },
  {
    xUserId: '1621009988776655443',
    currentHandle: 'btcotc_escrow_eu',
    handleHistory: ['satoshi_otc_desk', 'btcotc_escrow_eu'],
    tags: ['Fake Dev', 'Impersonator'],
    linkedWallets: [
      { chain: 'BTC', address: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', label: 'Claimed OTC Proof Wallet' },
      { chain: 'BTC', address: 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq', label: 'RBF Spoof Destination' },
    ],
    severity: 'high',
    status: 'verified',
    report: {
      submittedHandle: 'btcotc_escrow_eu',
      scamType: 'Impersonator',
      description:
        'Runs fake BTC OTC escrow deals claiming instant settlement after 0-confirmation broadcast, sends low-fee opt-in RBF transactions, and replaces the tx back to personal Bech32 wallet before first block confirmation.',
      archiveUrl: null,
      txidOrCa: 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq',
      status: 'approved',
    },
  },
  {
    xUserId: '1558899001122334455',
    currentHandle: 'cabal_calls_insider',
    handleHistory: ['gemhunter_99x', 'stealth_alpha_x', 'cabal_calls_insider'],
    tags: ['Paid Shill', 'Rugger / Bundler'],
    linkedWallets: [
      { chain: 'SOL', address: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM', label: 'Undisclosed Marketing Pay' },
    ],
    severity: 'medium',
    status: 'verified',
    report: {
      submittedHandle: 'gemhunter_99x',
      scamType: 'Paid Shill',
      description:
        'Repeatedly receives 1.5%–3% token supply allocations prior to posting "organic whale accumulation" threads, then silently dumps directly onto followers across 6 documented microcap launches.',
      archiveUrl: null,
      txidOrCa: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
      status: 'approved',
    },
  },
  // Two pending community reports queued for moderation review
  {
    xUserId: null,
    currentHandle: 'pump_deployer_99',
    handleHistory: ['pump_deployer_99'],
    tags: ['Rugger / Bundler'],
    linkedWallets: [],
    severity: 'high',
    status: 'pending',
    report: {
      submittedHandle: 'pump_deployer_99',
      scamType: 'Rugger / Bundler',
      description:
        'Pending investigation: Community report flags synchronized dev + sniper wallet cluster across two Solana token launches on 2026-12-20; awaiting permanent xUserId lock by moderator.',
      archiveUrl: null,
      txidOrCa: 'So11111111111111111111111111111111111111112',
      status: 'pending',
    },
  },
  {
    xUserId: null,
    currentHandle: 'fake_ledger_live',
    handleHistory: ['fake_ledger_live'],
    tags: ['Phishing'],
    linkedWallets: [],
    severity: 'critical',
    status: 'pending',
    report: {
      submittedHandle: 'fake_ledger_live',
      scamType: 'Phishing',
      description:
        'Pending investigation: Account posting seed-phrase verification links disguised as hardware wallet firmware updates inside BTC security replies.',
      archiveUrl: null,
      txidOrCa: null,
      status: 'pending',
    },
  },
];

async function runSeed() {
  console.log('[db:seed] Seeding initial X-Intel dossiers and pending reports...');

  for (const item of SEED_DOSSIERS) {
    const existing = item.xUserId
      ? await db.select().from(scammers).where(eq(scammers.xUserId, item.xUserId)).limit(1)
      : await db.select().from(scammers).where(eq(scammers.currentHandle, item.currentHandle)).limit(1);

    if (existing.length > 0) {
      console.log(`[db:seed] Skipping already existing profile @${item.currentHandle}`);
      continue;
    }

    const [createdScammer] = await db
      .insert(scammers)
      .values({
        xUserId: item.xUserId,
        currentHandle: item.currentHandle,
        handleHistory: item.handleHistory,
        tags: item.tags,
        linkedWallets: item.linkedWallets,
        severity: item.severity,
        status: item.status,
      })
      .returning();

    if (!createdScammer) continue;

    const [createdReport] = await db
      .insert(reports)
      .values({
        scammerId: createdScammer.id,
        submittedHandle: item.report.submittedHandle,
        scamType: item.report.scamType,
        description: item.report.description,
        archiveUrl: item.report.archiveUrl,
        txidOrCa: item.report.txidOrCa,
        proofImages: [],
        reporterIpHash: fakeIpHash(item.currentHandle),
        status: item.report.status,
      })
      .returning();

    await db.insert(auditLogs).values({
      actor: 'system:seed',
      action: item.status === 'verified' ? 'SEED_VERIFIED_DOSSIER' : 'SEED_PENDING_REPORT',
      targetId: createdScammer.id,
      details: {
        handle: item.currentHandle,
        xUserId: item.xUserId,
        reportId: createdReport?.id ?? null,
      },
    });

    console.log(`[db:seed] Inserted @${item.currentHandle} (${item.status})`);
  }

  console.log('[db:seed] Complete.');
}

runSeed()
  .catch((err) => {
    console.error('[db:seed] Failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
