"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Store, ClipboardList, Search, MessageCircle } from "lucide-react";
import { tr, LanguageSwitch } from "@/lib/i18n";
import Tilt3D from "@/app/components/Tilt3D";
import { useIsAdmin } from "@/lib/useIsAdmin";

/**
 * YASA Business preview while the business marketplace is in development.
 * Admins only for now: everyone else is sent back to the app.
 */
const FEATURES = [
  { icon: Store, title: "Your business profile", text: "Logo, category, location and your Pi wallet to receive payments." },
  { icon: Search, title: "Be discovered", text: "Customers browse and search businesses, products and services." },
  { icon: ClipboardList, title: "Orders in real time", text: "Receive orders instantly and track them from pending to completed." },
  { icon: MessageCircle, title: "Talk to customers", text: "Chat to confirm details and send updates." },
];

export default function BusinessComingSoon() {
  const router = useRouter();
  const isAdmin = useIsAdmin();
  useEffect(() => { if (isAdmin === false) router.replace("/"); }, [isAdmin, router]);
  const goBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) router.back();
    else router.push("/");
  };

  if (!isAdmin) return <div className="legal-page min-h-screen w-full" />;

  return (
    <div className="legal-page min-h-screen w-full text-white overflow-hidden">
      <header className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
        <button onClick={goBack} className="back-btn" aria-label={tr("Back")}>
          <ChevronLeft size={18} className="-ml-1" /> {tr("Back")}
        </button>
        <LanguageSwitch />
      </header>

      <main className="max-w-2xl mx-auto px-4 pb-16">
        {/* 3D centrepiece */}
        <div className="biz-stage">
          <div className="biz-orbit" aria-hidden>
            <span><Store size={16} /></span>
            <span><ClipboardList size={16} /></span>
            <span><MessageCircle size={16} /></span>
            <span className="biz-pi">π</span>
          </div>
          <div className="biz-orb" aria-hidden />
        </div>

        <section className="text-center landing-enter">
          <span className="biz-badge">{tr("In development")}</span>
          <h1 className="text-4xl font-semibold tracking-tight mt-4">YASA Business</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-white/70 max-w-md mx-auto">
            {tr("A premium space for businesses and companies to sell their products and services to the Pi community — paid in Pi, in real time.")}
          </p>
        </section>

        <div className="grid gap-3 sm:grid-cols-2 mt-10">
          {FEATURES.map(({ icon: Icon, title, text }, i) => (
            <Tilt3D key={title} max={6} className="biz-card-scene">
              <div className="legal-card p-5 h-full biz-card" style={{ animationDelay: `${0.15 + i * 0.08}s` }}>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-white/10 border border-white/15 mb-3">
                  <Icon size={18} />
                </div>
                <h2 className="font-semibold">{tr(title)}</h2>
                <p className="text-sm text-white/60 mt-1 leading-relaxed">{tr(text)}</p>
              </div>
            </Tilt3D>
          ))}
        </div>

        <p className="text-center text-sm text-white/55 mt-10">
          {tr("We're building YASA Business right now. It will open here soon — thank you for your patience.")}
        </p>
      </main>
    </div>
  );
}
