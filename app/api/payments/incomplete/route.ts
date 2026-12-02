import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { completePiPaymentForUser } from "@/lib/piComplete";
import { PiApiError, piCancelPayment, piGetPayment, supabaseAdmin, upsertPiPayment } from "@/lib/piServer";

/**
 * POST /api/payments/incomplete  { paymentId }
 *
 * Called from Pi.authenticate's onIncompletePaymentFound callback. Pi will keep
 * handing this payment back (and refuse new createPayment calls) until the app
 * either completes it (if a txid exists) or cancels it.
 *
 *  - txid present            -> complete (runs normal side effects, idempotent)
 *  - approved, no txid       -> cancel; user never signed
 *  - not approved            -> cancel
 */
export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { paymentId } = await req.json().catch(() => ({}));
  if (typeof paymentId !== "string" || !paymentId) {
    return NextResponse.json({ error: "Missing paymentId" }, { status: 400 });
  }

  try {
    const payment = await piGetPayment(paymentId);

    const { data: profile } = await supabaseAdmin().from("profiles").select("pi_uid").eq("id", user.id).single();
    if (!profile?.pi_uid || profile.pi_uid !== payment.user_uid) {
      return NextResponse.json({ error: "Payment does not belong to this user" }, { status: 403 });
    }

    if (payment.status.developer_completed) {
      await upsertPiPayment(payment, { user_id: user.id, status: "completed" });
      return NextResponse.json({ success: true, action: "already_completed", paymentId });
    }

    const txid = payment.transaction?.txid;
    if (txid) {
      const r = await completePiPaymentForUser({ paymentId, txid, userId: user.id });
      return NextResponse.json({ ...r.body, action: "completed" }, { status: r.status });
    }

    // No on-chain transaction: nothing moved, safe to cancel.
    const cancelled = payment.status.cancelled ? payment : await piCancelPayment(paymentId);
    await upsertPiPayment(cancelled, { user_id: user.id, status: "cancelled" });
    return NextResponse.json({ success: true, action: "cancelled", paymentId });
  } catch (e: any) {
    if (e instanceof PiApiError) {
      console.error("Pi incomplete handling failed:", e.status, e.body);
      return NextResponse.json({ error: e.message, details: e.body }, { status: 502 });
    }
    console.error("Incomplete route error:", e);
    return NextResponse.json({ error: e?.message || "Failed" }, { status: 500 });
  }
}
