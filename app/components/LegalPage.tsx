"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ChevronLeft, Mail } from "lucide-react";
import { tr, getLang, LanguageSwitch } from "@/lib/i18n";

export const SUPPORT_EMAIL = "yasatasker777@gmail.com";
export const LEGAL_UPDATED = () => (getLang() === "fr" ? "6 décembre 2026" : "6 December 2026");

export interface LegalSection {
  id: string;
  title: string;
  body: React.ReactNode;
}

export default function LegalPage({
  active,
  title,
  intro,
  sections,
}: {
  active: "privacy" | "terms";
  title: string;
  intro: React.ReactNode;
  sections: LegalSection[];
}) {
  const router = useRouter();
  const goBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) router.back();
    else router.push("/");
  };

  return (
    <div className="legal-page min-h-screen w-full text-white">
      {/* Header */}
      <header className="sticky top-0 z-20 legal-header">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center gap-3">
          <button onClick={goBack} className="back-btn" aria-label={tr("Back")}>
            <ChevronLeft size={18} className="-ml-1" /> {tr("Back")}
          </button>
          <div className="ml-auto flex items-center gap-3">
            <LanguageSwitch />
            <Image src="/yasa-logo-2.png" alt="" width={26} height={26} className="rounded-full" />
            <span className="hidden sm:inline text-sm font-semibold tracking-wide">YASA Tasker</span>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pb-16">
        {/* Switch between the two documents */}
        <div className="legal-tabs mt-6" role="tablist">
          <Link href="/privacy" role="tab" aria-selected={active === "privacy"} className={active === "privacy" ? "is-active" : ""}>
            {tr("Privacy Policy")}
          </Link>
          <Link href="/terms" role="tab" aria-selected={active === "terms"} className={active === "terms" ? "is-active" : ""}>
            {tr("Terms of Use")}
          </Link>
        </div>

        {/* Title */}
        <section className="pt-8 pb-6">
          <p className="text-[11px] uppercase tracking-[0.22em] text-white/45 mb-2">{tr("Last updated")} · {LEGAL_UPDATED()}</p>
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          <div className="mt-3 text-[15px] leading-relaxed text-white/70">{intro}</div>
        </section>

        {/* Contents */}
        <nav className="legal-card p-4 mb-6" aria-label={tr("Contents")}>
          <p className="text-xs uppercase tracking-[0.18em] text-white/45 mb-3">{tr("Contents")}</p>
          <ol className="grid gap-1.5 sm:grid-cols-2">
            {sections.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="legal-toc-link">
                  <span className="legal-num">{String(i + 1).padStart(2, "0")}</span>
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {/* Sections */}
        <div className="flex flex-col gap-4">
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className="legal-card p-5 scroll-mt-20">
              <h2 className="flex items-baseline gap-3 text-lg font-semibold mb-3">
                <span className="legal-num">{String(i + 1).padStart(2, "0")}</span>
                {s.title}
              </h2>
              <div className="legal-body">{s.body}</div>
            </section>
          ))}
        </div>

        {/* Contact */}
        <section id="contact" className="legal-contact mt-6 p-6 text-center scroll-mt-20">
          <div className="mx-auto mb-3 w-11 h-11 rounded-full flex items-center justify-center bg-white/10 border border-white/20">
            <Mail size={20} />
          </div>
          <h2 className="text-lg font-semibold">{tr("Questions or need help?")}</h2>
          <p className="text-sm text-white/65 mt-1 mb-4">
            {tr("Our team reads every message. We usually reply within 2 working days.")}
          </p>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="legal-mail-btn">
            {SUPPORT_EMAIL}
          </a>
        </section>

        <p className="text-center text-xs text-white/35 mt-8">© {new Date().getFullYear()} YASA Tasker</p>
      </main>
    </div>
  );
}
