/**
 * lib/piServer.ts
 * Server-only Pi Platform API client. Never import from client components.
 * Docs: https://github.com/pi-apps/pi-platform-docs/blob/master/platform_API.md
 */
import { createClient, SupabaseClient } from "@supabase/supabase-js";

const PI_API_URL = "https://api.minepi.com/v2";

export interface PiPaymentDTO {
  identifier: string;
  user_uid: string;
  amount: number;
  memo: string;
  metadata: Record<string, any>;
  from_address: string;
  to_address: string;
  direction: "user_to_app" | "app_to_user";
  created_at: string;
  network: "Pi Network" | "Pi Testnet";
  status: {
    developer_approved: boolean;
    transaction_verified: boolean;
    developer_completed: boolean;
    cancelled: boolean;
    user_cancelled: boolean;
  };
  transaction: null | { txid: string; verified: boolean; _link: string };
}

export interface PiMe {
  uid: string;
  username: string;
  credentials?: { scopes: string[]; valid_until: { timestamp: number; iso8601: string } };
}

export class PiApiError extends Error {
  constructor(public status: number, public body: any, msg?: string) {
    super(msg || body?.error_message || body?.error || `Pi API ${status}`);
  }
}

function apiKey(): string {
  const k = process.env.PI_API_KEY;
  if (!k) throw new Error("PI_API_KEY is not configured");
  return k;
}

async function piFetch<T>(path: string, init: RequestInit & { auth: string }): Promise<T> {
  const { auth, ...rest } = init;
  const res = await fetch(`${PI_API_URL}${path}`, {
    ...rest,
    headers: { Authorization: auth, "Content-Type": "application/json", ...(rest.headers || {}) },
    cache: "no-store",
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new PiApiError(res.status, body);
  return body as T;
}

/** Validate a Pi user access token. Throws PiApiError(401) if invalid. */
export const piMe = (accessToken: string) =>
  piFetch<PiMe>("/me", { method: "GET", auth: `Bearer ${accessToken}` });

export const piGetPayment = (paymentId: string) =>
  piFetch<PiPaymentDTO>(`/payments/${encodeURIComponent(paymentId)}`, { method: "GET", auth: `Key ${apiKey()}` });

export const piApprovePayment = (paymentId: string) =>
  piFetch<PiPaymentDTO>(`/payments/${encodeURIComponent(paymentId)}/approve`, { method: "POST", auth: `Key ${apiKey()}` });

export const piCompletePayment = (paymentId: string, txid: string) =>
  piFetch<PiPaymentDTO>(`/payments/${encodeURIComponent(paymentId)}/complete`, {
    method: "POST",
    auth: `Key ${apiKey()}`,
    body: JSON.stringify({ txid }),
  });

export const piCancelPayment = (paymentId: string) =>
  piFetch<PiPaymentDTO>(`/payments/${encodeURIComponent(paymentId)}/cancel`, { method: "POST", auth: `Key ${apiKey()}` });

/** Pi (Stellar) public key: 56 chars, starts with G, base32 alphabet. */
export const isValidPiAddress = (a: unknown): a is string =>
  typeof a === "string" && /^G[A-Z2-7]{55}$/.test(a);

let _admin: SupabaseClient | null = null;
export function supabaseAdmin(): SupabaseClient {
  if (!_admin) {
    _admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return _admin;
}

/** Upsert a row in pi_payments keyed on payment_id. Safe to call repeatedly. */
export async function upsertPiPayment(
  p: PiPaymentDTO,
  extra: Partial<{ user_id: string; task_id: string | null; kind: string; status: string }> = {}
) {
  const row = {
    payment_id: p.identifier,
    pi_uid: p.user_uid,
    amount: p.amount,
    memo: p.memo,
    metadata: p.metadata ?? {},
    direction: p.direction,
    network: p.network,
    txid: p.transaction?.txid ?? null,
    developer_approved: p.status.developer_approved,
    transaction_verified: p.status.transaction_verified,
    developer_completed: p.status.developer_completed,
    cancelled: p.status.cancelled || p.status.user_cancelled,
    pi_created_at: p.created_at,
    updated_at: new Date().toISOString(),
    ...extra,
  };
  const { error } = await supabaseAdmin().from("pi_payments").upsert(row, { onConflict: "payment_id" });
  if (error) throw new Error(`pi_payments upsert failed: ${error.message}`);
}
