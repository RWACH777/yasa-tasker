import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { decryptWallet } from "@/lib/walletEncryption";
import { getAuthenticatedUser } from "@/lib/apiAuth";

const PI_HORIZON_URL = "https://api.mainnet.minepi.com";

function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}

async function resolveRecipientWallet(
  taskId: string
): Promise<{ wallet: string | null; freelancerId: string | null }> {
  const admin = getAdminClient();

  const { data: task } = await admin
    .from("tasks")
    .select("assignee_id")
    .eq("id", taskId)
    .single();

  if (!task?.assignee_id) return { wallet: null, freelancerId: null };

  const { data: profile } = await admin
    .from("profiles")
    .select("id, user_wallet_address, wallet_address")
    .eq("id", task.assignee_id)
    .single();

  if (!profile) return { wallet: null, freelancerId: null };

  let wallet: string | null = null;
  if (profile.user_wallet_address) {
    try { wallet = decryptWallet(profile.user_wallet_address); } catch (_) {}
  } else if (profile.wallet_address) {
    wallet = profile.wallet_address;
  }

  return { wallet, freelancerId: profile.id };
}

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { txid, taskId } = await req.json();

    if (!txid || typeof txid !== "string" || !taskId || typeof taskId !== "string") {
      return NextResponse.json(
        { error: "Missing transaction ID or task ID." },
        { status: 400 }
      );
    }

    // A Pi transaction id is a 64-character hex hash.
    if (!/^[a-fA-F0-9]{64}$/.test(txid.trim())) {
      return NextResponse.json({ error: "That doesn't look like a valid transaction ID. Please copy it again from your wallet." }, { status: 400 });
    }

    // Recipient + amount come from the task, never from the client.
    const admin = getAdminClient();
    const { data: task } = await admin
      .from("tasks")
      .select("id, poster_id, budget, payment_txid, status, created_at")
      .eq("id", taskId)
      .single();
    if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });
    if (task.poster_id !== user.id) return NextResponse.json({ error: "Only the task poster can submit payment" }, { status: 403 });
    if (task.payment_txid) return NextResponse.json({ error: "This task already has a verified payment" }, { status: 409 });

    // A txid can only ever be consumed once across all tasks.
    const { data: used } = await admin.from("tasks").select("id").eq("payment_txid", txid.trim()).maybeSingle();
    if (used) return NextResponse.json({ error: "This transaction ID has already been used for another task" }, { status: 409 });

    const expectedAmount = Number(task.budget);
    const { wallet: recipientWallet, freelancerId } = await resolveRecipientWallet(taskId);

    if (!recipientWallet) {
      return NextResponse.json(
        { error: "Freelancer has not saved a wallet address yet. Ask them to add it in their YASA Tasker profile under Payment Information." },
        { status: 400 }
      );
    }

    // Step 1: Fetch transaction from Pi blockchain (Horizon API)
    const txRes = await fetch(`${PI_HORIZON_URL}/transactions/${txid.trim()}`, {
      headers: { Accept: "application/json" },
    });

    if (!txRes.ok) {
      if (txRes.status === 404) {
        return NextResponse.json(
          { error: "Transaction not found on the Pi blockchain. Please double-check the transaction ID." },
          { status: 400 }
        );
      }
      return NextResponse.json(
        { error: "Failed to reach the Pi blockchain. Please try again in a moment." },
        { status: 502 }
      );
    }

    const txData = await txRes.json();

    if (!txData.successful) {
      return NextResponse.json(
        { error: "This transaction was not successful on the Pi blockchain." },
        { status: 400 }
      );
    }

    // A payment made before this task existed can't be for this task.
    if (task.created_at && txData.created_at && new Date(txData.created_at) < new Date(task.created_at)) {
      return NextResponse.json(
        { error: "This transaction was made before the task was created, so it can't be used as payment for it." },
        { status: 400 }
      );
    }

    // Step 2: Fetch operations to verify recipient and amount
    const opsRes = await fetch(
      `${PI_HORIZON_URL}/transactions/${txid.trim()}/operations`,
      { headers: { Accept: "application/json" } }
    );

    if (!opsRes.ok) {
      return NextResponse.json(
        { error: "Failed to fetch transaction details from Pi blockchain." },
        { status: 502 }
      );
    }

    const opsData = await opsRes.json();
    const operations: any[] = opsData._embedded?.records || [];

    // Step 3: Find a native Pi payment operation to the expected recipient
    const paymentOp = operations.find(
      (op: any) =>
        op.type === "payment" &&
        op.to === recipientWallet &&
        op.asset_type === "native"
    );

    if (!paymentOp) {
      return NextResponse.json(
        {
          error: `No Pi payment to the freelancer's wallet found in this transaction. Make sure you sent Pi to the correct wallet address.`,
        },
        { status: 400 }
      );
    }

    // Step 4: Verify amount (allow 1% tolerance for rounding)
    const paidAmount = parseFloat(paymentOp.amount);
    const requiredAmount = parseFloat(String(expectedAmount || 0));

    if (requiredAmount > 0 && paidAmount < requiredAmount * 0.99) {
      return NextResponse.json(
        {
          error: `Payment amount (${paidAmount.toFixed(4)} π) is less than the agreed task budget (${requiredAmount.toFixed(4)} π).`,
        },
        { status: 400 }
      );
    }

    // Persist server-side, conditionally (idempotent). The client no longer writes tasks/transactions.
    const now = new Date().toISOString();
    const { data: updated, error: updateError } = await admin
      .from("tasks")
      .update({ status: "completed", payment_status: "completed", payment_txid: txData.hash, payment_completed_at: now })
      .eq("id", taskId)
      .is("payment_txid", null)
      .select("id")
      .maybeSingle();

    if (updateError) {
      console.error("verify-txid: could not complete task", taskId, updateError);
      return NextResponse.json(
        { error: "Your payment was found, but we couldn't close the task. Please try again with the same transaction ID." },
        { status: 500 }
      );
    }

    if (updated) {
      // Plain insert: the unique index on transaction_reference is partial, so
      // Postgres rejects ON CONFLICT on it and the row was never saved.
      const { error: ledgerError } = await admin.from("payment_ledger").insert(
        {
          task_id: taskId,
          tasker_id: user.id,
          freelancer_id: freelancerId,
          amount_pi: paidAmount,
          currency: "PI",
          payment_status: "payment_sent",
          transaction_reference: txData.hash,
          confirmed_by_tasker: true,
          updated_at: now,
        }
      );
      if (ledgerError && ledgerError.code !== "23505") {
        console.error("payment_ledger insert failed:", ledgerError);
      }
    }

    return NextResponse.json({
      verified: true,
      paidAmount,
      recipient: paymentOp.to,
      txid: txData.hash,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "We couldn't verify this payment right now. Please try again." },
      { status: 500 }
    );
  }
}
