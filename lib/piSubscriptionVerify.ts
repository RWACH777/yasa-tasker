/**
 * Server-side check that a Pi blockchain transaction really subscribed a user
 * to YASA's membership service on Pi's Subscription smart contract.
 *
 * Pi's docs ask apps to confirm a subscribe from the backend by looking the
 * transaction up on Horizon and checking it succeeded, came from the user's
 * wallet and called `subscribe` on the contract for the app's service. We do
 * exactly that, decoding the contract-call arguments ourselves (Stellar XDR),
 * so no extra SDK is needed.
 *
 * Status (Dec 2026): Pi's Subscription contract is Testnet-only (v1) and will
 * be replaced before Mainnet with a new address. Everything network-specific
 * is therefore configurable through env vars.
 */

export const SUBSCRIPTION_HORIZON =
  process.env.PI_SUBSCRIPTION_HORIZON_URL || "https://api.testnet.minepi.com";

/** Pi Testnet Subscription contract v1 (as published in Pi's Ruby SDK). */
export const SUBSCRIPTION_CONTRACT =
  process.env.PI_SUBSCRIPTION_CONTRACT || "CCUF75B6W3HRJTJD6O7OXNI72HGJ7DERZ5MUNOMFMSK23ME5GUIKPFYV";

export const SUBSCRIPTION_SERVICE_ID = process.env.NEXT_PUBLIC_PI_SUBSCRIPTION_SERVICE_ID || "";

// ---------- StrKey (G... / C... addresses) ----------

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const VERSION_ACCOUNT = 6 << 3; // "G"
const VERSION_CONTRACT = 2 << 3; // "C"

function crc16xmodem(bytes: Uint8Array): number {
  let crc = 0;
  for (const b of bytes) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc;
}

function base32(bytes: Uint8Array): string {
  let out = "", bits = 0, value = 0;
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function encodeStrKey(version: number, payload: Uint8Array): string {
  const data = new Uint8Array(1 + payload.length);
  data[0] = version;
  data.set(payload, 1);
  const crc = crc16xmodem(data);
  const full = new Uint8Array(data.length + 2);
  full.set(data);
  full[data.length] = crc & 0xff; // little-endian
  full[data.length + 1] = crc >> 8;
  return base32(full);
}

// ---------- Minimal ScVal (XDR) reader ----------

type ScVal =
  | { kind: "address"; value: string }
  | { kind: "symbol"; value: string }
  | { kind: "uint"; value: bigint }
  | { kind: "bool"; value: boolean }
  | { kind: "other"; type: number };

export function decodeScVal(b64: string): ScVal {
  const buf = Buffer.from(b64, "base64");
  const type = buf.readInt32BE(0);
  switch (type) {
    case 0: return { kind: "bool", value: buf.readInt32BE(4) !== 0 };
    case 3: return { kind: "uint", value: BigInt(buf.readUInt32BE(4)) }; // u32
    case 5: // u64
    case 6: return { kind: "uint", value: buf.readBigUInt64BE(4) }; // i64 (non-negative ids)
    case 9: // u128
    case 10: return { kind: "uint", value: (buf.readBigUInt64BE(4) << BigInt(64)) | buf.readBigUInt64BE(12) }; // i128
    case 15: { // symbol
      const len = buf.readUInt32BE(4);
      return { kind: "symbol", value: buf.subarray(8, 8 + len).toString("utf8") };
    }
    case 18: { // address
      const addrType = buf.readInt32BE(4);
      if (addrType === 0) {
        // account: PublicKey(type int32 = ed25519) + 32 bytes
        return { kind: "address", value: encodeStrKey(VERSION_ACCOUNT, buf.subarray(12, 44)) };
      }
      if (addrType === 1) {
        return { kind: "address", value: encodeStrKey(VERSION_CONTRACT, buf.subarray(8, 40)) };
      }
      return { kind: "other", type };
    }
    default:
      return { kind: "other", type };
  }
}

// ---------- Verification ----------

export type VerifyResult =
  | { ok: true; createdAt: string }
  | { ok: false; reason: string };

/**
 * Confirms that `hash` is a successful transaction, sent from `wallet`, that
 * called `subscribe(wallet, SUBSCRIPTION_SERVICE_ID, ...)` on the Subscription
 * contract. Never trusts anything sent by the browser except the hash itself.
 */
export async function verifySubscribeTx(hash: string, wallet: string): Promise<VerifyResult> {
  if (!SUBSCRIPTION_SERVICE_ID) return { ok: false, reason: "Subscription service is not configured" };

  const txRes = await fetch(`${SUBSCRIPTION_HORIZON}/transactions/${hash}`, { cache: "no-store" });
  if (txRes.status === 404) return { ok: false, reason: "Transaction not found yet" };
  if (!txRes.ok) return { ok: false, reason: "Could not reach the Pi blockchain" };
  const tx = await txRes.json();
  if (tx.successful !== true) return { ok: false, reason: "Transaction did not succeed" };
  if (tx.source_account !== wallet) return { ok: false, reason: "Transaction was not sent from your wallet" };

  const opsRes = await fetch(`${SUBSCRIPTION_HORIZON}/transactions/${hash}/operations?limit=20`, { cache: "no-store" });
  if (!opsRes.ok) return { ok: false, reason: "Could not read the transaction" };
  const ops = (await opsRes.json())?._embedded?.records ?? [];

  for (const op of ops) {
    if (op.type !== "invoke_host_function" || !Array.isArray(op.parameters)) continue;
    try {
      const [contract, fn, subscriber, serviceId] = op.parameters.map((p: any) => decodeScVal(p.value));
      if (
        contract?.kind === "address" && contract.value === SUBSCRIPTION_CONTRACT &&
        fn?.kind === "symbol" && fn.value === "subscribe" &&
        subscriber?.kind === "address" && subscriber.value === wallet &&
        serviceId?.kind === "uint" && serviceId.value === BigInt(SUBSCRIPTION_SERVICE_ID)
      ) {
        return { ok: true, createdAt: tx.created_at };
      }
    } catch {
      // malformed parameters: keep looking, then fail below
    }
  }
  return { ok: false, reason: "This transaction is not a YASA membership subscription" };
}
