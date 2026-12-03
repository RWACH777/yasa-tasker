"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Sign-in happens on the landing page with Pi Network.
// (This used to be a simulated login that created fake profiles from the browser.)
export default function LoginPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/");
  }, [router]);
  return null;
}
