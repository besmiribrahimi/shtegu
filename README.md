# shtegu.app — X & BTC Intelligence Database

Self-hosted X (Twitter) scammer history, bundler wallet, and live Bitcoin mempool intelligence platform for **[shtegu.app](https://shtegu.app)** built with **Next.js 15 (App Router)**, **PostgreSQL**, **Drizzle ORM**, **Sharp**, and **Tailwind CSS v4**.

## Features

- **Minimalist Public Lookup (`/`)**: Centered search terminal normalizing `@handles`, `x.com` / `twitter.com` URLs, permanent X User IDs, and BTC/SOL/EVM wallets or TXIDs. Displays inline handle rebrand history, verified flags, and live `mempool.space` BTC address/TX/RBF risk telemetry.
- **Full Threat Dossier (`/scammer/[id]`)**: Verdict banner, immutable `xUserId`, handle timeline, linked wallets with one-click copy and block explorer links (`Mempool.space`, `Solscan`, `Etherscan`), approved evidence reports, and click-to-zoom WebP lightbox.
- **Community Evidence Submission (`/submit`)**: Captures handle/URL, scam category, narrative (min 20 chars), optional TXID/CA, archive link, and up to 4 screenshots (<= 5MB). `sharp` verifies image headers, strips EXIF/GPS metadata, resizes to `<= 1600px` width, converts to `.webp` (q80), and persists them cleanly in PostgreSQL (`proof_files` `bytea`) served via `/api/uploads/[file]`. Optionally sends instant report alert emails via Resend (`RESEND_API_KEY`).
- **Zero Public Auth Surface**: All submissions default to `pending`; there is no public login or web moderation endpoint. Moderation and `xUserId` auto-merge run privately via `npm run mod` (or directly in PostgreSQL) with full `audit_logs` attribution.
- **Public Read-Only API**: `GET /api/v1/lookup?q=...` and `GET /api/v1/stats` with CORS `*` and IP-hashed sliding-window rate limiting (60 req/min).

## Vercel Deployment (`iad1`)

1. In **Vercel → Project Settings → Build & Development Settings**:
   - **Framework Preset:** `Next.js`
   - **Output Directory:** leave default (clear any legacy `dist` override)
2. Attach a PostgreSQL database (e.g., Neon via Vercel Storage) and set `DATABASE_URL`, `IP_HASH_SALT`, `SITE_NAME=shtegu.app`, `SITE_URL=https://shtegu.app`, `FOOTER_BMAC_URL`, `FOOTER_X_HANDLE`, and optional `RESEND_*` variables.
3. Push schema and seed initial data:
   ```bash
   npm run db:push
   npm run db:seed
   ```

## Private Terminal Moderation CLI

```bash
npm run mod -- list pending
npm run mod -- verify <dossier_uuid> --xid <numeric_x_user_id> --actor mod-1
npm run mod -- reject <dossier_uuid> --actor mod-1
npm run mod -- delete <dossier_uuid> --actor mod-1
npm run mod -- audit
```

See [ARCHITECTURE.md](./ARCHITECTURE.md) for schema and operator audit documentation.
