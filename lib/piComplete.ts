/**
 * lib/piComplete.ts
 * Shared completion logic used by /api/payments/complete and
 * /api/payments/incomplete. Server only.
 */
import { PiApiError, piCompletePayment, piGetPayment, supabaseAdmin, upsertPiPayment } from "./piServer";

export async function completePiPaymentForUser(args: {
  paymentId: string;
  txid: string;
  userId: string;
}): Promise<{ status: number; body: any }> {
  const { paymentId, txid, userId } = args;
  const admin = supabaseAdmin();

  try {
    const payment = await piGetPayment(paymentId);

    const { data: profile } = await admin.from("profiles").select("pi_uid").eq("id", userId).single();
    if (!profile?.pi_uid || profile.pi_uid !== payment.user_uid) {
      return { status: 403, body: { error: "Payment does not belong to this user" } };
    }

    if (payment.transaction?.txid && payment.transaction.txid !== txid) {
      return { status: 400, body: { error: "txid does not match the payment's transaction" } };
    }

    const kind = payment.metadata?.membership_payment ? "membership" : "task";
    const taskId: string | null = payment.metadata?.task_id ?? null;

    // Idempotency: if Pi already has it completed, make sure our side effects ran and return 200.
    let completed = payment;
    if (!payment.status.developer_completed) {
      if (!payment.status.developer_approved) {
        return { status: 409, body: { error: "Payment has not been approved yet" } };
      }
      completed = await piCompletePayment(paymentId, txid);
    }

    await upsertPiPayment(completed, { user_id: userId, task_id: taskId, kind, status: "completed" });
    await applySideEffects({ kind, taskId, userId, txid, amount: Number(completed.amount) });

    return {
      status: 200,
      body: { success: true, paymentId, txid, alreadyCompleted: payment.status.developer_completed },
    };
  } catch (e: any) {
    if (e instanceof PiApiError) {
      console.error("Pi complete failed:", e.status, e.body);
      await admin
        .from("pi_payments")
        .update({ status: "failed", error_message: e.message, updated_at: new Date().toISOString() })
        .eq("payment_id", paymentId);
      return { status: e.status === 404 ? 404 : 502, body: { error: e.message, details: e.body } };
    }
    console.error("Complete error:", e);
    return { status: 500, body: { error: e?.message || "Completion failed" } };
  }
}

/** Business side effects. Every write here is a conditional update so re-runs are no-ops. */
async function applySideEffects(a: { kind: string; taskId: string | null; userId: string; txid: string; amount: number }) {
  const admin = supabaseAdmin();
  const now = new Date().toISOString();

  if (a.kind === "membership") {
    await admin
      .from("memberships")
      .update({ payment_txid: a.txid, status: "pending_review", updated_at: now })
      .eq("user_id", a.userId)
      .neq("status", "active_paid");
    return;
  }

  if (a.kind === "task" && a.taskId) {
    const { data: task } = await admin
      .from("tasks")
      .update({ status: "completed", payment_status: "completed", payment_txid: a.txid, payment_completed_at: now })
      .eq("id", a.taskId)
      .eq("poster_id", a.userId)
      .is("payment_txid", null) // only the first completion flips it
      .select("id, assignee_id, budget, title")
      .maybeSingle();

    if (task) {
      // Insert, not upsert: the unique index is partial, so ON CONFLICT is rejected.
      const { error: ledgerError } = await admin.from("payment_ledger").insert(
        {
          task_id: task.id,
          tasker_id: a.userId,
          freelancer_id: task.assignee_id,
          amount_pi: a.amount,
          currency: "PI",
          payment_status: "payment_sent",
          transaction_reference: a.txid,
          confirmed_by_tasker: true,
          updated_at: now,
        }
      );
      if (ledgerError && ledgerError.code !== "23505") {
        console.error("payment_ledger insert failed:", ledgerError);
      }
    }
  }
}
