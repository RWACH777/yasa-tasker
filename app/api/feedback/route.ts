/**
 * POST /api/feedback
 *
 * Short questionnaire shown after a user rates a task. Saves the answers
 * (service role, feedback table) and emails them to the YASA team.
 *
 * Env:
 *   RESEND_API_KEY        – API key from resend.com (email sending)
 *   FEEDBACK_TO_EMAIL     – where feedback is delivered (your team inbox)
 *   FEEDBACK_FROM_EMAIL   – optional sender, e.g. "YASA Tasker <feedback@yourdomain>"
 *                           (defaults to Resend's test sender)
 */
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { supabaseAdmin } from "@/lib/piServer";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WENT_WELL = ["Easy to use", "Good communication", "Quality of work", "Fast and on time", "Smooth payment", "Found the right person"];
const RECOMMEND = ["yes", "maybe", "no"];
const EXPERIENCE_LABEL = ["", "Very poor", "Poor", "Okay", "Good", "Excellent"];

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const body = await req.json().catch(() => ({} as any));

  // --- validate (never trust the browser) ---
  const taskId = typeof body.taskId === "string" && UUID.test(body.taskId) ? body.taskId : null;
  const experience = Number.isInteger(body.experience) && body.experience >= 1 && body.experience <= 5 ? body.experience : null;
  const wentWell: string[] = Array.isArray(body.wentWell)
    ? body.wentWell.filter((x: unknown) => typeof x === "string" && WENT_WELL.includes(x)).slice(0, WENT_WELL.length)
    : [];
  const improve = typeof body.improve === "string" ? body.improve.trim().slice(0, 1500) : "";
  const recommend = typeof body.recommend === "string" && RECOMMEND.includes(body.recommend) ? body.recommend : null;

  if (!experience && !improve && wentWell.length === 0 && !recommend) {
    return NextResponse.json({ error: "Please answer at least one question." }, { status: 400 });
  }

  const admin = supabaseAdmin();

  // --- context from the database, not from the browser ---
  const { data: profile } = await admin
    .from("profiles")
    .select("username, freelancer_username")
    .eq("id", user.id)
    .maybeSingle();

  let taskTitle: string | null = null;
  let role: "tasker" | "freelancer" | null = null;
  if (taskId) {
    const { data: task } = await admin
      .from("tasks")
      .select("title, poster_id, assignee_id")
      .eq("id", taskId)
      .maybeSingle();
    // Only accept task feedback from people who were part of that task
    if (!task || (task.poster_id !== user.id && task.assignee_id !== user.id)) {
      return NextResponse.json({ error: "We couldn't match this feedback to your task." }, { status: 403 });
    }
    taskTitle = task.title;
    role = task.poster_id === user.id ? "tasker" : "freelancer";
  }

  // --- save ---
  let saved = false;
  let duplicate = false;
  const { data: row, error: insertErr } = await admin
    .from("feedback")
    .insert({ user_id: user.id, task_id: taskId, role, experience, went_well: wentWell, improve: improve || null, recommend })
    .select("id")
    .maybeSingle();
  if (insertErr) {
    if (insertErr.code === "23505") duplicate = true;
    else console.error("feedback insert failed:", insertErr.message);
  } else {
    saved = true;
  }
  if (duplicate) {
    return NextResponse.json({ success: true, alreadySent: true });
  }

  // --- email the team ---
  let emailed = false;
  const apiKey = process.env.RESEND_API_KEY;
  // FEEDBACKEMAIL is accepted too (some keyboards insert look-alike underscores)
  const to = process.env.FEEDBACK_TO_EMAIL || process.env.FEEDBACKEMAIL;
  if (apiKey && to) {
    const name = profile?.freelancer_username || profile?.username || "A user";
    const rows: [string, string][] = [
      ["From", `${name}${role ? ` (${role})` : ""}`],
      ["Task", taskTitle || "—"],
      ["Overall experience", experience ? `${experience}/5 · ${EXPERIENCE_LABEL[experience]}` : "—"],
      ["What went well", wentWell.length ? wentWell.join(", ") : "—"],
      ["Would recommend YASA", recommend ? recommend[0].toUpperCase() + recommend.slice(1) : "—"],
      ["What we can improve", improve || "—"],
    ];
    const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#111">
      <h2 style="margin:0 0 12px">New YASA Tasker feedback</h2>
      <table cellpadding="6" style="border-collapse:collapse">
        ${rows.map(([k, v]) => `<tr><td style="color:#555;vertical-align:top;white-space:nowrap"><b>${esc(k)}</b></td><td style="white-space:pre-wrap">${esc(v)}</td></tr>`).join("")}
      </table></div>`;
    const text = rows.map(([k, v]) => `${k}: ${v}`).join("\n");

    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.FEEDBACK_FROM_EMAIL || "YASA Tasker <onboarding@resend.dev>",
          to: to.split(",").map((s) => s.trim()).filter(Boolean),
          subject: `YASA feedback${experience ? ` · ${experience}/5` : ""}${taskTitle ? ` · ${taskTitle.slice(0, 60)}` : ""}`,
          html,
          text,
        }),
      });
      emailed = r.ok;
      if (!r.ok) console.error("feedback email failed:", r.status, await r.text().catch(() => ""));
    } catch (e: any) {
      console.error("feedback email error:", e?.message);
    }
    if (emailed && row?.id) {
      await admin.from("feedback").update({ emailed: true }).eq("id", row.id);
    }
  }

  if (!saved && !emailed) {
    return NextResponse.json({ error: "We couldn't send your feedback right now. Please try again later." }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}
