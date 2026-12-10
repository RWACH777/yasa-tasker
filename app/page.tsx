"use client";

import { tr, LanguageSwitch } from "@/lib/i18n";
import Tilt3D from "@/app/components/Tilt3D";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { useUser } from "@/context/UserContext";
import { supabase } from "@/lib/supabaseClient";
import { piInit, piAuthenticate, isMockMode } from "@/lib/piClient";
import { membershipIsExpired } from "@/lib/membership";
import { notify } from "@/lib/toast";

const ADMIN_USER_IDS = [
  "6c392b2f-aa45-4943-b610-0331e480daea",
  "43f3c79f-ed30-4808-8273-41e382039f3a",
];

export default function Home() {
  const router = useRouter();
  const userCtx = useUser();
  const setUser = userCtx?.setUser;

  const [piReady, setPiReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showMembershipModal, setShowMembershipModal] = useState(false);
  const [membershipStatus, setMembershipStatus] = useState<any>(null);
  const [autoRedirecting, setAutoRedirecting] = useState(false);
  // Pi sign-in only works inside Pi Browser; elsewhere (PiNet, other browsers) we
  // point visitors to the public task list instead of a dead button.
  const [outsidePiBrowser, setOutsidePiBrowser] = useState(false);
  useEffect(() => {
    setOutsidePiBrowser(!isMockMode() && !/PiBrowser/i.test(navigator.userAgent));
  }, []);

  // On mount: Check for existing session and inject mock Pi SDK
  useEffect(() => {
    console.log("📍 Landing page - checking session...");
    
    // Check for existing Supabase session
    const checkExistingSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session?.user) {
        console.log("✅ Existing session found, auto-redirecting...");
        setAutoRedirecting(true);
        
        // Wait a moment to show the redirecting state
        setTimeout(() => {
          // Check membership and admin status before redirecting
          checkUserAccessAndRedirect(session.user.id);
        }, 1500);
      } else {
        console.log("📍 No existing session, showing login page");
        setPiReady(true);
      }
    };
    
    checkExistingSession();
  }, []);
  
  // Check membership and redirect
  const checkUserAccessAndRedirect = async (userId: string) => {
    try {
      // Check membership status
      const { data: membershipData } = await supabase
        .from("memberships")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      
      // Check if admin (exempt from membership)
      const { data: adminData } = await supabase
        .from("admin_users")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      
      const isAdmin = !!adminData || ADMIN_USER_IDS.includes(userId);
      const membershipExpired = membershipIsExpired(membershipData);
      
      if (membershipExpired && !isAdmin) {
        // Redirect to membership page
        router.push("/membership");
      } else {
        // Redirect to dashboard
        router.push("/dashboard");
      }
    } catch (err) {
      console.error("Error checking access:", err);
      router.push("/dashboard");
    }
  };

  // Initialize Pi SDK once (layout already loads the script).
  useEffect(() => {
    piInit()
      .catch((e) => console.warn("Pi SDK init:", e?.message))
      .finally(() => setPiReady(true));
  }, []);

  const handlePiLogin = async () => {
    if (typeof window === "undefined") return;

    let step = "Starting";
    let authResult: any = null;
    try {
      setIsLoading(true);
      console.log("🔵 handlePiLogin started");

      let username: string | undefined, pi_uid: string | undefined;
      let avatar_url: string | null = null, wallet_address: string | null = null;
      let accessToken: string | undefined;

      if (isMockMode()) {
        step = "Mock mode";
        username = "LocalUser";
        pi_uid = "local_user_123";
      } else {
        step = "Pi.authenticate";
        // Scopes: username + payments + wallet_address. Incomplete payments are
        // resolved inside piAuthenticate via /api/payments/incomplete.
        authResult = await piAuthenticate(true);
        accessToken = authResult.accessToken;
        avatar_url = (authResult.user as any).photo ?? null;
        wallet_address = authResult.user.wallet_address ?? null;
        // username/pi_uid are resolved server-side from the access token.
      }

      step = "/api/login call";
      let response, result;
      try {
        response = await fetch("/api/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accessToken, pi_uid, username, avatar_url, wallet_address }),
        });
        result = await response.json();
      } catch (fetchError: any) {
        console.error("❌ Network error calling /api/login:", fetchError);
        // Friendly message is shown in the catch below
        throw new Error("Network error: Could not reach login server");
      }

      step = "Checking response";
      if (!response.ok) {
        const errorMsg = result.error || "Unknown";
        const errorDetails = result.details || "";
        console.error("Login server error:", errorMsg, errorDetails);
        throw new Error(result.error || "Failed to save user");
      }

      step = "Setting session";
      username = result.user?.username ?? username;
      pi_uid = result.user?.pi_uid ?? pi_uid;

      if (result.access_token && result.refresh_token) {
        console.log("🔵 Setting Supabase session...");
        const { error: sessionError } = await supabase.auth.setSession({
          access_token: result.access_token,
          refresh_token: result.refresh_token,
        });
        
        if (sessionError) {
          console.error(" Error setting session:", sessionError);
          // Friendly message is shown in the catch below
          throw new Error("Failed to set user session: " + sessionError.message);
        }
        
        console.log(" Session set successfully");
        
        // Save flags that user has logged in before and has wallet permission
        localStorage.setItem("yasa_has_logged_in", "true");
        localStorage.setItem("yasa_has_wallet", "true");
        localStorage.setItem("yasa_has_payments_scope", "true");
        
        // Save pi_user data for other pages to access
        const userData = {
          id: result.user.id,
          pi_uid: pi_uid,
          username: username,
          avatar_url: avatar_url,
          wallet_address: wallet_address,
        };
        localStorage.setItem("pi_user", JSON.stringify(userData));
        console.log(" Saved pi_user and login flags");
      } else {
        // Friendly message is shown in the catch below
        throw new Error("No tokens received from server");
      }

      // Check membership status before redirecting
      const { data: membershipData } = await supabase
        .from("memberships")
        .select("*")
        .eq("user_id", result.user?.id)
        .maybeSingle();

      // Check if user is admin (admins are exempt from membership)
      const { data: adminData } = await supabase
        .from("admin_users")
        .select("*")
        .eq("user_id", result.user?.id)
        .maybeSingle();

      const isAdmin = !!adminData || ADMIN_USER_IDS.includes(result.user?.id || "");

      if (!isAdmin && membershipIsExpired(membershipData)) {
        setMembershipStatus(membershipData);
        setShowMembershipModal(true);
        setIsLoading(false);
        return;
      }

      // If not expired or is admin, proceed to dashboard
      notify(tr("Welcome, ") + username + "!", "success");
      router.push("/dashboard");
    } catch (err: any) {
      console.error(" Pi login error at step [" + step + "]:", err);
      notify(
        step === "Pi.authenticate"
          ? tr("Pi sign-in was cancelled or didn't finish. Please tap Login with Pi again.")
          : tr("We couldn't log you in this time. Please try again in a moment."),
        "error",
        { step, err }
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full flex items-center justify-center relative overflow-hidden"
      style={{
        backgroundColor: "#060a0e",
        backgroundImage: "url('/yasa-bg.jpg')",
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
      }}
    >
      {/* Light overlay for contrast */}
      <div className="absolute inset-0 bg-black/25" />

      {/* Language */}
      <div className="absolute z-20" style={{ top: "max(16px, env(safe-area-inset-top))", right: 16 }}>
        <LanguageSwitch />
      </div>

      {/* Main Glass Card - Pill/Capsule Shape (centred) */}
      <div className="relative z-10 mx-4 landing-enter">
        <Tilt3D className="landing-tilt" max={7}>
        <div
          className="flex flex-col items-center text-center px-8 py-10 md:px-12 md:py-14"
          style={{
            background: "rgba(255, 255, 255, 0.12)",
            backdropFilter: "blur(16px)",
            WebkitBackdropFilter: "blur(16px)",
            borderRadius: "80px",
            border: "1px solid rgba(255, 255, 255, 0.3)",
            boxShadow: "0 8px 32px 0 rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.2)",
            minWidth: "320px",
            maxWidth: "420px",
          }}
        >
          {/* Circular Logo Image */}
          <div className="logo-3d-wrap mb-6">
          <span className="logo-ring" aria-hidden />
          <div 
            className="overflow-hidden logo-3d"
            style={{
              width: "120px",
              height: "120px",
              borderRadius: "50%",
              border: "3px solid rgba(255, 255, 255, 0.4)",
              boxShadow: "0 4px 20px rgba(0, 0, 0, 0.3)",
            }}
          >
            <Image
              src="/yasa-logo-2.png"
              alt="YASA Logo"
              width={120}
              height={120}
              className="object-cover w-full h-full"
              priority
            />
          </div>
          </div>

          {/* Text Content */}
          <div className="space-y-1">
            {/* Welcome to */}
            <p 
              className="text-sm tracking-widest uppercase"
              style={{ 
                color: "rgba(255, 255, 255, 0.7)",
                textShadow: "0 1px 2px rgba(0,0,0,0.2)"
              }}
            >
              {tr("Welcome to")}
            </p>
            
            {/* YASA TASKER - Large */}
            <h1 
              className="text-3xl md:text-4xl font-light tracking-wide mb-4"
              style={{ 
                color: "rgba(255, 255, 255, 0.95)",
                textShadow: "0 2px 10px rgba(0,0,0,0.3)",
                letterSpacing: "0.05em"
              }}
            >
              {tr("YASA TASKER")}
            </h1>
            
            {/* Post tasks */}
            <p 
              className="text-base md:text-lg font-light"
              style={{ 
                color: "rgba(255, 255, 255, 0.85)",
                textShadow: "0 1px 3px rgba(0,0,0,0.2)"
              }}
            >
              {tr("Post tasks")}
            </p>
            
            {/* Real time chat - minimal gap */}
            <p 
              className="text-sm md:text-base font-light leading-tight"
              style={{ 
                color: "rgba(255, 255, 255, 0.75)",
                textShadow: "0 1px 2px rgba(0,0,0,0.2)",
                marginTop: "2px"
              }}
            >
              {tr("Real time chat")}
            </p>
            
            {/* future ready - minimal gap */}
            <p 
              className="text-sm md:text-base font-light leading-tight"
              style={{ 
                color: "rgba(255, 255, 255, 0.75)",
                textShadow: "0 1px 2px rgba(0,0,0,0.2)",
                marginTop: "2px"
              }}
            >
              {tr("future ready")}
            </p>
          </div>

          {/* Login with Pi Button - White Background */}
          {autoRedirecting ? (
            <div className="mt-4 flex flex-col items-center gap-2">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
              <span className="text-white/80 text-sm">{tr("Logging you in...")}</span>
            </div>
          ) : (
            <button
              onClick={handlePiLogin}
              disabled={!piReady || isLoading}
              className="mt-4 px-8 py-3 rounded-full font-semibold text-sm transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed"
              style={{
                background: "rgba(255, 255, 255, 0.95)",
                color: "#000",
                boxShadow: "0 4px 15px rgba(0, 0, 0, 0.2)",
                border: "none",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(255, 255, 255, 1)";
                e.currentTarget.style.transform = "translateY(-2px)";
                e.currentTarget.style.boxShadow = "0 6px 20px rgba(0, 0, 0, 0.25)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "rgba(255, 255, 255, 0.95)";
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = "0 4px 15px rgba(0, 0, 0, 0.2)";
              }}
              onMouseDown={(e) => {
                e.currentTarget.style.transform = "translateY(0) scale(0.98)";
              }}
              onMouseUp={(e) => {
                e.currentTarget.style.transform = "translateY(-2px) scale(1)";
              }}
            >
              {isLoading
                ? tr("Connecting...")
                : piReady
                ? tr("Login with Pi")
                : tr("Loading Pi SDK...")}
            </button>
          )}

          {outsidePiBrowser && !autoRedirecting && (
            <p className="mt-3 max-w-[260px] text-xs leading-relaxed text-white/70">
              {tr("Sign-in works in Pi Browser. You can still explore open tasks here.")}
            </p>
          )}

          {!autoRedirecting && (
            <Link href="/explore" className="business-link mt-3">
              {tr("Explore open tasks")} →
            </Link>
          )}
        </div>
        </Tilt3D>

        <p className="legal-links mt-5" style={{ textShadow: "0 1px 3px rgba(0,0,0,0.4)" }}>
          <Link href="/privacy">{tr("Privacy Policy")}</Link>
          <Link href="/terms">{tr("Terms of Use")}</Link>
        </p>
      </div>

      {/* Membership Required Modal */}
      {showMembershipModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 border border-white/20 max-w-md w-full">
            <h2 className="text-2xl font-bold text-white mb-4">{tr("Membership Required")}</h2>
            <p className="text-white/80 mb-6">
              {tr("Your free month has ended. Pay 1 Pi to continue using YASA Tasker.")}
            </p>
            
            <div className="bg-blue-500/10 rounded-xl p-4 mb-6 border border-blue-500/20">
              <p className="text-white/80 text-sm mb-2">{tr("Send exactly")} <strong className="text-white">1 π</strong> {tr("to:")}</p>
              <div className="bg-black/30 rounded-lg p-3 mb-3">
                <span className="text-white font-mono text-sm">{tr("yair777")}</span>
              </div>
              <p className="text-white/80 text-sm mb-2">{tr("With memo:")}</p>
              <div className="bg-black/30 rounded-lg p-3">
                <span className="text-white font-mono text-sm">MEMBERSHIP-{membershipStatus?.username || "USER"}</span>
              </div>
            </div>

            <button
              onClick={() => window.location.href = "/membership"}
              className="w-full bg-blue-500 hover:bg-blue-600 text-white font-semibold py-3 px-6 rounded-xl transition-all"
            >
              {tr("Pay Membership — 1 Pi")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}