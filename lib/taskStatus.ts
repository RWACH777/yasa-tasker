import { supabase } from "@/lib/supabaseClient";
import { tr } from "@/lib/i18n";

/**
 * One place that decides whether a task still accepts applications.
 * "open" is the only such status: once a freelancer is chosen the task is
 * "active", and once it is paid it is "completed".
 */
export const isTaskOpen = (status?: string | null) => status === "open";
export const isTaskCompleted = (status?: string | null) => status === "completed";

export const closedTaskMessage = (status?: string | null) =>
  isTaskCompleted(status)
    ? tr("This task is completed.")
    : tr("This task has already been given to a freelancer.");

/** Fresh status from the database; null if it couldn't be read. */
export async function fetchTaskStatus(taskId: string): Promise<string | null> {
  const { data } = await supabase.from("tasks").select("status").eq("id", taskId).maybeSingle();
  return data?.status ?? null;
}
