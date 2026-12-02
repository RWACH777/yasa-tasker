"use client";
import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { supabase } from "@/lib/supabaseClient";

type User = {
  username: string;
  uid: string;
  accessToken?: string;
} | null;

type UserContextType = {
  user: User;
  setUser: (u: User) => void;
  logout: () => void;
};

const UserContext = createContext<UserContextType>({
  user: null,
  setUser: () => {},
  logout: () => {},
});

// Profiles are created and updated on the server by /api/login.
// The old browser-side upsert here sent only { id, username } — the database
// rejected it (400 on every page load), and if it had succeeded it could have
// overwritten a real Pi username with the user's id. Intentionally a no-op now.
async function ensureUserExists(_uid: string, _username: string) {
  return;
}

export function UserProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // 1️⃣ Restore user from localStorage on mount
    const saved = localStorage.getItem("piUser");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed?.uid) {
          setUser(parsed);
          ensureUserExists(parsed.uid, parsed.username);
        }
      } catch (e) {
        console.warn("Failed to parse piUser from localStorage:", e);
      }
    }

    // 2️⃣ Listen to Supabase auth changes
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        const uid = session.user.id;
        const username = session.user.user_metadata?.name || uid;
        const userObj = { uid, username };
        setUser(userObj);
        localStorage.setItem("piUser", JSON.stringify(userObj));
        ensureUserExists(uid, username);
      } else {
        setUser(null);
        localStorage.removeItem("piUser");
      }
    });

    return () => listener?.subscription?.unsubscribe();
  }, []);

  const handleSetUser = (u: User) => {
    setUser(u);
    if (u) {
      localStorage.setItem("piUser", JSON.stringify(u));
      ensureUserExists(u.uid, u.username);
    } else {
      localStorage.removeItem("piUser");
    }
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    localStorage.removeItem("piUser");
  };

  return (
    <UserContext.Provider value={{ user, setUser: handleSetUser, logout }}>
      {children}
    </UserContext.Provider>
  );
}
export const useUser = () => useContext(UserContext);