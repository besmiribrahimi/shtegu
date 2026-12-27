# shtegu.app — X & On-Chain Threat Intelligence

Frosted white-blur Next.js 15 platform tracking X account rebrand history, 3-state trust classifications (`green` / `yellow` / `black`), linked multi-chain wallets (`SOL`, `BTC`, `ETH`, `BASE`, `ROBINHOOD`), rugged token CAs, and live BTC / DexScreener telemetry.

## Key Features

- **3-State Trust System (`green` | `yellow` | `black`):** Filterable public directory (`All`, `Black`, `Yellow`, `Green`) backed by verified database verdicts.
- **Multi-Chain Intelligence:** Tracks wallets across `SOL`, `BTC`, `ETH`, `BASE`, and `ROBINHOOD` (Robinhood Chain) plus `ruggedTokens` CAs with one-click Pump.fun, Solscan, Robinhood Chain Explorer, DexScreener, Bubblemaps, RugCheck, Mempool.space, and Etherscan links.
- **Live Free Enrichment:** `GET /api/v1/token-meta?ca=...` fetches cached live DexScreener liquidity, market cap, and price status alongside live `mempool.space` BTC address/TX/RBF risk checks.
- **EXIF-Stripped Proofs & Resend Alerts:** Community submissions convert screenshots to `.webp` via `sharp` inside PostgreSQL (`proof_files`) and optionally email proofs inline via Resend (`RESEND_API_KEY`).
- **Anonymous Moderation:**
  - Private CLI: `npm run mod -- list pending`, `npm run mod -- verify <uuid> --xid <x_user_id> --state black --actor mod-1`
  - Optional `/admin` UI (returns `404` automatically unless `ADMIN_SECRET` >= 16 chars is set).

## Commands

```bash
npm install
npm run db:push
npm run db:seed
npm run dev
```
