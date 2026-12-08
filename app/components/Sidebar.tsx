"use client";

import { tr } from "@/lib/i18n";

import Link from "next/link";
import { MessageCircle, Bell, Wallet, BadgeCheck, ShieldCheck, FileText, Briefcase, LogOut, X, ChevronRight } from "lucide-react";
import { MEMBERSHIP_ENABLED } from "@/lib/membership";
import { LanguageSwitch } from "@/lib/i18n";
import { useIsAdmin } from "@/lib/useIsAdmin";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onNotificationsClick?: () => void;
  notificationCount?: number;
  messageCount?: number;
  transactionCount?: number;
  onLogout?: () => void;
}

function NavItem({
  href,
  icon,
  label,
  count = 0,
  onClick,
  external = false,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  count?: number;
  onClick?: () => void;
  external?: boolean;
}) {
  const inner = (
    <>
      <span className="nav-item-icon">{icon}</span>
      <span className="flex-1 text-[15px]">{tr(label)}</span>
      {count > 0 && <span className="count-pill">{count > 99 ? "99+" : count}</span>}
      <ChevronRight size={16} className="text-white/30" />
    </>
  );
  return external ? (
    <a href={href} onClick={onClick} className="nav-item">{inner}</a>
  ) : (
    <Link href={href as any} onClick={onClick} className="nav-item">{inner}</Link>
  );
}

export default function Sidebar({ isOpen, onClose, notificationCount = 0, messageCount = 0, transactionCount = 0, onLogout }: SidebarProps) {
  const isAdmin = useIsAdmin();
  return (
    <>
      {/* Dim the page behind the menu; tap to close */}
      {isOpen && <div className="fixed inset-0 z-30 bg-black/40" onClick={onClose} />}

      <aside
        className={`fixed left-0 top-0 chat-screen glass-nav transition-all duration-300 z-40 ${
          isOpen ? "w-80" : "w-0"
        } overflow-hidden`}
        aria-hidden={!isOpen}
      >
        <div className="w-80 p-5 h-full flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <span className="text-xs uppercase tracking-[0.2em] text-white/50">{tr("Menu")}</span>
            <button onClick={onClose} className="icon-btn" aria-label={tr("Close menu")}>
              <X size={18} />
            </button>
          </div>

          <nav className="flex flex-col gap-1">
            <NavItem href="/messages" icon={<MessageCircle size={18} />} label="Messages" count={messageCount} onClick={onClose} />
            <NavItem href="/notifications" icon={<Bell size={18} />} label="Notifications" count={notificationCount} onClick={onClose} />
            <NavItem href="/payments" icon={<Wallet size={18} />} label="Payments" count={transactionCount} onClick={onClose} />
            {MEMBERSHIP_ENABLED && (
              <NavItem href="/membership" icon={<BadgeCheck size={18} />} label="Membership" onClick={onClose} />
            )}
          </nav>

          <div className="my-5 h-px bg-white/10" />

          <nav className="flex flex-col gap-1">
            {isAdmin && <NavItem href="/business" icon={<Briefcase size={18} />} label="YASA Business" onClick={onClose} />}
            <NavItem href="/privacy" icon={<ShieldCheck size={18} />} label="Privacy Policy" onClick={onClose} />
            <NavItem href="/terms" icon={<FileText size={18} />} label="Terms of Use" onClick={onClose} />
          </nav>

          <div className="mt-6 flex items-center justify-between px-3">
            <span className="text-sm text-white/60">{tr("Language")}</span>
            <LanguageSwitch />
          </div>

          <div className="mt-auto pt-4">
            {onLogout && (
              <button
                onClick={() => { onClose(); onLogout(); }}
                className="nav-item w-full text-red-300 hover:text-red-200"
              >
                <span className="nav-item-icon"><LogOut size={18} /></span>
                <span className="flex-1 text-left text-[15px]">{tr("Log out")}</span>
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
