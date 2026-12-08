"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { tr } from "@/lib/i18n";

/**
 * One consistent back button for the whole app: a slim glass pill with a chevron.
 * Pass `href` to navigate, or `onClick` for in-page "back" (e.g. closing a detail view).
 */
export default function BackButton({
  href,
  onClick,
  label = "Dashboard",
  className = "",
}: {
  href?: string;
  onClick?: () => void;
  label?: string;
  className?: string;
}) {
  const content = (
    <>
      <ChevronLeft size={18} strokeWidth={2.25} className="-ml-1" />
      <span>{tr(label)}</span>
    </>
  );

  if (href) {
    return (
      <Link href={href as any} className={`back-btn ${className}`} aria-label={tr("Back to {label}", { label: tr(label) })}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={`back-btn ${className}`} aria-label={tr("Back to {label}", { label: tr(label) })}>
      {content}
    </button>
  );
}
