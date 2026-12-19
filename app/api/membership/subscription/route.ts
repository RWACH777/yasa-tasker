/**
 * POST /api/membership/subscription  { hash }
 *
 * Activates YASA membership after the user subscribed with Pi's Subscription
 * smart contract. The server re-checks the transaction on the Pi blockchain
 * (lib/piSubscriptionVerify.ts) and only then writes the membership row.
 *
 * Hidden: answers 404 unless the subscriptions switch is on.
 */
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { supabaseAdmin } from "@/lib/piServer";
import { decryptWallet } from "@/lib/walletEncryption";
import { PI_SUBSCRIPTIONS_ENABLED } from "@/lib/membership";
import { verifySubscribeTx } from "@/lib/piSubscriptionVerify";

const HASH = /^[a-f0-9]{64}$/i;

export async function POST(req: Request) {
  if (!PI_SUBSCRIPTIONS_ENABLED) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const hash = String(body?.hash || "").toLowerCase();
  if (!HASH.test(hash)) return NextResponse.json({ error: "Invalid transaction" }, { status: 400 });

  const admin = supabaseAdmin();

  // The subscriber must be the wallet saved on this user's profile.
  const { data: profile } = await admin
    .from("profiles")
    .select("username, user_wallet_address, wallet_address")
    .eq("id", user.id)
    .single();
  let wallet: string | null = null;
  if (profile?.user_wallet_address) {
    try { wallet = decryptWallet(profile.user_wallet_address); } catch { wallet = null; }
  }
  wallet = wallet || profile?.wallet_address || null;
  if (!wallet) return NextResponse.json({ error: "Add your Pi wallet address in your profile first." }, { status: 400 });

  // One transaction can activate one membership, once.
  const { data: used } = await admin.from("memberships").select("user_id").eq("payment_txid", hash).maybeSingle();
  if (used) {
    return used.user_id === user.id
      ? NextResponse.json({ success: true, alreadyActive: true })
      : NextResponse.json({ error: "This transaction was already used." }, { status: 409 });
  }

  const check = await verifySubscribeTx(hash, wallet);
  if ("reason" in check) {
    const pending = check.reason === "Transaction not found yet";
    return NextResponse.json({ error: check.reason, pending }, { status: pending ? 202 : 400 });
  }

  const now = new Date().toISOString();
  const { error } = await admin.from("memberships").upsert(
    {
      user_id: user.id,
      username: profile?.username || "pioneer",
      status: "active",
      last_paid_at: now,
      payment_txid: hash,
      updated_at: now,
    },
    { onConflict: "user_id" }
  );
  if (error) {
    console.error("Subscription membership upsert failed:", error.message);
    return NextResponse.json({ error: "Could not activate membership" }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
