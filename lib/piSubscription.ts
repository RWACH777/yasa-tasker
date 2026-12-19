"use client";
/**
 * Browser side of Pi smart-contract subscriptions (HIDDEN, Testnet v1).
 * Uses Pi.SmartContract.Subscription from the Pi SDK; the server then checks
 * the transaction on-chain before activating membership.
 */
import { supabase } from "./supabaseClient";
import { piAuthenticate, piInit } from "./piClient";

export const SUBSCRIPTION_SERVICE_ID = process.env.NEXT_PUBLIC_PI_SUBSCRIPTION_SERVICE_ID || "";

/** Billing periods the user pre-approves (the wallet shows price x periods). */
export const APPROVE_PERIODS = "12";

async function getSubscriptionApi() {
  const Pi = await piInit();
  const api = Pi?.SmartContract?.Subscription;
  if (!api) throw new Error("Pi smart-contract subscriptions are not available in this Pi Browser yet.");
  return { Pi, api };
}

async function authHeaders() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Please sign in again.");
  return { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` };
}

async function myWallet(): Promise<string> {
  const res = await fetch("/api/profile/wallet", { headers: await authHeaders() });
  const data = await res.json().catch(() => ({}));
  if (!data?.wallet_address) throw new Error("Add your Pi wallet address in your profile first.");
  return data.wallet_address;
}

/** Pull the transaction hash out of the SDK's submit result, whatever its shape. */
function txHash(result: any): string {
  const h = result?.hash ?? result?.txHash ?? result?.transactionHash ?? result?.txid ?? result?.id ?? result;
  if (typeof h !== "string" || !/^[a-f0-9]{64}$/i.test(h)) throw new Error("Pi Wallet did not return a transaction.");
  return h;
}

/** Is the signed-in user's wallet subscribed? Read-only, no fee. */
export async function isSubscribed(): Promise<boolean> {
  const { api } = await getSubscriptionApi();
  const wallet = await myWallet();
  return !!(await api.isSubscriptionActive(wallet, SUBSCRIPTION_SERVICE_ID));
}

/**
 * Subscribe to YASA membership with the Pi Subscription contract, wait for the
 * blockchain to confirm, then let the server verify and activate membership.
 */
export async function subscribeToMembership(): Promise<void> {
  if (!SUBSCRIPTION_SERVICE_ID) throw new Error("Subscriptions are not set up yet.");
  await piAuthenticate(); // payments scope
  const { Pi, api } = await getSubscriptionApi();
  const wallet = await myWallet();

  // Free dry run first: surfaces contract errors (e.g. already subscribed)
  // before the user is asked to sign anything.
  await api.subscribe(wallet, SUBSCRIPTION_SERVICE_ID, true, APPROVE_PERIODS, { mode: "simulate" });

  const hash = txHash(await api.subscribe(wallet, SUBSCRIPTION_SERVICE_ID, true, APPROVE_PERIODS));

  const polled = await Pi.SmartContract.pollTransaction(hash);
  if (polled?.status === "FAILED") throw new Error("The subscription transaction failed on the Pi blockchain.");

  // The ledger can lag a few seconds behind; retry while the server says "pending".
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch("/api/membership/subscription", {
      method: "POST",
      headers: await authHeaders(),
      body: JSON.stringify({ hash }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && res.status !== 202) return;
    if (res.status !== 202) throw new Error(data?.error || "Could not activate membership.");
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error("Your subscription is confirming. Please check back in a minute.");
}
