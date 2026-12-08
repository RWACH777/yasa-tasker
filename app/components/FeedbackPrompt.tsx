"use client";

import { tr } from "@/lib/i18n";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { notify } from "@/lib/toast";
import { FEEDBACK_EVENT, FeedbackRequest, markFeedbackDone } from "@/lib/feedback";

const EXPERIENCE = [
  { value: 1, label: "Very poor" },
  { value: 2, label: "Poor" },
  { value: 3, label: "Okay" },
  { value: 4, label: "Good" },
  { value: 5, label: "Excellent" },
];
const WENT_WELL = ["Easy to use", "Good communication", "Quality of work", "Fast and on time", "Smooth payment", "Found the right person"];
const RECOMMEND = [
  { value: "yes", label: "Yes" },
  { value: "maybe", label: "Maybe" },
  { value: "no", label: "No" },
];

export default function FeedbackPrompt() {
  const [open, setOpen] = useState(false);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [experience, setExperience] = useState<number | null>(null);
  const [wentWell, setWentWell] = useState<string[]>([]);
  const [improve, setImprove] = useState("");
  const [recommend, setRecommend] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const onAsk = (e: Event) => {
      const detail = (e as CustomEvent<FeedbackRequest>).detail;
      setTaskId(detail?.taskId ?? null);
      setExperience(null);
      setWentWell([]);
      setImprove("");
      setRecommend(null);
      setOpen(true);
    };
    window.addEventListener(FEEDBACK_EVENT, onAsk);
    return () => window.removeEventListener(FEEDBACK_EVENT, onAsk);
  }, []);

  if (!open) return null;

  const close = () => {
    markFeedbackDone(taskId);
    setOpen(false);
  };

  const toggle = (item: string) =>
    setWentWell((cur) => (cur.includes(item) ? cur.filter((x) => x !== item) : [...cur, item]));

  const canSend = !!experience || wentWell.length > 0 || improve.trim().length > 0 || !!recommend;

  const send = async () => {
    if (!canSend || sending) return;
    setSending(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        notify(tr("Please sign in again to send feedback."), "error");
        return;
      }
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ taskId, experience, wentWell, improve, recommend }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(json.error || "We couldn't send your feedback. Please try again.", "error");
        return;
      }
      notify(tr("Thank you! Your feedback helps us make YASA better."), "success");
      close();
    } catch (err) {
      notify(tr("We couldn't send your feedback. Please try again."), "error", err);
    } finally {
      setSending(false);
    }
  };

  const pill = (active: boolean) =>
    `px-3 py-1.5 rounded-full text-xs border transition ${
      active ? "bg-white text-black border-white" : "border-white/25 text-white/80 hover:bg-white/10"
    }`;

  return (
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-labelledby="feedback-title">
      <div className="w-full max-w-md glass-modal p-5 max-h-[90vh] overflow-y-auto text-white">
        <div className="flex items-start justify-between gap-3 mb-1">
          <h2 id="feedback-title" className="text-lg font-semibold">{tr("How was your experience?")}</h2>
          <button onClick={close} className="icon-btn shrink-0" aria-label={tr("Close")} title={tr("Close")}>
            <X size={18} />
          </button>
        </div>
        <p className="text-xs text-white/60 mb-5">
          A few quick questions. Your answers go only to the YASA team.{" "}
          <a href="/privacy" className="underline underline-offset-2 text-white/75">{tr("Privacy Policy")}</a>
        </p>

        {/* 1. Overall */}
        <p className="text-sm font-medium mb-2">{tr("Overall, how was using YASA for this task?")}</p>
        <div className="grid grid-cols-5 gap-1.5 mb-5">
          {EXPERIENCE.map((o) => (
            <button
              key={o.value}
              onClick={() => setExperience(o.value)}
              className={`rounded-xl border py-2 text-center transition ${
                experience === o.value ? "bg-white text-black border-white" : "border-white/20 text-white/80 hover:bg-white/10"
              }`}
            >
              <span className="block text-base font-semibold">{o.value}</span>
              <span className="block text-[10px] leading-tight">{tr(o.label)}</span>
            </button>
          ))}
        </div>

        {/* 2. Went well */}
        <p className="text-sm font-medium mb-2">What went well? <span className="text-white/50 font-normal">(pick any)</span></p>
        <div className="flex flex-wrap gap-2 mb-5">
          {WENT_WELL.map((w) => (
            <button key={w} onClick={() => toggle(w)} className={pill(wentWell.includes(w))}>
              {tr(w)}
            </button>
          ))}
        </div>

        {/* 3. Improve */}
        <p className="text-sm font-medium mb-2">{tr("What can we improve?")}</p>
        <textarea
          value={improve}
          onChange={(e) => setImprove(e.target.value.slice(0, 1500))}
          rows={3}
          placeholder={tr("Tell us anything that was confusing, slow or missing…")}
          className="w-full glass-input px-3 py-2 text-sm mb-5 resize-none"
        />

        {/* 4. Recommend */}
        <p className="text-sm font-medium mb-2">{tr("Would you recommend YASA to a friend?")}</p>
        <div className="flex gap-2 mb-6">
          {RECOMMEND.map((r) => (
            <button key={r.value} onClick={() => setRecommend(r.value)} className={`${pill(recommend === r.value)} flex-1 py-2`}>
              {tr(r.label)}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <button onClick={close} className="chat-action flex-1 justify-center">
            Skip
          </button>
          <button onClick={send} disabled={!canSend || sending} className="chat-action chat-action-primary flex-1 justify-center disabled:opacity-40">
            {sending ? tr("Sending…") : tr("Send feedback")}
          </button>
        </div>
      </div>
    </div>
  );
}
