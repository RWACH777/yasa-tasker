# Pi SDK review fixes — 2026-11-06

## Rotate first
`.env.local` was in the zip. Rotate: PI_API_KEY, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_JWT_SECRET,
ANTHROPIC_API_KEY, WALLET_ENCRYPTION_KEY. `.env*` is now gitignored; `.env.example` added.

## Run the migration
`supabase/migrations/2026-11-06_pi_payments.sql` — creates `pi_payments` (UNIQUE payment_id, UNIQUE txid),
unique `tasks.payment_txid`, unique `payment_ledger.transaction_reference`, `profiles.pi_uid`,
and drops client INSERT/UPDATE policies on `transactions`.

## What changed
| Area | Before | After |
|---|---|---|
| Login | `/api/login` trusted `pi_uid` from body | Verifies `accessToken` via `GET /v2/me`; identity from Pi only |
| approve | Proxy, no auth header sent, no checks | Auth required; fetches payment from Pi; checks payer uid + amount vs task budget / membership price; idempotent |
| complete | Proxy, no auth header sent | Auth required; idempotent; all side effects (task, ledger, membership) server-side with conditional updates |
| incomplete | `console.warn` | `/api/payments/incomplete`: completes if txid exists, else cancels |
| client | 3 copies of createPayment + direct DB writes | `lib/piClient.ts` → `piInit / piAuthenticate / piPay`; zero DB writes from browser |
| verify-txid | Unauthenticated, trusted `expectedRecipient` | Auth; recipient + amount from task; txid single-use; writes task + ledger server-side |
| mock | Active on any `localhost` | Only `NODE_ENV!=='production' && NEXT_PUBLIC_PI_MOCK==='true'` |
| sandbox | hard-coded `false` | `NEXT_PUBLIC_PI_SANDBOX` |
| removed | `api/pi-payment`, `api/verify-pi-auth`, `api/test`, `test-input/`, `lib/piPayment.ts`, `lib/piAuth.ts`, `PaymentComponent.tsx`, `*_original.*` | dead / unsafe |

## Still open (not in this patch)
- `payments/page.tsx` free-form "send Pi to username" now requires a `taskId`; U2A can only pay the app.
- Platform fee: Pi sends the full amount to the app wallet. Account the 5% in `payment_ledger`/payouts.
- `/api/login` still uses `auth.admin.listUsers()` as a fallback (breaks past 50 users). Prefer lookup by `profiles.pi_uid`.
- `ChatModals.tsx` and `utils/supabase/client.ts` have pre-existing type errors unrelated to payments.
- `pi_payments.status` is the field to drive admin views from; `transactions` is now legacy.
