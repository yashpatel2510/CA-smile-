"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { useAdminSidebar } from "@/components/admin/admin-sidebar-context";
import { useAdminTheme } from "@/components/admin/admin-theme-context";
import {
  PanelLeftOpen,
  FlaskConical,
  Menu,
  Moon,
  Sun,
  Palette,
} from "lucide-react";

const PAGE_TITLES: Record<string, string> = {
  "/admin/today": "CA Smile Dashboard",
  "/admin/appointment": "Appointments",
  "/admin/appointments": "Appointments Schedule",
  "/admin/doctor": "Doctor Consultation",
  "/admin/patients": "Patients Directory",
  "/admin/pharmacy": "Pharmacy POS & Invoices",
  "/admin/google-sheets": "Google Sheets Sync",
  "/admin/booking-form": "Booking Form Builder",
  "/admin/settings": "Clinic Branding",
  "/admin/services": "Services & Treatments",
  "/admin/staff": "Staff Management",
  "/admin/reviews": "Patient Reviews",
  "/admin/faqs": "Q&A Management",
  "/admin/database": "Database Control",
  "/admin/setup": "Clinic Setup",
  "/admin/setup/appearance": "Admin Design & Colors",
};

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLoginPage = pathname === "/admin/login";
  const { isCollapsed, toggleSidebar, toggleMobileOpen } = useAdminSidebar();
  const { appearance, activePreset, accentColor, toggleColorMode } = useAdminTheme();
  const [isTestMode, setIsTestMode] = useState(false);

  const isDark = appearance.colorMode === "dark";

  useEffect(() => {
    let mounted = true;
    const checkMode = async () => {
      try {
        const res = await fetch("/api/admin/database/status?fresh=true");
        if (res.ok) {
          const data = await res.json();
          if (mounted) {
            setIsTestMode(data.mode === "test" || data.isTestMode === true);
          }
        }
      } catch {}
    };

    checkMode();
    const handleModeSwitch = () => checkMode();
    window.addEventListener("database-mode-changed", handleModeSwitch);
    window.addEventListener("focus", handleModeSwitch);
    window.addEventListener("storage", handleModeSwitch);
    const interval = setInterval(checkMode, 15000);
    return () => {
      mounted = false;
      window.removeEventListener("database-mode-changed", handleModeSwitch);
      window.removeEventListener("focus", handleModeSwitch);
      window.removeEventListener("storage", handleModeSwitch);
      clearInterval(interval);
    };
  }, [pathname]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  const pageTitle =
    PAGE_TITLES[pathname] ||
    pathname
      .replace(/^\/admin\/?/, "")
      .split("/")
      .filter(Boolean)
      .map((s) => s.replace(/-/g, " "))
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join(" / ") ||
    "Dashboard";

  const themeVars: React.CSSProperties = {
    ["--color-background" as any]: isDark ? "#09090b" : "#f4f5f7",
    ["--color-surface" as any]: isDark ? "#121215" : "#ffffff",
    ["--color-border" as any]: isDark ? "#222227" : "#e4e4e7",
    ["--color-text-primary" as any]: isDark ? "#fafafa" : "#09090b",
    ["--color-text-muted" as any]: isDark ? "#a1a1aa" : "#71717a",
    ["--color-primary" as any]: accentColor,
    ["--color-primary-hover" as any]: activePreset.accentHoverHex,
    ["--color-primary-foreground" as any]: activePreset.accentForegroundHex,
    ["--admin-accent" as any]: accentColor,
  };

  return (
    <div
      style={themeVars}
      className={`admin-ui-root ${isDark ? "dark" : ""} relative flex h-screen overflow-hidden bg-brand-background text-brand-text print:h-auto print:overflow-visible print:block`}
    >
      <AdminSidebar />
      <div className="relative flex flex-1 flex-col overflow-hidden print:overflow-visible">
        {/* Global Test Mode Notification Banner */}
        {isTestMode && (
          <div className="bg-amber-500 text-amber-950 px-4 py-1.5 text-xs font-bold flex items-center justify-between border-b border-amber-600/60 shadow-xs z-30 shrink-0 print:hidden">
            <div className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 animate-pulse shrink-0" />
              <span className="truncate">
                TEST DATABASE ACTIVE — Operations are isolated in the Sandbox Database.
              </span>
            </div>
            <Link href="/admin/database" className="underline hover:text-black shrink-0 ml-2">
              Switch
            </Link>
          </div>
        )}

        {/* Unified Sleek Admin Top Header (Desktop & Mobile) */}
        <header
          className={`flex items-center justify-between gap-3 border-b px-4 py-2.5 shrink-0 print:hidden transition-colors ${
            isDark
              ? "border-zinc-800/90 bg-[#0d0d10] text-zinc-100"
              : "border-zinc-200 bg-white text-zinc-900"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={toggleMobileOpen}
              aria-label="Open navigation menu"
              className={`inline-flex items-center justify-center h-8 w-8 rounded-lg border lg:hidden ${
                isDark
                  ? "border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                  : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
              }`}
            >
              <Menu className="h-4 w-4" />
            </button>

            {isCollapsed && (
              <button
                type="button"
                onClick={toggleSidebar}
                title="Open sidebar (Cmd/Ctrl + B)"
                aria-label="Open sidebar"
                className={`hidden lg:inline-flex items-center justify-center h-8 w-8 rounded-lg border transition-colors ${
                  isDark
                    ? "border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                    : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
                }`}
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}

            <h2 className="text-sm font-semibold tracking-tight truncate">
              {pageTitle}
            </h2>
          </div>

          {/* Right: Quick Dark/Light Mode Switch & Color Setup Shortcut */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleColorMode}
              aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                isDark
                  ? "border-zinc-800 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
                  : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
              }`}
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-indigo-600" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>

            <Link
              href="/admin/setup/appearance"
              title="Customize Admin UI Design & Colors"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                isDark
                  ? "border-zinc-800 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
                  : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100"
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: accentColor }}
              />
              <Palette className="h-3.5 w-3.5 sm:hidden" />
              <span className="hidden sm:inline">Theme</span>
            </Link>
          </div>
        </header>

        <main
          className={`flex-1 overflow-y-auto print:overflow-visible print:p-0 ${
            appearance.density === "compact" ? "text-[13px]" : ""
          }`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
