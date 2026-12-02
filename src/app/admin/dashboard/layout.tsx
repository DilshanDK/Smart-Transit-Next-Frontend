"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/core/context/AuthContext";
import { useRouter, usePathname } from "next/navigation";
import {
  ShieldCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import Link from "next/link";
import ThemeToggle from "../../components/theme-toggle";
import DashboardTopBar, { NotificationBell } from "../../components/dashboard-top-bar";
import ConfirmModal from "../../components/confirm-modal";

export default function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, role, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    if (!loading && (!user || role !== "admin")) {
      router.push("/login");
    }
  }, [user, role, loading, router]);

  if (loading || !user || role !== "admin") {
    return (
      <div className="app-shell min-h-screen flex items-center justify-center bg-[var(--color-bg)]">
        <div className="flex flex-col items-center gap-4 animate-fade-in">
          <div className="h-12 w-12 rounded-2xl border-2 border-emerald-500/20 border-t-emerald-500 animate-spin" />
          <span className="text-xs text-muted font-medium tracking-wide">
            Authorizing platform admin session...
          </span>
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await logout();
    router.push("/login");
  };

  return (
    <div className="app-shell min-h-screen md:h-screen md:overflow-hidden flex flex-col md:flex-row bg-[var(--color-bg)]">
      <header className="md:hidden border-b border-[var(--color-outline-variant)] bg-[var(--color-surface)] px-6 py-4 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-lg bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center shadow">
            <ShieldCheck className="h-4 w-4 text-white" />
          </div>
          <span className="font-extrabold text-sm tracking-tight text-[var(--color-on-surface)]">
            Super Admin
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <NotificationBell />
          <ThemeToggle />
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="text-muted hover:text-[var(--color-on-surface)] ml-1"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      <aside
        className={`md:flex flex-col w-full md:w-64 md:shrink-0 border-r border-[var(--color-outline-variant)] bg-[var(--color-surface)] px-4 py-6 sticky top-0 h-screen z-30 overflow-y-auto custom-scrollbar ${
          mobileMenuOpen
            ? "block fixed inset-0 top-[60px] h-[calc(100vh-60px)]"
            : "hidden"
        }`}
      >
        <div className="hidden md:flex items-center gap-3 px-3 mb-6">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/15">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="font-black text-sm tracking-tight text-[var(--color-on-surface)]">
              TransitOps Admin
            </span>
            <p className="text-[9px] text-emerald-500 font-bold uppercase tracking-wider mt-0.5">
              Super Admin Console
            </p>
          </div>
        </div>

        <div className="bg-[var(--color-surface-variant)] border border-[var(--color-outline-variant)] p-3.5 mb-6 rounded-2xl">
          <p className="font-extrabold text-xs text-[var(--color-on-surface)] truncate">
            {user.fullName || "Super Admin"}
          </p>
          <p className="text-[10px] text-muted truncate mt-0.5">{user.email}</p>
        </div>

        <nav className="flex-1 space-y-1.5 px-1">
          <Link
            href="/admin/dashboard"
            onClick={() => setMobileMenuOpen(false)}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all ${
              pathname === "/admin/dashboard"
                ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                : "text-muted hover:text-[var(--color-on-surface)] hover:bg-[var(--color-surface-variant)]"
            }`}
          >
            <LayoutDashboard className="h-4 w-4" />
            <span>Settlements & Audit</span>
          </Link>
        </nav>

        <div className="pt-4 border-t border-[var(--color-outline-variant)] px-1">
          <button
            onClick={() => setIsLogoutModalOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-red-500 hover:bg-red-500/10 text-xs font-bold cursor-pointer transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        <DashboardTopBar
          sectionLabel="Platform Admin"
          pageTitle="Settlements & Audit"
          statusLabel="Admin Engine Active"
          statusTone="emerald"
        />

        <main className="flex-1 overflow-y-auto p-6 md:p-10">
          <div className="max-w-7xl mx-auto w-full">{children}</div>
        </main>
      </div>

      <ConfirmModal
        isOpen={isLogoutModalOpen}
        title="Sign Out of Super Admin"
        message="Are you sure you want to end your platform administrator session?"
        confirmText="Log Out"
        isDangerous
        isLoading={isLoggingOut}
        onCancel={() => setIsLogoutModalOpen(false)}
        onConfirm={handleLogout}
      />
    </div>
  );
}
