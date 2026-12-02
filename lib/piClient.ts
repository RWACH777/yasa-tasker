"use client";
/**
 * lib/piClient.ts
 * The ONE place the browser talks to the Pi SDK and to our payment routes.
 *
 *   await piInit();                                   // once, on app load
 *   const auth = await piAuthenticate();              // once per session
 *   await piPay({ amount, memo, metadata });          // approve + complete handled
 */
import { supabase } from "./supabaseClient";
import { injectMockPiSDK } from "./piMock";

export const PI_SCOPES = ["username", "payments", "wallet_address"] as const;

export const isMockMode = () =>
  typeof window !== "undefined" &&
  process.env.NODE_ENV !== "production" &&
  process.env.NEXT_PUBLIC_PI_MOCK === "true";

const sandbox = () => process.env.NEXT_PUBLIC_PI_SANDBOX === "true";

function getPi(): any {
  if (typeof window === "undefined") return null;
  if (isMockMode()) injectMockPiSDK();
  return (window as any).Pi ?? null;
}

let initialised = false;
export async function piInit(): Promise<any> {
  const Pi = await waitForPi();
  if (!initialised) {
    Pi.init({ version: "2.0", sandbox: sandbox() });
    initialised = true;
  }
  return Pi;
}

function waitForPi(timeoutMs = 8000): Promise<any> {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const tick = () => {
      const Pi = getPi();
      if (Pi) return resolve(Pi);
      if (Date.now() - start > timeoutMs) return reject(new Error("Pi SDK not available. Open this app in Pi Browser."));
      setTimeout(tick, 150);
    };
    tick();
  });
}

async function authHeaders(): Promise<Record<string, string>> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Not signed in");
  return { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` };
}

async function postJson(path: string, body: unknown) {
  const res = await fetch(path, { method: "POST", headers: await authHeaders(), body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `${path} failed (${res.status})`);
  return data;
}

/** Resolve an incomplete payment Pi handed back during authenticate(). */
export async function handleIncompletePayment(payment: any) {
  const paymentId = payment?.identifier;
  if (!paymentId) return;
  try {
    const r = await postJson("/api/payments/incomplete", { paymentId });
    console.info("Incomplete Pi payment resolved:", r.action, paymentId);
  } catch (e) {
    // Don't block login; the next authenticate() will surface it again.
    console.error("Failed to resolve incomplete payment", paymentId, e);
  }
}

export interface PiAuthResult {
  accessToken: string;
  user: { uid: string; username: string; wallet_address?: string | null };
}

let cachedAuth: PiAuthResult | null = null;

/** Authenticate once per page session. Pass force=true to re-prompt. */
export async function piAuthenticate(force = false): Promise<PiAuthResult> {
  if (cachedAuth && !force) return cachedAuth;
  const Pi = await piInit();
  const result = await Pi.authenticate([...PI_SCOPES], handleIncompletePayment);
  if (!result?.accessToken || !result?.user?.uid) throw new Error("Pi authentication returned no user");
  cachedAuth = result;
  return result;
}

export interface PiPayArgs {
  amount: number;
  memo: string;
  metadata: Record<string, unknown>;
  onApproved?: (paymentId: string) => void;
}

export interface PiPayResult {
  paymentId: string;
  txid: string;
}

/**
 * Create a U2A payment and drive it to completion through our server.
 * Resolves with {paymentId, txid} once /api/payments/complete has succeeded,
 * rejects on cancel/error. Pi SDK guarantees the callbacks; we never write
 * payment state from the browser.
 */
export function piPay(args: PiPayArgs): Promise<PiPayResult> {
  return new Promise(async (resolve, reject) => {
    try {
      const Pi = await piInit();
      await piAuthenticate(); // ensures payments scope + resolves incompletes first
      await Pi.createPayment(
        { amount: args.amount, memo: args.memo, metadata: args.metadata },
        {
          onReadyForServerApproval: async (paymentId: string) => {
            try {
              await postJson("/api/payments/approve", { paymentId });
              args.onApproved?.(paymentId);
            } catch (e) {
              // Surface to Pi so the sheet shows an error instead of hanging.
              reject(e);
              throw e;
            }
          },
          onReadyForServerCompletion: async (paymentId: string, txid: string) => {
            try {
              await postJson("/api/payments/complete", { paymentId, txid });
              resolve({ paymentId, txid });
            } catch (e) {
              reject(e);
              throw e;
            }
          },
          onCancel: (paymentId: string) => reject(Object.assign(new Error("Payment cancelled"), { paymentId, cancelled: true })),
          onError: (error: any, payment?: any) =>
            reject(Object.assign(new Error(error?.message || "Payment failed"), { paymentId: payment?.identifier, cause: error })),
        }
      );
    } catch (e) {
      reject(e);
    }
  });
}
