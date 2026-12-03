/**
 * Profile fields the browser is allowed to read.
 * Email, Pi user id and wallet addresses are server-only (see
 * supabase/migrations/2026-12-03_security_hardening.sql); the wallet is
 * fetched through /api/profile/wallet instead.
 */
export const PROFILE_COLUMNS =
  "id, username, avatar_url, rating, completed_tasks, created_at, updated_at, freelancer_username, average_rating, total_ratings, pi_username, wallet_updated_at, wallet_acknowledged";
