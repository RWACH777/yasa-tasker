"use client";

import { useEffect, useState } from "react";
import { TOAST_EVENT, ToastDetail } from "@/lib/toast";

interface Toast extends ToastDetail {
  id: number;
}

const STYLES: Record<ToastDetail["kind"], { border: string; icon: string }> = {
  success: { border: "rgba(74, 222, 128, 0.5)", icon: "✓" },
  error: { border: "rgba(248, 113, 113, 0.5)", icon: "!" },
  info: { border: "rgba(147, 197, 253, 0.5)", icon: "i" },
};

export default function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    let nextId = 0;
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent<ToastDetail>).detail;
      const id = ++nextId;
      setToasts((t) => [...t.slice(-2), { ...detail, id }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
    };
    window.addEventListener(TOAST_EVENT, onToast);
    return () => window.removeEventListener(TOAST_EVENT, onToast);
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2 w-[92%] max-w-sm pointer-events-none"
      style={{ top: "max(16px, env(safe-area-inset-top))" }}
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-start gap-3 rounded-2xl px-4 py-3 text-sm text-white shadow-lg"
          style={{
            background: "rgba(15, 23, 42, 0.85)",
            backdropFilter: "blur(16px)",
            WebkitBackdropFilter: "blur(16px)",
            border: `1px solid ${STYLES[t.kind].border}`,
          }}
          onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))}
        >
          <span
            className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold"
            style={{ border: `1px solid ${STYLES[t.kind].border}` }}
          >
            {STYLES[t.kind].icon}
          </span>
          <span className="leading-snug">{t.message}</span>
        </div>
      ))}
    </div>
  );
}
