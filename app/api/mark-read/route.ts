/**
 * POST /api/mark-read
 *
 * Marks the signed-in user's own messages or notifications as read.
 * Runs on the server so it works even if the database's row rules
 * would quietly block the update from the browser.
 *
 * Body:
 *   { kind: "messages", otherUserId: string }  → messages FROM otherUserId TO me
 *   { kind: "notifications" }                  → all my notifications
 *   { kind: "notifications", id: string }      → one of my notifications
 */
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getAuthenticatedUser, unauthorized } from "@/lib/apiAuth";

const UUID = /^[0-9a-f-]{36}$/i;

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return unauthorized();

  let body: any = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );

  if (body.kind === "messages") {
    if (typeof body.otherUserId !== "string" || !UUID.test(body.otherUserId)) {
      return NextResponse.json({ error: "Invalid otherUserId" }, { status: 400 });
    }
    const { error } = await admin
      .from("messages")
      .update({ read: true })
      .eq("receiver_id", user.id) // only ever my own received messages
      .eq("sender_id", body.otherUserId)
      .or("read.eq.false,read.is.null");
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (body.kind === "notifications") {
    let q = admin.from("notifications").update({ read: true }).eq("user_id", user.id).eq("read", false);
    if (body.id) {
      if (typeof body.id !== "string" || !UUID.test(body.id)) {
        return NextResponse.json({ error: "Invalid id" }, { status: 400 });
      }
      q = q.eq("id", body.id);
    }
    const { error } = await q;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown kind" }, { status: 400 });
}
