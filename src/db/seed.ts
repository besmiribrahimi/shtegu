import 'dotenv/config';
import crypto from 'node:crypto';
import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { db, pool, auditLogs, proofFiles, reports, scammers } from './index';
import type { LinkedWallet, RuggedToken, ScamTag, TrustState } from '@/lib/constants';

function fakeIpHash(tag: string): string {
  return createHash('sha256').update(`seed:${tag}`).digest('hex');
}

async function generateSeedProofWebp(accentHex: string, variant: number): Promise<Buffer> {
  const barWidth = 220 + (variant % 3) * 140;
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">
      <rect width="960" height="540" fill="#F5F7FA"/>
      <rect x="40" y="40" width="880" height="460" rx="20" fill="#FFFFFF" stroke="#E4E4E7" stroke-width="2"/>
      <rect x="76" y="76" width="180" height="24" rx="12" fill="${accentHex}"/>
      <rect x="76" y="128" width="540" height="18" rx="9" fill="#18181B"/>
      <rect x="76" y="162" width="380" height="12" rx="6" fill="#A1A1AA"/>
      <rect x="76" y="210" width="808" height="240" rx="14" fill="#09090B"/>
      <rect x="108" y="246" width="${barWidth}" height="22" rx="6" fill="#EF4444" fill-opacity="0.85"/>
      <rect x="108" y="288" width="640" height="14" rx="7" fill="#27272A"/>
      <rect x="108" y="318" width="510" height="14" rx="7" fill="#27272A"/>
      <rect x="108" y="356" width="320" height="18" rx="9" fill="#10B981" fill-opacity="0.85"/>
      <rect x="108" y="394" width="460" height="14" rx="7" fill="#F59E0B" fill-opacity="0.85"/>
      <circle cx="810" cy="330" r="46" fill="none" stroke="#E4E4E7" stroke-width="4" stroke-dasharray="12 8"/>
      <circle cx="810" cy="330" r="14" fill="#FAFAFA"/>
    </svg>
  `.trim();

  return sharp(Buffer.from(svg)).webp({ quality: 82 }).toBuffer();
}

interface SeedReportInput {
  submittedHandle: string;
  scamType: ScamTag;
  description: string;
  archiveUrl: string | null;
  txidOrCa: string | null;
  proofLabel?: string;
  status: 'pending' | 'approved' | 'rejected';
}

interface SeedScammerInput {
  xUserId: string | null;
  currentHandle: string;
  handleHistory: string[];
  tags: ScamTag[];
  linkedWallets: LinkedWallet[];
  ruggedTokens: RuggedToken[];
  totalEstimatedStolenUsd: number;
  trustState: TrustState;
  severity: 'critical' | 'high' | 'medium';
  status: 'pending' | 'verified' | 'rejected';
  reports: SeedReportInput[];
}

const SEED_DOSSIERS: SeedScammerInput[] = [
  {
    xUserId: '1492837465019283746',
    currentHandle: 'ajcziedrie46944',
    handleHistory: [
      'alpha_dev_sol',
      'moonlaunch_labs',
      'pump_vault_xyz',
      'hoodchain_dev',
      'ajcziedrie46944',
    ],
    tags: ['Rugger / Bundler', 'Drainer', 'Fake Dev'],
    linkedWallets: [
      {
        chain: 'SOL',
        address: '7xKp3vM9qR2nL8wZ4cT6yH1dF5sJ9bN3mV8pQ2xW4kL9',
        label: 'Dev Deployer',
        estimatedStolenUsd: 195000,
      },
      {
        chain: 'SOL',
        address: '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1',
        label: 'Bundler Wallet',
        estimatedStolenUsd: 118500,
      },
      {
        chain: 'BTC',
        address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
        label: 'CEX Cashout',
        estimatedStolenUsd: 64000,
      },
      {
        chain: 'ROBINHOOD',
        address: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
        label: 'Drainer',
        estimatedStolenUsd: 35000,
      },
    ],
    ruggedTokens: [
      {
        name: 'Nebula Bundler AI',
        ticker: '$NEBAI',
        ca: '4kN9xR2vM7qL3pZ8wT6yH1dF5sJ9bN3mV8pQ2xW4pump',
        chain: 'SOL',
        rugType: 'Pump.fun Bundler',
        estimatedStolenUsd: 184000,
        ruggedAt: '2026-12-11',
        txHash:
          '5xK9mQ2wZ4cT6yH1dF5sJ9bN3mV8pQ2xW4kL97xKp3vM9qR2nL8wZ4cT6yH1dF5sJ9bN3mV8pQ2xW4kL9R2nL8wZ4',
      },
      {
        name: 'Robin Pump Protocol',
        ticker: '$ROBIN',
        ca: '9mQ2xW4kL7xKp3vM9qR2nL8wZ4cT6yH1dF5sJ9bNpump',
        chain: 'SOL',
        rugType: 'Dev Dump',
        estimatedStolenUsd: 138500,
        ruggedAt: '2026-12-16',
        txHash:
          '3zR8nV2pQ6xW9kM4yH7dF1sJ5bN8mT2cL6vK9xP4wQ7zR8nV2pQ6xW9kM4yH7dF1sJ5bN8mT2cL6vK9xP4wQ7zR8n',
      },
      {
        name: 'Hood Gold Vault',
        ticker: '$HGV',
        ca: '0x8aB3c91D2e4F5678901234567890AbCdEf129901',
        chain: 'ROBINHOOD',
        rugType: 'LP Pull',
        estimatedStolenUsd: 90000,
        ruggedAt: '2026-12-21',
        txHash: '0x9c8b7a6543210fedcba9876543210fedcba9876543210fedcba9876543210abc',
      },
      {
        name: 'Live Feed Test (BONK)',
        ticker: '$BONK',
        ca: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
        chain: 'SOL',
        rugType: 'Live Reference Feed',
        estimatedStolenUsd: 0,
        ruggedAt: 'Live Feed',
      },
    ],
    totalEstimatedStolenUsd: 412500,
    trustState: 'black',
    severity: 'critical',
    status: 'verified',
    reports: [
      {
        submittedHandle: 'alpha_dev_sol',
        scamType: 'Rugger / Bundler',
        description:
          'Launched $NEBAI on Pump.fun using a 14-wallet Jito bundle funded from 5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1, capturing 71.4% of circulating supply in block 0 before dumping everything into organic buyers.',
        archiveUrl: 'https://archive.ph/example-nebai-bundle',
        txidOrCa: '4kN9xR2vM7qL3pZ8wT6yH1dF5sJ9bN3mV8pQ2xW4pump',
        proofLabel: '@ajcziedrie46944 · $NEBAI 14-Wallet Bundle Trace',
        status: 'approved',
      },
      {
        submittedHandle: 'hoodchain_dev',
        scamType: 'Drainer',
        description:
          'Rebranded handle from @pump_vault_xyz to @hoodchain_dev, deployed $HGV liquidity trap on Robinhood Chain, then drained paired collateral via 0x742d35Cc6634C0532925a3b844Bc454e4438f44e and routed proceeds to BTC.',
        archiveUrl: 'https://robinhoodchain.blockscout.com/address/0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
        txidOrCa: '0x8aB3c91D2e4F5678901234567890AbCdEf129901',
        proofLabel: '@ajcziedrie46944 · Robinhood Chain LP Pull',
        status: 'approved',
      },
      {
        submittedHandle: 'ajcziedrie46944',
        scamType: 'Fake Dev',
        description:
          'Rebranded a 4th time to @ajcziedrie46944 after launching $ROBIN, deleted spaces and pinned fake audit screenshots before sweeping bundler wallets to bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh.',
        archiveUrl: 'https://solscan.io/account/7xKp3vM9qR2nL8wZ4cT6yH1dF5sJ9bN3mV8pQ2xW4kL9',
        txidOrCa: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
        proofLabel: '@ajcziedrie46944 · BTC Cashout Hop Graph',
        status: 'approved',
      },
    ],
  },
  {
    xUserId: '1558899001122334455',
    currentHandle: 'cabal_watch_alpha',
    handleHistory: ['gemhunter_99x', 'stealth_alpha_x', 'cabal_watch_alpha'],
    tags: ['Paid Shill', 'Rugger / Bundler'],
    linkedWallets: [
      {
        chain: 'SOL',
        address: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
        label: 'Bundler Wallet',
        estimatedStolenUsd: 28000,
      },
      {
        chain: 'BTC',
        address: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
        label: 'CEX Cashout',
      },
    ],
    ruggedTokens: [
      {
        name: 'Stealth Call Coin',
        ticker: '$STEALTH',
        ca: '6pR4nV8mL2xK9qW5zT3yH7dF1sJ8bN4mV6pQ9xW2pump',
        chain: 'SOL',
        rugType: 'Soft Rug',
        estimatedStolenUsd: 28000,
        ruggedAt: '2026-12-19',
      },
    ],
    totalEstimatedStolenUsd: 28000,
    trustState: 'yellow',
    severity: 'medium',
    status: 'verified',
    reports: [
      {
        submittedHandle: 'cabal_watch_alpha',
        scamType: 'Paid Shill',
        description:
          'Watchlist: Wallet linked to undisclosed promotional token allocations across microcap Solana launches. Active investigation ongoing before final blacklist escalation.',
        archiveUrl: 'https://solscan.io/account/9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
        txidOrCa: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
        status: 'approved',
      },
    ],
  },
  {
    xUserId: '1337000111222333444',
    currentHandle: 'verified_builder_x',
    handleHistory: ['verified_builder_x'],
    tags: [],
    linkedWallets: [
      {
        chain: 'SOL',
        address: '3kM9xP4wQ7zR8nV2pQ6xW9kM4yH7dF1sJ5bN8mT2cL6vK',
        label: 'Other',
      },
    ],
    ruggedTokens: [],
    totalEstimatedStolenUsd: 0,
    trustState: 'green',
    severity: 'medium',
    status: 'verified',
    reports: [
      {
        submittedHandle: 'verified_builder_x',
        scamType: 'Impersonator',
        description:
          'Cleared dossier: Original builder account verified after false impersonation reports targeted an unrelated clone account. Multisig custody and LP lock confirmed cleanly.',
        archiveUrl: 'https://x.com/verified_builder_x',
        txidOrCa: '3kM9xP4wQ7zR8nV2pQ6xW9kM4yH7dF1sJ5bN8mT2cL6vK',
        status: 'approved',
      },
    ],
  },
  // Two pending reports for moderation queue testing
  {
    xUserId: null,
    currentHandle: 'pump_deployer99',
    handleHistory: ['pump_deployer99'],
    tags: ['Rugger / Bundler'],
    linkedWallets: [],
    ruggedTokens: [],
    totalEstimatedStolenUsd: 0,
    trustState: 'yellow',
    severity: 'high',
    status: 'pending',
    reports: [
      {
        submittedHandle: 'pump_deployer99',
        scamType: 'Rugger / Bundler',
        description:
          'Pending review: Community report flags synchronized dev + sniper wallet cluster across two recent Solana launches awaiting X User ID lock.',
        archiveUrl: null,
        txidOrCa: null,
        status: 'pending',
      },
    ],
  },
];

async function runSeed() {
  console.log('[db:seed] Seeding flagship @ajcziedrie46944, watchlist (yellow), cleared (green), and pending dossiers...');

  for (const item of SEED_DOSSIERS) {
    // Refresh previously seeded xUserId records cleanly so upgrades apply immediately
    if (item.xUserId) {
      await db.delete(scammers).where(eq(scammers.xUserId, item.xUserId));
    } else {
      const existingPending = await db
        .select()
        .from(scammers)
        .where(eq(scammers.currentHandle, item.currentHandle))
        .limit(1);
      if (existingPending.length > 0) {
        console.log(`[db:seed] Skipping already queued @${item.currentHandle}`);
        continue;
      }
    }

    const [createdScammer] = await db
      .insert(scammers)
      .values({
        xUserId: item.xUserId,
        currentHandle: item.currentHandle,
        handleHistory: item.handleHistory,
        tags: item.tags,
        linkedWallets: item.linkedWallets,
        ruggedTokens: item.ruggedTokens,
        totalEstimatedStolenUsd: item.totalEstimatedStolenUsd,
        trustState: item.trustState,
        severity: item.severity,
        status: item.status,
      })
      .returning();

    if (!createdScammer) continue;

    for (let repIdx = 0; repIdx < item.reports.length; repIdx++) {
      const rep = item.reports[repIdx]!;
      const proofFilenames: string[] = [];
      let proofBuf: Buffer | null = null;
      if (rep.proofLabel) {
        const fname = `${crypto.randomUUID()}.webp`;
        proofBuf = await generateSeedProofWebp('#09090B', repIdx);
        proofFilenames.push(fname);
      }

      const [createdReport] = await db
        .insert(reports)
        .values({
          scammerId: createdScammer.id,
          submittedHandle: rep.submittedHandle,
          scamType: rep.scamType,
          description: rep.description,
          archiveUrl: rep.archiveUrl,
          txidOrCa: rep.txidOrCa,
          proofImages: proofFilenames,
          submittedWallets: [],
          submittedTokens: [],
          reporterIpHash: fakeIpHash(`${item.currentHandle}:${rep.submittedHandle}`),
          status: rep.status,
        })
        .returning();

      if (createdReport && proofBuf && proofFilenames[0]) {
        await db.insert(proofFiles).values({
          filename: proofFilenames[0],
          reportId: createdReport.id,
          mimeType: 'image/webp',
          byteSize: proofBuf.length,
          data: proofBuf,
        });
      }
    }

    await db.insert(auditLogs).values({
      actor: 'system:seed',
      action: item.status === 'verified' ? 'SEED_VERIFIED_DOSSIER' : 'SEED_PENDING_REPORT',
      targetId: createdScammer.id,
      details: {
        handle: item.currentHandle,
        trustState: item.trustState,
        xUserId: item.xUserId,
        wallets: item.linkedWallets.length,
        tokens: item.ruggedTokens.length,
      },
    });

    console.log(
      `[db:seed] Seeded @${item.currentHandle} (status=${item.status}, trustState=${item.trustState})`
    );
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
