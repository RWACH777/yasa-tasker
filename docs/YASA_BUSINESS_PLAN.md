# YASA Business — build plan (adjusted)

Status: **in development** — public users only see the "In development" page at `/business`.
Branch: `feature/yasa-business` (not pushed).

## Adjustments to the original brief (and why)

| Brief said | Adjusted to | Why |
|---|---|---|
| Always redirect to a role selection screen after login | Keep YASA Tasker as it is. Add **YASA Business** as its own section (`/business`). A user chooses *"Operate as a Business"* or *"Shop as an Individual"* when they open it, and can switch later. | Forcing every existing user through a new screen would break the current task marketplace and confuse people. One Pi account can be both a buyer and a business owner. |
| "No freelancer category exists" | Applies **inside YASA Business only**. The existing task marketplace (taskers / freelancers) stays. | Removing freelancers would delete the app's current core feature and its users' history. |
| Persistent WebSocket to a live Pi price feed | Server fetches the Pi/USD price every ~30 s (cached), and pushes it to all users through **Supabase Realtime** (which is a WebSocket). Order and chat updates use Supabase Realtime too. | Vercel (our host) can't keep custom WebSocket servers open. Supabase Realtime is already in the app, scales, and keeps the "live, no refresh" experience. |
| USD shown on every amount | **Later phase, not in the hackathon version.** At launch, prices and payments are in Pi only. The USD reference comes in a later release, behind an on/off flag. | Pi Mainnet Listing Guidelines: "All transactions must be conducted in Pi, with no support for non-Pi Tokens or fiat currencies." Showing USD risks failing listing review. |
| Lock exchange rate at payment | Keep: when the buyer confirms, the order stores `pi_amount` (what is paid), `usd_rate_locked` and `locked_at`. Never changes afterwards. | Trust layer, as in the brief. Pi stays the only real currency. |
| Pay business wallet | Buyer pays the **business's Pi wallet directly**, and we verify the transaction on the Pi blockchain (same proven flow as task payments). YASA never holds funds. | A2U is not available until 2027, and holding funds creates custody risk. Smart-contract escrow can replace this later. |
| Business must validate wallet before activation | Wallet format is validated; the business is **pending** until an admin approves it (name, logo, category, wallet). | Stops fake/scam shops on day one. |

## Screens

**Entry** — `/business`: choose *Business* or *Individual* (remembered, switchable).

**Business side**
1. Onboarding: name, logo, category, description, location, contact, Pi wallet (required, validated).
2. Dashboard: Completed / Pending / Active orders, Revenue (π + ≈ $), recent orders.
3. Catalogue: add/edit products & services (name, photo, price in π, availability).
4. Orders: real-time list; status Pending → Confirmed → In progress → Completed (or Cancelled).
5. Chat with buyers (reuses the existing chat, linked to an order).

**Individual side**
1. Discover: all approved businesses as cards (logo, name, category) + search (name, category, product).
2. Business page: profile, products/services with π price (+ ≈ $), availability.
3. Place order → order tracking; Chat button on every product.

**Shared**: real-time notifications for new orders, status changes, payments and messages; English / French.

## Build phases

1. **Foundations** — database tables + security rules (draft in `supabase/migrations/business_schema_draft.sql`), business onboarding, admin approval.
2. **Catalogue & discovery** — products, Discover page, search, business page.
3. **Orders** — place order, status flow, real-time updates, notifications, chat link.
4. **Payments** — buyer pays business wallet, server verifies txid on chain, rate lock, revenue stats.
5. **Live Pi price** — server price fetch + cache, Realtime broadcast, Live / Reconnecting / Offline badge, freeze last price and block payment while offline.
6. **Polish** — premium UI, 3D touches, French, testing in Pi Browser, then launch (replace the "In development" page).

## Before launch

- Pi-only pricing confirmed (Mainnet Listing Guidelines, checked 2026-12-10): no fiat display at launch. Re-check before turning the USD reference flag on.
- Choose the Pi price source (exchange API) and its rate limits.
- Decide business verification rules (what an admin checks).
- Update Privacy Policy & Terms for businesses, orders and products.
