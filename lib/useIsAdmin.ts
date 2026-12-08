"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

/**
 * True when the signed-in user is listed in admin_users (RLS lets a user read
 * only their own row). null while checking. Used to hide features that are
 * still in development (YASA Business) from regular users.
 */
export function useIsAdmin(): boolean | null {
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) { if (active) setIsAdmin(false); return; }
        const { data } = await supabase
          .from("admin_users").select("user_id").eq("user_id", session.user.id).maybeSingle();
        if (active) setIsAdmin(!!data);
      } catch {
        if (active) setIsAdmin(false);
      }
    })();
    return () => { active = false; };
  }, []);

  return isAdmin;
}
