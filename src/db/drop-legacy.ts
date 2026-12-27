import 'dotenv/config';
import { pool } from './index';

const LEGACY_BOT_TABLES = [
  'buyback_logs',
  'wallet_verifications',
  'dashboard_sessions',
  'suggestions',
  'reaction_roles',
  'reminders',
  'user_profiles',
  'application_blacklist',
  'application_submissions',
  'application_forms',
  'ticket_blacklist',
  'tickets',
  'ticket_panels',
  'giveaway_entries',
  'giveaways',
  'temp_actions',
  'mod_notes',
  'warnings',
  'mod_cases',
  'guild_configs',
];

async function dropLegacyTables() {
  for (const tableName of LEGACY_BOT_TABLES) {
    await pool.query(`DROP TABLE IF EXISTS "${tableName}" CASCADE`);
  }
  console.log(`[DB] Dropped ${LEGACY_BOT_TABLES.length} retired bot tables if present.`);
  await pool.end();
}

dropLegacyTables().catch(async (err) => {
  console.error('[DB] Legacy drop failed:', err);
  await pool.end().catch(() => null);
  process.exit(1);
});
