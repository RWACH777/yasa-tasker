"use client";

/**
 * YASA Tasker — English / French.
 *
 *   tr("Post a task")                      -> "Publier une tâche" in French
 *   tr("Hello {name}", { name: "Ana" })    -> placeholders are filled in both languages
 *
 * The English text itself is the key, so any text without a French entry
 * simply stays in English (nothing ever breaks). French entries live in
 * lib/i18n-fr.ts.
 *
 * Switching language remounts the page tree so every screen updates at once.
 */
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { FR } from "./i18n-fr";

export type Lang = "en" | "fr";
const STORAGE_KEY = "yasa-lang";

let current: Lang = "en";

function fill(text: string, vars?: Record<string, string | number>) {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

/** Translate an English UI string into the current language. */
export function tr(text: string, vars?: Record<string, string | number>): string {
  const out = current === "fr" ? FR[text] ?? text : text;
  return fill(out, vars);
}

export function getLang(): Lang {
  return current;
}

/** Locale for dates and numbers. */
export const locale = () => (current === "fr" ? "fr-FR" : "en-US");

const LangContext = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: "en", setLang: () => {} });

function detect(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "fr") return saved;
  } catch {}
  if (typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("fr")) return "fr";
  return "en";
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    const l = detect();
    current = l;
    document.documentElement.lang = l;
    setLangState(l);
  }, []);

  const setLang = useCallback((l: Lang) => {
    current = l;
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {}
    document.documentElement.lang = l;
    setLangState(l);
  }, []);

  current = lang;
  return (
    <LangContext.Provider value={{ lang, setLang }}>
      <div key={lang} style={{ display: "contents" }}>
        {children}
      </div>
    </LangContext.Provider>
  );
}

export const useLang = () => useContext(LangContext);

/** Small EN | FR switch. */
export function LanguageSwitch({ className = "" }: { className?: string }) {
  const { lang, setLang } = useLang();
  return (
    <div className={`lang-switch ${className}`} role="group" aria-label={tr("Language")}>
      {(["en", "fr"] as Lang[]).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          className={lang === l ? "is-active" : ""}
          aria-pressed={lang === l}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
