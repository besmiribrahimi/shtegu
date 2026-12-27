# System Architecture & Operator Handoff

## Stack & Storage

- **Runtime**: Next.js 15 App Router (TypeScript strict mode, `noUncheckedIndexedAccess: true`).
- **Database**: PostgreSQL managed via Drizzle ORM (`src/db/schema.ts`).
- **Evidence Storage**: Converted EXIF-stripped `.webp` buffers stored in PostgreSQL `proof_files` (`bytea` with cascade delete) and served via `GET /api/uploads/[file]` with strict UUID regex validation (`SAFE_WEBP_FILENAME_RE`) and `X-Content-Type-Options: nosniff`.
- **Notifications**: Optional Resend API alert emails (`src/lib/notify.ts`) sent on community submission when `RESEND_API_KEY` and `ALERT_EMAIL_TO` are configured.

## Database Schema (`src/db/schema.ts`)

1. **`scammers`** — `id`, `x_user_id` (unique nullable), `current_handle`, `handle_history`, `tags`, `linked_wallets`, `severity`, `status`, timestamps.
2. **`reports`** — `id`, `scammer_id` (FK -> `scammers.id`, cascade delete), `submitted_handle`, `scam_type`, `description`, `archive_url`, `txid_or_ca`, `proof_images`, `reporter_ip_hash` (salted SHA-256), `status`, `created_at`.
3. **`proof_files`** — `filename` (PK), `report_id` (FK -> `reports.id`, cascade delete), `mime_type`, `byte_size`, `data` (`bytea`).
4. **`audit_logs`** — `id`, `actor`, `action`, `target_id`, `details`, `created_at`.

## Collaborator & AI Moderation Protocol

To preserve minimal attack surface, there is **no web moderation panel**. Operators review reports privately via Resend email alerts or `npm run mod`:

- Pass `--actor <operator-or-ai-tag>` when invoking `npm run mod` (`verify`, `reject`, `delete`) so every change is appended to `audit_logs`.
- Passing `--xid <xUserId>` matching another existing dossier triggers automatic transactional merge (re-linking reports, merging handles/tags/wallets, and recording `SCAMMER_MERGED`).
