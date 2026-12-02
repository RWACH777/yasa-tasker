import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { PiApiError, piApprovePayment, piGetPayment, supabaseAdmin, upsertPiPayment } from "@/lib/piServer";

/**
 * POST /api/payments/approve  { paymentId }
 *
 * Called from onReadyForServerApproval. Idempotent: re-calling for an already
 * approved payment returns 200. Verifies the payment belongs to the caller and
 * that amount/metadata match what the app expects BEFORE approving.
 */
export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { paymentId } = await req.json().catch(() => ({}));
  if (typeof paymentId !== "string" || !paymentId) {
    return NextResponse.json({ error: "Missing paymentId" }, { status: 400 });
  }

  try {
    const admin = supabaseAdmin();

    // 1. Fetch the payment from Pi — never trust client-side amount/memo.
    const payment = await piGetPayment(paymentId);

    // 2. Payer must be the authenticated user.
    const { data: profile } = await admin.from("profiles").select("pi_uid").eq("id", user.id).single();
    if (!profile?.pi_uid || profile.pi_uid !== payment.user_uid) {
      return NextResponse.json({ error: "Payment does not belong to this user" }, { status: 403 });
    }

    if (payment.status.cancelled || payment.status.user_cancelled) {
      await upsertPiPayment(payment, { user_id: user.id, status: "cancelled" });
      return NextResponse.json({ error: "Payment was cancelled" }, { status: 409 });
    }

    // 3. Validate amount against what the app expects for this payment.
    const kind = payment.metadata?.membership_payment ? "membership" : "task";
    const taskId: string | null = payment.metadata?.task_id ?? null;
    const check = await expectedAmount(kind, taskId, user.id);
    if (check.ok === false) return NextResponse.json({ error: check.error }, { status: 400 });
    if (Math.abs(Number(payment.amount) - check.amount) > 1e-7) {
      return NextResponse.json(
        { error: `Amount mismatch: payment is ${payment.amount} π, expected ${check.amount} π` },
        { status: 400 }
      );
    }

    // 4. Idempotent approve.
    let approved = payment;
    if (!payment.status.developer_approved) {
      approved = await piApprovePayment(paymentId);
    }
    await upsertPiPayment(approved, { user_id: user.id, task_id: taskId, kind, status: "approved" });

    if (kind === "task" && taskId) {
      await admin.from("tasks").update({ status: "payment_pending" }).eq("id", taskId).eq("poster_id", user.id);
    }

    return NextResponse.json({ success: true, paymentId, alreadyApproved: payment.status.developer_approved });
  } catch (e: any) {
    if (e instanceof PiApiError) {
      console.error("Pi approve failed:", e.status, e.body);
      return NextResponse.json({ error: e.message, details: e.body }, { status: e.status === 404 ? 404 : 502 });
    }
    console.error("Approve route error:", e);
    return NextResponse.json({ error: e?.message || "Approval failed" }, { status: 500 });
  }
}

const MEMBERSHIP_PRICE_PI = 155;

async function expectedAmount(
  kind: "task" | "membership",
  taskId: string | null,
  userId: string
): Promise<{ ok: true; amount: number } | { ok: false; error: string }> {
  if (kind === "membership") return { ok: true, amount: MEMBERSHIP_PRICE_PI };
  if (!taskId) return { ok: false, error: "metadata.task_id is required for task payments" };
  const { data: task } = await supabaseAdmin()
    .from("tasks")
    .select("budget, poster_id, status")
    .eq("id", taskId)
    .single();
  if (!task) return { ok: false, error: "Task not found" };
  if (task.poster_id !== userId) return { ok: false, error: "Only the task poster can pay for this task" };
  if (task.status === "completed") return { ok: false, error: "Task is already paid" };
  return { ok: true, amount: Number(task.budget) };
}
