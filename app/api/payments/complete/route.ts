import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { completePiPaymentForUser } from "@/lib/piComplete";

/**
 * POST /api/payments/complete  { paymentId, txid }
 *
 * Called from onReadyForServerCompletion. Idempotent: an already-completed
 * payment returns 200 without re-running side effects.
 */
export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { paymentId, txid } = await req.json().catch(() => ({}));
  if (typeof paymentId !== "string" || !paymentId || typeof txid !== "string" || !txid) {
    return NextResponse.json({ error: "Missing paymentId or txid" }, { status: 400 });
  }

  const result = await completePiPaymentForUser({ paymentId, txid, userId: user.id });
  return NextResponse.json(result.body, { status: result.status });
}
