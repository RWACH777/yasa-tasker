import { supabase } from "@/lib/supabaseClient";

/** Event other screens listen to, so badges update immediately. */
export const COUNTS_CHANGED_EVENT = "yasa-counts-changed";

async function post(body: Record<string, unknown>) {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) return;
    await fetch("/api/mark-read", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify(body),
      keepalive: true, // still completes if the user is leaving the page
    });
    if (typeof window !== "undefined") window.dispatchEvent(new Event(COUNTS_CHANGED_EVENT));
  } catch (err) {
    console.error("mark-read failed", err);
  }
}

/** Mark every message the other user sent me as read. */
export const markConversationRead = (otherUserId: string) => post({ kind: "messages", otherUserId });

/** Mark all my notifications as read (or just one, when id is given). */
export const markNotificationsRead = (id?: string) => post({ kind: "notifications", ...(id ? { id } : {}) });
