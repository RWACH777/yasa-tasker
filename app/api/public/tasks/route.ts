/**
 * GET /api/public/tasks
 *
 * Read-only list of OPEN tasks for visitors who are not signed in (PiNet,
 * regular browsers). Returns only listing fields: no poster id, username,
 * wallet or exact location. Limited to the 30 newest open tasks.
 */
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/piServer";

export const dynamic = "force-dynamic";

export async function GET() {
  // Hide tasks whose deadline has passed (start of today, UTC) so the list stays fresh.
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabaseAdmin()
    .from("tasks")
    .select("id, title, description, category, budget, deadline, created_at, is_remote, location_country")
    .eq("status", "open")
    .or(`deadline.is.null,deadline.gte.${today}`)
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    return NextResponse.json({ error: "Could not load tasks" }, { status: 500 });
  }

  const tasks = (data ?? []).map((t: any) => ({
    id: t.id,
    title: String(t.title ?? "").slice(0, 120),
    description: String(t.description ?? "").slice(0, 280),
    category: t.category ?? "other",
    budget: Number(t.budget) || 0,
    deadline: t.deadline ?? null,
    created_at: t.created_at,
    remote: t.is_remote !== false,
    country: t.is_remote === false ? t.location_country ?? null : null,
  }));

  return NextResponse.json({ tasks });
}
