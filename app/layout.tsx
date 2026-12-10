"use client";

import "./globals.css";
import { UserProvider, useUser } from "@/context/UserContext";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Script from "next/script";
import Toaster from "@/app/components/Toaster";
import FeedbackPrompt from "@/app/components/FeedbackPrompt";
import { LanguageProvider, tr } from "@/lib/i18n";

// --- Auth wrapper to protect routes ---
function AuthWrapper({ children }: { children: React.ReactNode }) {
  const { user } = useUser();
  const router = useRouter();
  const pathname = usePathname();
  const [loaded, setLoaded] = useState(false);

  // Small delay to ensure user state loads from context
  useEffect(() => {
    const timer = setTimeout(() => setLoaded(true), 200);
    return () => clearTimeout(timer);
  }, []);

  // Track the real visible height (phones: excludes browser bars and system navigation)
  useEffect(() => {
    const setHeight = () => {
      const h = window.visualViewport?.height ?? window.innerHeight;
      document.documentElement.style.setProperty("--app-height", `${Math.round(h)}px`);
    };
    setHeight();
    window.addEventListener("resize", setHeight);
    window.visualViewport?.addEventListener("resize", setHeight);
    return () => {
      window.removeEventListener("resize", setHeight);
      window.visualViewport?.removeEventListener("resize", setHeight);
    };
  }, []);

  // ✅ Only redirect if trying to access protected pages (like /dashboard)
useEffect(() => {
  const protectedPaths = ["/dashboard"];
  
}, [user, loaded, pathname, router]);
  
  if (!loaded) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-950 text-gray-300">
        {tr("Loading...")}
      </div>
    );
  }

  return <>{children}</>;
}

// --- Root layout ---
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <title>YASA Tasker</title>
        <meta name="description" content="Post tasks, chat in real time and pay in Pi. A task marketplace for the Pi community." />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#060a0e" />
        <meta property="og:title" content="YASA Tasker" />
        <meta property="og:description" content="Post tasks, chat in real time and pay in Pi." />
        <meta property="og:image" content="/yasa-logo-2.png" />
        <link rel="icon" href="/favicon.ico" />
      </head>
      <body className="bg-gray-950 text-gray-100">
        {/* ✅ Load Pi SDK before anything interactive */}
        <Script
          src="https://sdk.minepi.com/pi-sdk.js"
          strategy="beforeInteractive"
          onLoad={() => {
            try {
              if (typeof window !== "undefined" && (window as any).Pi) {
                (window as any).Pi.init({ version: "2.0", sandbox: process.env.NEXT_PUBLIC_PI_SANDBOX === "true" });
                console.log("✅ Pi SDK initialized via RootLayout");
              } else {
                console.warn("⚠️ Pi SDK not available in window");
              }
            } catch (error) {
              console.error("❌ Pi SDK initialization failed:", error);
            }
          }}
        />

        {/* ✅ Global user context and auth protection */}
        <LanguageProvider>
        <UserProvider>
          <AuthWrapper>{children}</AuthWrapper>
        </UserProvider>
        <Toaster />
        <FeedbackPrompt />
        </LanguageProvider>
      </body>
    </html>
  );
}