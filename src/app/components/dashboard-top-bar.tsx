"use client";

import React, { useEffect, useRef, useState } from "react";
import { Bell, ChevronRight, Clock } from "lucide-react";
import ThemeToggle from "./theme-toggle";

export function NotificationBell({ dotClass = "bg-emerald-500" }: { dotClass?: string }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative h-10 w-10 rounded-xl border border-[var(--color-outline-variant)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-variant)] flex items-center justify-center text-muted hover:text-[var(--color-on-surface)] transition-all cursor-pointer"
      >
        <Bell className="h-4.5 w-4.5" />
        <span className={`absolute top-2 right-2 h-2 w-2 rounded-full ${dotClass} animate-pulse`} />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-[var(--color-outline-variant)] bg-[var(--color-surface)] p-4 shadow-2xl z-50">
          <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[var(--color-outline-variant)]">
            <span className="text-xs font-extrabold text-[var(--color-on-surface)]">
              Notifications
            </span>
            <span className="text-[10px] font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full">
              Live Socket
            </span>
          </div>
          <p className="text-xs text-muted leading-relaxed">
            You&apos;re all caught up. Real-time wallet credits, boarding alerts, and payout notices appear here.
          </p>
        </div>
      )}
    </div>
  );
}

interface DashboardTopBarProps {
  sectionLabel: string;
  pageTitle: string;
  statusLabel?: string;
  statusTone?: "emerald" | "teal";
}

const STATUS_STYLE_MAP: Record<"emerald" | "teal", { pill: string; dot: string }> = {
  emerald: {
    pill: "text-emerald-400 bg-emerald-500/5 border-emerald-500/10",
    dot: "bg-emerald-500",
  },
  teal: {
    pill: "text-teal-400 bg-teal-500/5 border-teal-500/10",
    dot: "bg-teal-400",
  },
};

export default function DashboardTopBar({
  sectionLabel,
  pageTitle,
  statusLabel,
  statusTone = "emerald",
}: DashboardTopBarProps) {
  const [localTime, setLocalTime] = useState("");

  useEffect(() => {
    const updateTime = () => {
      setLocalTime(
        new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      );
    };
    updateTime();
    const timer = setInterval(updateTime, 60000);
    return () => clearInterval(timer);
  }, []);

  const toneStyles = STATUS_STYLE_MAP[statusTone];

  return (
    <header className="hidden md:flex shrink-0 sticky top-0 z-30 items-center justify-between px-8 py-4 bg-[var(--color-surface)]/85 backdrop-blur-md border-b border-[var(--color-outline-variant)]">
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-xs font-bold text-slate-400 uppercase tracking-widest shrink-0">
          {sectionLabel}
        </span>
        <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
        <span className="text-sm font-black text-[var(--color-on-surface)] truncate">
          {pageTitle}
        </span>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-400 bg-[var(--color-surface-variant)] px-3 py-2 rounded-xl border border-[var(--color-outline-variant)]">
          <Clock className="h-3.5 w-3.5" />
          <span>{localTime || "--:--"}</span>
        </div>

        {statusLabel && (
          <div
            className={`flex items-center gap-2 text-xs font-bold px-3.5 py-2 rounded-xl border shadow-sm ${toneStyles.pill}`}
          >
            <span className={`h-2 w-2 rounded-full animate-pulse ${toneStyles.dot}`} />
            <span>{statusLabel}</span>
          </div>
        )}

        <NotificationBell dotClass={toneStyles.dot} />
        <ThemeToggle />
      </div>
    </header>
  );
}
