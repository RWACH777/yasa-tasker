# Pi smart-contract subscriptions for membership (hidden)

Status, checked 17 December 2026:
- Pi's **Subscription contract is on Pi Testnet only** (v1). Pi says v1 "will be replaced before Mainnet": new contract address, services registered again, users subscribe again.
- There is **no escrow contract** for apps, so task payments stay as they are (the tasker pays the freelancer in Pi and YASA verifies the transaction).
- Launchpad, DEX and AMM come to Mainnet in Q1 2027 (Pi Ecosystem Summit, 17 November 2026). No Mainnet date for subscriptions.

Sources: https://minepi.com/blog/ecosystem-summit-begins/ ,
https://developers.minepi.com/docs/subscriptions/Overview ,
https://developers.minepi.com/docs/subscriptions/Implementation

## What is built

| Part | File |
|---|---|
| Switch | `lib/membership.ts`, `PI_SUBSCRIPTIONS_ENABLED` |
| Browser flow (preview, Pi Wallet signature, wait, activate) | `lib/piSubscription.ts` |
| Server check on the blockchain (right contract, `subscribe`, user's own wallet, YASA's service id, successful) | `lib/piSubscriptionVerify.ts` |
| Activation endpoint (one transaction = one membership) | `app/api/membership/subscription/route.ts` |
| "Subscribe with Pi smart contract (Recommended)" card | `app/membership/page.tsx` |

The blockchain check was tested on 17 December 2026 against a real call to the Testnet contract `CCUF75B6W3HRJTJD6O7OXNI72HGJ7DERZ5MUNOMFMSK23ME5GUIKPFYV`, plus six simulated cases (one valid, five forged).

**Not tested yet:** an actual subscribe from Pi Browser. That needs a Testnet wallet with Test-Pi and a registered service.

## Still to build before switching it on

1. **Renewal job.** Pi only charges a renewal when the app calls `process` with the merchant wallet's secret seed (`S...`). This needs:
   - a daily scheduled job, using Pi's `pi-backend` server package and a secret `PI_MERCHANT_SECRET` stored only in Vercel;
   - an update to `last_paid_at` for subscribers who were charged.

   Without it, membership lapses after 30 days while the user still looks subscribed in Pi Wallet.
2. **Mainnet contract (v2).** When Pi publishes it, set the new address and Mainnet URL, register the service again, and re-test.

## How to switch it on (after the steps above)

1. Developer Portal > your app > Subscription Services > Register New Service: YASA Membership, price, monthly. Sign with the app wallet.
2. Note the service id Pi assigns.
3. In Vercel, set these, then redeploy:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_MEMBERSHIP_ENABLED` | `true` (membership must be on) |
| `NEXT_PUBLIC_PI_SUBSCRIPTIONS_ENABLED` | `true` |
| `NEXT_PUBLIC_PI_SUBSCRIPTION_SERVICE_ID` | the service id |
| `PI_SUBSCRIPTION_CONTRACT` | only if Pi gives a new contract address |
| `PI_SUBSCRIPTION_HORIZON_URL` | only for Mainnet; Testnet is the default |

While any of the first three is missing, nothing changes for users and the endpoint answers "Not found".
