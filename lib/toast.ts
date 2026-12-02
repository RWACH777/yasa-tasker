/**
 * Friendly in-page messages instead of browser alert() pop-ups.
 *
 *   notify("Saved!", "success")
 *   notify("Couldn't send your message. Please try again.", "error")
 *
 * Technical details go to the console for debugging, never to the user.
 */
export type ToastKind = "success" | "error" | "info";

export interface ToastDetail {
  message: string;
  kind: ToastKind;
}

export const TOAST_EVENT = "yasa-toast";

export function notify(message: string, kind: ToastKind = "info", debug?: unknown) {
  if (debug !== undefined) console.error("[YASA]", message, debug);
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ToastDetail>(TOAST_EVENT, { detail: { message, kind } }));
}
