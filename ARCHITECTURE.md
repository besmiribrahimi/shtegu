# System Architecture

- **Framework:** Next.js 15 App Router (TypeScript strict mode), Tailwind CSS v4 (frosted white-blur design system).
- **Database:** PostgreSQL + Drizzle ORM (`src/db/schema.ts`):
  - `scammers`: `trust_state` (`green` | `yellow` | `black`), `x_user_id`, `handle_history`, `tags`, `linked_wallets`, `rugged_tokens`, `total_estimated_stolen_usd`, `severity`, `status`.
  - `reports`: pending/approved/rejected submissions with optional `submitted_wallets`, `submitted_tokens`, and salted HMAC `reporter_ip_hash`.
  - `proof_files`: EXIF-stripped `.webp` evidence blobs stored as PostgreSQL `bytea` with cascade delete (`readPublicProofImage` serves only approved+verified proofs publicly; `/api/admin/uploads/[file]` requires valid session).
  - `audit_logs`: immutable actor-tagged history across CLI and optional `/admin` operations.
- **Public APIs:** `GET /api/v1/lookup?q=...`, `GET /api/v1/directory?state=...`, `GET /api/v1/token-meta?ca=...`, `GET /api/v1/stats`.
