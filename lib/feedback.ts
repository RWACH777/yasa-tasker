/**
 * Ask the user for feedback after they rate a task.
 *
 *   askForFeedback(taskId)
 *
 * The questionnaire (app/components/FeedbackPrompt.tsx) is mounted once in the
 * root layout, so it still shows if the page navigates right after rating.
 */
export const FEEDBACK_EVENT = "yasa-feedback";

export interface FeedbackRequest {
  taskId: string | null;
}

export function askForFeedback(taskId?: string | null) {
  if (typeof window === "undefined") return;
  const key = `yasa-feedback-${taskId || "general"}`;
  try {
    if (localStorage.getItem(key)) return; // already answered or skipped for this task
  } catch {}
  // Small delay so the "thanks for rating" message shows first
  setTimeout(() => {
    window.dispatchEvent(new CustomEvent<FeedbackRequest>(FEEDBACK_EVENT, { detail: { taskId: taskId || null } }));
  }, 900);
}

export function markFeedbackDone(taskId: string | null) {
  try {
    localStorage.setItem(`yasa-feedback-${taskId || "general"}`, "1");
  } catch {}
}
