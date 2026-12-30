export interface ThreatMetricRow {
  metric: string;
  figure: string;
  scope: string;
  source: string;
}

export interface ScammerScript {
  number: string;
  title: string;
  badge?: string;
  quote: string;
  heading: string;
  target?: string;
  points: { label?: string; text: string }[];
  severity: 'crimson' | 'amber' | 'black';
}

export interface SyndicateTactic {
  title: string;
  description: string;
}

export interface OnChainTrapRow {
  trap: string;
  mechanism: string;
  detection: string;
}

export interface OffTokenAttack {
  title: string;
  description: string;
}

export interface MatrixComparisonRow {
  category: string;
  avoid: string;
  lookFor: string;
}

export interface ChecklistStep {
  step: number;
  title: string;
  summary: string;
  bullets?: string[];
}

export interface PlaybookItem {
  scenario: string;
  urgency: 'critical' | 'high' | 'report';
  action: string;
}

export const REPORT_HERO_KPIS = [
  { label: 'Solana Launches (12M)', value: '11.5M', sub: '~32,000/day median (78% Pump.fun)' },
  { label: 'Sub-$1K Liquidity Rate', value: '98.6%', sub: '79% never trade after Day 1' },
  { label: 'June 2026 Graduation', value: '0.26%', sub: 'Down from 1 in 58 overall' },
  { label: 'U.S. Crypto Crime (2025)', value: '$11.366B', sub: '181,565 FBI IC3 complaints' },
];

export const THREAT_METRICS: ThreatMetricRow[] = [
  {
    metric: 'New Solana Tokens Launched',
    figure: '11.5 million (~32,000/day median)',
    scope: 'Nov 2025 – Oct 2026 (78% via Pump.fun)',
    source: 'Bitquery (Oct 2026)',
  },
  {
    metric: 'Instant-Death Rate (Launchpads)',
    figure: '50% die within ~3 min; 79% never trade after Day 1',
    scope: 'Pump.fun launches (Nov 2025 – Oct 2026)',
    source: 'Bitquery (Oct 2026)',
  },
  {
    metric: 'Token Survival / Collapse Rate',
    figure: '98.6% fell below $1,000 liquidity; 97% of memecoins die',
    scope: '7M+ Pump.fun tokens; broader memecoin market',
    source: 'Solidus Labs (2025); Binance Research (2026)',
  },
  {
    metric: 'Graduation Rate Collapse',
    figure: '1 in 58 overall; fell to 0.26% in June 2026',
    scope: 'Pump.fun bonding-curve graduations',
    source: 'Bitquery (Oct 2026); The Block (June 2026)',
  },
  {
    metric: 'Fake-Graduation ("Curve-Skip") Rugs',
    figure: '451,402 pools opened; 99% later emptied',
    scope: 'Solana DEXs (Oct 2025 – July 2026); median dev profit +40 SOL',
    source: 'Bitquery (Oct 2026)',
  },
  {
    metric: 'Raydium Soft-Rug Rate',
    figure: '~93% of 388,000 pools showed abrupt LP pulls',
    scope: 'Median pull $2,832; largest single pull $1.9M',
    source: 'Solidus Labs (2025)',
  },
  {
    metric: 'Traceable DEX Rug Cash-Outs',
    figure: '$151.09M+ across 76,469 candidate rug tokens',
    scope: 'Orca, Raydium & Meteora (Jan – June 2025)',
    source: 'SolRugDetector / arXiv (2026)',
  },
  {
    metric: 'EVM Wallet-Drainer Phishing',
    figure: '$494M (2024) → $83.85M (2025, 106,106 wallets)',
    scope: 'Observed EVM signature-phishing drainers',
    source: 'Scam Sniffer (Jan 2026)',
  },
  {
    metric: 'Total U.S. Crypto Crime Complaints',
    figure: '181,565 complaints totaling $11.366 billion',
    scope: 'All crypto-nexus victim reports in 2025',
    source: 'FBI IC3 Annual Report (2025)',
  },
];

export const SCAMMER_SCRIPTS: ScammerScript[] = [
  {
    number: '01',
    title: 'The Fake Track Record & Scheduled Drop',
    quote:
      '"I called $ANSEM, it did 2300x. I called $CASHCAT, it did 400x. $50 could have turned into $267,000! Dropping the next 1000x runner today 7PM UTC — TARGET 10M+ MCAP — DONT FADE ME THIS TIME! JOIN MY TG, GOING PRIVATE SOON!"',
    heading: 'Why it looks sloppy on purpose',
    severity: 'amber',
    points: [
      {
        label: 'Deliberate typos & weird spacing (WDNESDAY, BIGWORKERS, random pointing emojis 🫵)',
        text: "Operators run 10–30 bought X accounts simultaneously. Tweaking a few letters and emojis lets them blast the same syndicate script across dozens of profiles without triggering X's duplicate-spam filters.",
      },
      {
        label: 'Victim filtering',
        text: 'Experienced traders immediately ignore claims of guaranteed 1000x or 10M+ MCAP. Anyone who ignores the bad grammar and joins anyway is high-converting exit liquidity.',
      },
      {
        label: 'Fake scarcity ("Going Private Soon")',
        text: 'The Telegram channel is never actually closing. The countdown forces you inside before the scheduled minute so they can drop a pre-bundled Contract Address (CA) and sell into the first 60 seconds of retail buys.',
      },
      {
        label: 'Survivorship lies',
        text: 'They either never called those past coins early, deleted the 40 failed calls in between, or rode an insider wallet cluster that dumped on their own subscribers.',
      },
    ],
  },
  {
    number: '02',
    title: 'The "Insider Prodigy" Bio Template',
    quote:
      '"Crypto & Memecoin Trader • @PumpFun & @BlackRock Intern • Flipped $17 into $917k • My cooks: t.me/..."',
    heading: 'How the disguise works',
    severity: 'amber',
    points: [
      {
        label: 'Borrowed credibility',
        text: 'Real crypto OGs frequently use Milady/Remilio anime PFPs and ironic humor. Shill farms slap identical anime PFPs and fake joke titles (@BlackRock Intern) onto purchased aged accounts so newcomers subconsciously categorize them as wealthy insiders.',
      },
      {
        label: 'Hyper-specific fake numbers',
        text: '$17 into $917k sounds more believable to a human brain than "I made $1 million."',
      },
      {
        label: 'The single funnel',
        text: 'Every bio element exists for one purpose—moving you off X (where people can reply with warnings and Community Notes) into a locked, one-way Telegram broadcast channel where comments are disabled.',
      },
    ],
  },
  {
    number: '03',
    title: 'The "GM + Lifestyle" Engagement Trap',
    quote:
      '"GM — Who\'s Ready to Print?" (paired with a stolen hotel-balcony trading desk photo) / "Dropping my next 100x play, comment \'CA\' and RT to get it early."',
    heading: 'How it works',
    severity: 'amber',
    points: [
      {
        text: "These posts farm replies to game X's algorithm and build a fresh pool of active marks.",
      },
      {
        text: 'Replies are flooded by other accounts in the same syndicate ("engagement pods") commenting "LFG 🔥", "Best caller on CT", or "Ready!" to manufacture artificial social proof.',
      },
    ],
  },
  {
    number: '04',
    title: 'The Telegram "Warm-Up" Channel',
    quote: 'Multi-week ad funnel → sudden channel lockdown → fake exchange pre-listing or bundled dump.',
    heading: 'Three-phase extraction cycle',
    severity: 'black',
    points: [
      {
        label: 'Phase 1 (Trust Building)',
        text: 'Scammers run cheap Telegram Ads (~€7 CPM) or X funnels leading into a channel that posts seemingly normal market commentary, beginner guides, and Photoshopped P&L screenshots for days or weeks—sometimes even hiring an unwitting actor to front the channel.',
      },
      {
        label: 'Phase 2 (Lockdown)',
        text: 'Once the ad budget is spent, the channel switches to private so outsiders cannot inspect or report it.',
      },
      {
        label: 'Phase 3 (Extraction)',
        text: 'Admins announce an "insider pre-listing" or exclusive launch, post fake exchange-listing screenshots, and drop a bundled token or honeypot contract where buyers cannot sell.',
      },
    ],
  },
  {
    number: '05',
    title: 'The Fake Verification / "ClickFix" Trap',
    badge: 'Device Compromise',
    quote:
      '"Verify you are human to enter this Telegram group / view this portal: 1. Click Verify (copies code). 2. Press Win + R (or open Terminal). 3. Press Ctrl + V and hit Enter."',
    heading: 'Why this is catastrophic',
    severity: 'crimson',
    points: [
      {
        text: 'Known in threat intelligence as ClickFix, this technique impersonates Cloudflare interstitials, reCAPTCHA prompts, Telegram Safeguard verification bots, or browser error screens.',
      },
      {
        text: 'Clicking "Verify" silently loads a malicious PowerShell or shell script into your clipboard. Pasting it into Win + R or Terminal installs an infostealer (such as Lumma, RedLine, Vidar, or Raccoon) that steals browser cookies, saved passwords, Telegram sessions, and wallet extension vaults in under 3 seconds.',
      },
      {
        label: 'FTC Warning (June 2026)',
        text: 'No legitimate CAPTCHA, Telegram bot, or website verification will ever ask you to open a system dialog or run a command on your device.',
      },
    ],
  },
  {
    number: '06',
    title: 'The Fake Collab, VC Pitch, or Developer Interview',
    badge: 'Founders & Devs',
    quote:
      '"Love your project—let\'s hop on a quick call on our Web3 meeting platform" / "Audio isn\'t working—run this quick Zoom SDK fix / pull this GitHub repo for a coding test."',
    heading: 'How builders and KOLs get drained',
    target: 'Founders, builders, KOLs, and devs',
    severity: 'crimson',
    points: [
      {
        label: 'Meeten / Realst Stealer',
        text: 'Campaigns like Meeten build AI-generated Web3 company sites and social profiles to trick targets into downloading a fake macOS/Windows meeting app that drains Phantom, Ledger, Trezor, Binance, and Telegram data.',
      },
      {
        label: 'Contagious Interview / Sapphire Sleet',
        text: 'State-linked campaigns target crypto developers with fake job interviews, poisoned coding repos, or fake Zoom SDK updates that deploy full system backdoors.',
      },
    ],
  },
];

export const SYNDICATE_TACTICS: SyndicateTactic[] = [
  {
    title: 'The Aged-Account Marketplace',
    description:
      'Scammers buy abandoned or hacked X accounts created between 2012 and 2018 because old join dates bypass basic skepticism and algorithmic throttling.',
  },
  {
    title: 'Serial Handle Swapping',
    description:
      'Once an account burns its reputation on a dumped token, the operator deletes old posts, swaps the @handle, changes the profile picture, updates the Telegram link, and starts over. Real investigations routinely turn up bought CT accounts with 30 to 80+ historical username changes on a single permanent X ID.',
  },
  {
    title: 'Metadata Mismatches',
    description:
      'Checking X\'s "About this account" panel frequently exposes the lie—an account claiming to be a Wall Street or U.S. insider connected via a foreign App Store with posting hours tightly clustered in a completely different timezone.',
  },
  {
    title: 'Project-Level Rebranding',
    description:
      'Larger teams run the same playbook at the project level—letting an overpromised token collapse 90%+ after exploits or undelivered utilities, then migrating holders to a new chain and new ticker under a fresh "DAO" name while retaining centralized control over treasury and socials.',
  },
];

export const ONCHAIN_TRAPS: OnChainTrapRow[] = [
  {
    trap: 'Jito Bundles & Sniper Clusters',
    mechanism:
      'The dev launches a "fair launch" and uses Jito bundles to buy 30–80% of supply in Block 0 across dozens of fresh wallets, then dumps simultaneously into retail buys.',
    detection:
      'Check Bubblemaps, RugCheck, or SolanaTracker for creation-block buys and top holders funded by the same parent wallet.',
  },
  {
    trap: 'Curve-Skip Fake Graduations',
    mechanism:
      'Instead of earning real organic volume on Pump.fun, devs open a brand-new pool with ~85 SOL to mimic a real graduation, then yank the pool empty minutes later (99% emptied in Bitquery\'s 2026 study).',
    detection:
      'Verify whether the pool was created by the official launchpad graduation program vs. a manual dev pool; inspect LP burn/lock TXIDs.',
  },
  {
    trap: 'Token-2022 Permanent Delegate',
    mechanism:
      'A Solana Token-2022 extension that lets the mint\'s delegate transfer or burn tokens straight out of your wallet with zero approval—and standard wallet "revoke" tools cannot remove it.',
    detection:
      'Decode the mint account on Solscan or RugCheck; if PermanentDelegate is initialized on a memecoin, walk away immediately.',
  },
  {
    trap: 'Token-2022 Transfer Fee / Hook',
    mechanism:
      'Hidden fees up to 100% or custom code executed on every transfer—you try to sell $500 and receive $5, or the sell transaction fails completely.',
    detection:
      'Check decoded Token-2022 extensions for TransferFeeConfig or TransferHook before swapping.',
  },
  {
    trap: 'One-Sided Liquidity Drain',
    mechanism:
      'Insiders seed a concentrated/DLMM pool with only their own token; buyers pay in SOL/USDC while insiders siphon out the quote currency behind a normal-looking chart.',
    detection:
      'Inspect major LP positions on explorers for single-sided token-only ranges controlled by team wallets.',
  },
  {
    trap: 'Classic Mint / Freeze / LP Pull',
    mechanism:
      'Unrevoked Mint Authority dilutes supply to zero; unrevoked Freeze Authority locks your wallet so only insiders can sell; unlocked LP lets devs drain all SOL in one click.',
    detection:
      'Require Mint Authority = Null/Revoked, Freeze Authority = Null/Revoked, and verifiable LP burn or on-chain lock contract (not a tweet).',
  },
];

export const OFF_TOKEN_ATTACKS: OffTokenAttack[] = [
  {
    title: 'Approval & Permit Drainers',
    description:
      'Cloned dApps, compromised project frontends, and reply-bot airdrop links ask you to sign an off-chain Permit or broad token approval that empties your wallet.',
  },
  {
    title: 'Address Poisoning',
    description:
      'Attackers monitor your wallet and send a $0 or dust transaction from a vanity address sharing the exact same first 4 and last 4 characters as a wallet you recently sent funds to—hoping you blindly copy-paste from your transaction history next time.',
  },
  {
    title: 'SIM Swapping',
    description:
      'Attackers hijack your mobile number via carrier social engineering to intercept SMS 2FA codes and take over exchange or X accounts.',
  },
];

export const VERIFICATION_MATRIX: MatrixComparisonRow[] = [
  {
    category: 'X Account History',
    avoid:
      'Aged 2012–2018 account with 5–80+ username changes, wiped tweet history, or sudden pivot from unrelated niche to "Solana insider."',
    lookFor:
      '0–2 normal handle changes, consistent multi-year history, matching region/timezone metadata, permanent X ID clean on shtegu.app.',
  },
  {
    category: 'Bio & Promises',
    avoid:
      'Guaranteed multiples (1000x, 10M+ MCAP), fake micro-flips ($17 → $917k), fake joke affiliations (@BlackRock Intern), direct funnel to private Telegram.',
    lookFor:
      'Clear role (dev, researcher, trader), links to verifiable GitHub, live shipped apps, or open dashboards, zero guaranteed-return claims.',
  },
  {
    category: 'Content & Replies',
    avoid:
      'Repetitive "GM / Who\'s ready to print?" bait, 80–90% link-pushing posts, sloppy copy-paste typos shared across multiple accounts, engagement-pod replies.',
    lookFor:
      'Original technical breakdowns, open-source commits, balanced commentary, transparent losses alongside wins (no post-dump tweet deletion).',
  },
  {
    category: 'Telegram / Communities',
    avoid:
      'Locked/one-way broadcast channels, "Going private soon!" urgency, fake Safeguard bots asking you to run commands, disabled chat when charts dip.',
    lookFor:
      'Open two-way discussion, real technical moderators, zero terminal/script verification prompts, public documentation and roadmaps.',
  },
  {
    category: 'Token & On-Chain Setup',
    avoid:
      'Bundled Block-0 buys from fresh linked wallets, thin liquidity vs. fake market cap, active Freeze/Mint/Permanent Delegate, unverified .vercel.app wallet-connect prompts.',
    lookFor:
      'Revoked Mint & Freeze, no Token-2022 trap extensions, verifiable on-chain vesting/LP lock contracts, dispersed holder map on Bubblemaps.',
  },
  {
    category: 'Monetization & Ads',
    avoid:
      'Undisclosed paid shills, selling "VIP insider calls," offering to pay for trust/KYC badges, blaming sellers for dumps.',
    lookFor:
      'Explicit #ad / sponsorship disclosures, revenue from real software/services, merit-based public verification that cannot be bought.',
  },
];

export const VERIFICATION_CHECKLIST: ChecklistStep[] = [
  {
    step: 1,
    title: 'Search the Permanent Identity First',
    summary:
      'Look up the handle, past handles, Telegram link, and CA on shtegu.app (and search "@handle" scam OR rug on X). Never rely on a display name or current @—scammers rotate handles weekly.',
  },
  {
    step: 2,
    title: 'Inspect X\'s "About This Account" Tab',
    summary:
      'Tap the join date on their X profile. Check total username changes, account location, and App Store connection. More than 5 rebrands on a crypto caller account is an immediate stop sign.',
  },
  {
    step: 3,
    title: 'Audit the Contract & Holder Map (Not Just the Chart)',
    summary: 'Inspect permissions, Block-0 clusters, and pool depth before swapping:',
    bullets: [
      'Run the CA through RugCheck (Solana) or Token Sniffer / GoPlus (EVM) to verify Mint, Freeze, LP lock/burn, and Token-2022 extensions (PermanentDelegate, TransferHook, TransferFee).',
      'Open Bubblemaps or Solscan to inspect the top 10–20 non-LP holders. If multiple top wallets were funded by the same source minutes before launch, you are looking at a syndicate bundle.',
      'Compare real pool liquidity to Market Cap—a $2M market cap backed by $40K liquidity collapses on a single mid-sized sell.',
    ],
  },
  {
    step: 4,
    title: 'Verify Proof of Work (For Builders & Projects)',
    summary:
      'Do they have real GitHub commit history, verifiable past deployments, and real builders vouching for them—or just a 10-minute AI landing page on a free subdomain?',
  },
  {
    step: 5,
    title: 'Enforce Strict Wallet Hygiene',
    summary: 'Follow these non-negotiable operational rules:',
    bullets: [
      'Keep a 3-wallet setup: (1) Vault / Cold Wallet (hardware wallet—never connects to dApps or memecoin sites), (2) Main Trading Wallet, and (3) Burner Wallet (small balance only for new sites or mints).',
      'Never paste commands from a website/Telegram into Win + R, PowerShell, or Terminal.',
      'Never download custom meeting apps (Zoom "fixes," Meeten, unknown .exe/.dmg installers) from DMs.',
      'Never copy destination addresses from transaction history—always verify the entire address or use saved address books.',
      'Replace SMS 2FA with an authenticator app or hardware FIDO2 security key.',
    ],
  },
];

export const EMERGENCY_PLAYBOOK: PlaybookItem[] = [
  {
    scenario: 'If you signed a malicious wallet approval or connected to a fake dApp',
    urgency: 'critical',
    action:
      'Immediately move remaining untouched assets to a brand-new wallet created on a clean device, then revoke stale approvals using Revoke.cash (EVM) or your wallet\'s connected-apps/delegate manager (Solana). Note that if you hold a Token-2022 coin with a PermanentDelegate, revoking in your wallet will not stop the mint delegate on that specific token—sell or abandon that token immediately.',
  },
  {
    scenario: 'If you ran a ClickFix command or installed a fake meeting/coding-test app',
    urgency: 'critical',
    action:
      'Disconnect the machine from Wi-Fi/Ethernet immediately. Assume every browser cookie, saved password, Telegram session, and hot-wallet seed stored on that device is compromised. From a separate, clean device, transfer all crypto to new wallets, terminate all active Telegram/X/email sessions, rotate passwords, and wipe/reinstall the infected OS.',
  },
  {
    scenario: 'If you bought a bundled rug or got farmed by a shill ring',
    urgency: 'report',
    action:
      'Save screenshots, X post URLs, the account\'s permanent X ID, Telegram invite links, the token CA, and deployer/bundler TXIDs—then submit the full receipt trail to shtegu.app so the next handle swap cannot erase their history.',
  },
];
