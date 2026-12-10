"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Search, Clock, Globe2, MapPin, ShieldCheck, MessageCircle, Star } from "lucide-react";
import { tr, LanguageSwitch, locale } from "@/lib/i18n";
import Tilt3D from "@/app/components/Tilt3D";

/**
 * Public, read-only view of open tasks. Works without signing in, so visitors
 * on PiNet or a normal browser can see what YASA offers before using Pi to log in.
 */
interface PublicTask {
  id: string;
  title: string;
  description: string;
  category: string;
  budget: number;
  deadline: string | null;
  created_at: string;
  remote: boolean;
  country: string | null;
}

const CATEGORIES = ["all", "design", "writing", "development", "marketing", "translation", "other"];
const CATEGORY_LABEL: Record<string, string> = {
  all: "All", design: "Design", writing: "Writing", development: "Development",
  marketing: "Marketing", translation: "Translation", other: "Other",
};

function timeAgo(iso: string) {
  const mins = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return tr("{n} min ago", { n: mins });
  const hours = Math.round(mins / 60);
  if (hours < 24) return tr("{n} h ago", { n: hours });
  return tr("{n} d ago", { n: Math.round(hours / 24) });
}

export default function ExplorePage() {
  const router = useRouter();
  const [tasks, setTasks] = useState<PublicTask[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    fetch("/api/public/tasks")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setTasks(d.tasks ?? []))
      .catch(() => { setFailed(true); setTasks([]); });
  }, []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (tasks ?? []).filter(
      (t) =>
        (category === "all" || t.category === category) &&
        (!q || t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q))
    );
  }, [tasks, category, query]);

  const goBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) router.back();
    else router.push("/");
  };

  return (
    <div className="legal-page min-h-screen w-full text-white">
      <header className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
        <button onClick={goBack} className="back-btn" aria-label={tr("Back")}>
          <ChevronLeft size={18} className="-ml-1" /> {tr("Back")}
        </button>
        <LanguageSwitch />
      </header>

      <main className="max-w-3xl mx-auto px-4 pb-28">
        <section className="text-center landing-enter pt-2">
          <span className="biz-badge">{tr("Live on YASA")}</span>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight mt-4">{tr("Explore open tasks")}</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-white/70 max-w-lg mx-auto">
            {tr("Real work posted by the Pi community. Sign in with Pi to apply, chat with the poster and get paid in Pi.")}
          </p>
        </section>

        {/* How it works */}
        <div className="grid grid-cols-3 gap-2 mt-8 text-center">
          {[
            { icon: Search, label: "Find a task" },
            { icon: MessageCircle, label: "Agree in chat" },
            { icon: Star, label: "Get paid in Pi" },
          ].map(({ icon: Icon, label }) => (
            <div key={label} className="legal-card p-3 flex flex-col items-center gap-2">
              <Icon size={18} aria-hidden />
              <span className="text-xs sm:text-sm text-white/80">{tr(label)}</span>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="mt-8 space-y-3">
          <label className="relative block">
            <span className="sr-only">{tr("Search tasks")}</span>
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr("Search tasks")}
              className="w-full rounded-xl bg-white/5 border border-white/15 pl-9 pr-3 py-2.5 text-sm outline-none focus:border-white/40"
            />
          </label>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" role="tablist" aria-label={tr("Category")}>
            {CATEGORIES.map((c) => (
              <button
                key={c}
                role="tab"
                aria-selected={category === c}
                onClick={() => setCategory(c)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-sm border transition ${
                  category === c ? "bg-white text-gray-900 border-white" : "bg-white/5 border-white/15 text-white/80 hover:bg-white/10"
                }`}
              >
                {tr(CATEGORY_LABEL[c])}
              </button>
            ))}
          </div>
        </div>

        {/* Tasks */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2" aria-live="polite" aria-busy={tasks === null}>
          {tasks === null &&
            [0, 1, 2, 3].map((i) => <div key={i} className="legal-card h-36 animate-pulse" />)}

          {tasks !== null && shown.length === 0 && (
            <div className="legal-card p-6 text-center sm:col-span-2 text-white/70">
              {failed ? tr("We couldn't load tasks right now. Please try again in a moment.") : (tasks.length === 0 ? tr("No open tasks right now. Sign in with Pi and post the first one.") : tr("No open tasks match your search yet."))}
            </div>
          )}

          {shown.map((t, i) => (
            <Tilt3D key={t.id} max={5} className="biz-card-scene">
              <article className="legal-card p-4 h-full flex flex-col biz-card" style={{ animationDelay: `${Math.min(i, 8) * 0.05}s` }}>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-semibold leading-snug">{t.title}</h2>
                  <span className="shrink-0 rounded-full bg-amber-300/15 border border-amber-300/30 text-amber-200 text-sm font-semibold px-2.5 py-0.5">
                    {t.budget.toLocaleString(locale())} π
                  </span>
                </div>
                <p className="text-sm text-white/60 mt-2 line-clamp-3 flex-1">{t.description}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3 text-xs text-white/50">
                  <span className="rounded-md bg-white/10 px-2 py-0.5 text-white/70">{tr(CATEGORY_LABEL[t.category] ?? "Other")}</span>
                  <span className="inline-flex items-center gap-1">
                    {t.remote ? <Globe2 size={12} aria-hidden /> : <MapPin size={12} aria-hidden />}
                    {t.remote ? tr("Remote") : t.country ?? tr("On site")}
                  </span>
                  <span className="inline-flex items-center gap-1"><Clock size={12} aria-hidden />{timeAgo(t.created_at)}</span>
                </div>
              </article>
            </Tilt3D>
          ))}
        </div>

        <p className="flex items-center justify-center gap-2 text-xs text-white/45 mt-8">
          <ShieldCheck size={14} aria-hidden /> {tr("Poster identities stay private until you sign in.")}
        </p>
      </main>

      {/* Sticky call to action */}
      <div className="fixed bottom-0 inset-x-0 p-4 bg-gradient-to-t from-black/80 to-transparent" style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom, 0px))" }}>
        <button onClick={() => router.push("/")} className="glass-button w-full max-w-md mx-auto block py-3 font-semibold">
          {tr("Sign in with Pi to apply")}
        </button>
      </div>
    </div>
  );
}
