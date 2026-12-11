"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import {
  Calendar,
  BriefcaseMedical,
  UserCog,
  Settings,
  Shield,
  Stethoscope,
  SlidersHorizontal,
  Star,
  Database,
  Users,
  HelpCircle,
  FileSpreadsheet,
  Cog,
  Smile,
  LogOut,
  PanelLeftClose,
  Pill,
  Search,
} from "lucide-react";
import { useClinicTheme } from "@/components/theme/clinic-theme-provider";
import { ClinicLogo } from "@/components/ui/clinic-logo";
import { useAdminSidebar } from "@/components/admin/admin-sidebar-context";
import { useAdminTheme } from "@/components/admin/admin-theme-context";

export function AdminSidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { brandConfig } = useClinicTheme();
  const { isCollapsed, toggleSidebar, mobileOpen, setMobileOpen } = useAdminSidebar();
  const { appearance, accentColor } = useAdminTheme();
  const isAdmin = session?.user?.role === "ADMIN";
  const isDark = appearance.colorMode === "dark";

  const [navSearch, setNavSearch] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [dbStatus, setDbStatus] = useState<"ONLINE" | "OFFLINE" | "TEST">("ONLINE");
  const [userPermissions, setUserPermissions] = useState<{
    allowedSections: string[];
    role: string;
    isSuperAdmin: boolean;
  }>({
    allowedSections: [
      "today",
      "appointments",
      "patients",
      "doctor",
      "services",
      "billing",
      "whatsapp",
      "reviews",
      "faqs",
      "database",
      "setup",
      "staff",
    ],
    role: isAdmin ? "ADMIN" : "STAFF",
    isSuperAdmin: isAdmin,
  });

  // Cmd+K / Ctrl+K shortcut focuses sidebar search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    let mounted = true;
    const fetchPerms = async () => {
      try {
        const res = await fetch("/api/admin/roles/my-permissions");
        if (res.ok) {
          const data = await res.json();
          if (mounted && data) {
            setUserPermissions(data);
          }
        }
      } catch {}
    };
    fetchPerms();
    return () => {
      mounted = false;
    };
  }, [session, isAdmin]);

  useEffect(() => {
    let mounted = true;
    const checkStatus = async () => {
      try {
        const res = await fetch("/api/admin/database/status");
        if (res.ok) {
          const data = await res.json();
          if (mounted && data.status) {
            setDbStatus(data.status);
          }
        }
      } catch {}
    };
    checkStatus();
    const handleModeSwitch = () => checkStatus();
    window.addEventListener("database-mode-changed", handleModeSwitch);
    window.addEventListener("focus", handleModeSwitch);
    window.addEventListener("storage", handleModeSwitch);
    const interval = setInterval(checkStatus, 15000);
    return () => {
      mounted = false;
      window.removeEventListener("database-mode-changed", handleModeSwitch);
      window.removeEventListener("focus", handleModeSwitch);
      window.removeEventListener("storage", handleModeSwitch);
      clearInterval(interval);
    };
  }, []);

  const operationalNav = useMemo(
    () => [
      {
        name: "Appointments",
        href: "/admin/appointment",
        icon: Calendar,
        sectionId: "appointments",
        badge: dbStatus === "TEST" ? "Test" : dbStatus === "ONLINE" ? "Online" : "Offline",
        isDbBadge: true,
      },
      {
        name: "CA Smile",
        href: "/admin/today",
        icon: Smile,
        sectionId: "today",
      },
      {
        name: "Doctor",
        href: "/admin/doctor",
        icon: Stethoscope,
        sectionId: "doctor",
      },
      {
        name: "Patients",
        href: "/admin/patients",
        icon: Users,
        sectionId: "patients",
      },
      {
        name: "Pharmacy POS",
        href: "/admin/pharmacy",
        icon: Pill,
        sectionId: "billing",
        badge: "POS",
      },
      {
        name: "Google Sheets",
        href: "/admin/google-sheets",
        icon: FileSpreadsheet,
        sectionId: "setup",
        badge: "Live",
      },
    ],
    [dbStatus]
  );

  const ownerAdminNav = useMemo(
    () => [
      {
        name: "Booking Form Config",
        href: "/admin/booking-form",
        icon: SlidersHorizontal,
        sectionId: "setup",
        badge: "Builder",
      },
      { name: "Clinic Branding", href: "/admin/settings", icon: Settings, sectionId: "setup" },
      {
        name: "Services & Treatments",
        href: "/admin/services",
        icon: BriefcaseMedical,
        sectionId: "services",
      },
      {
        name: "Staff Management",
        href: "/admin/staff",
        icon: UserCog,
        sectionId: "staff",
      },
      {
        name: "Patient Reviews",
        href: "/admin/reviews",
        icon: Star,
        sectionId: "reviews",
        badge: "Google",
      },
      {
        name: "Q&A Management",
        href: "/admin/faqs",
        icon: HelpCircle,
        sectionId: "faqs",
        badge: "Live",
      },
      {
        name: "Database",
        href: "/admin/database",
        icon: Database,
        sectionId: "database",
        badge: "Active",
      },
      {
        name: "Setup",
        href: "/admin/setup",
        icon: Cog,
        sectionId: "setup",
      },
    ],
    []
  );

  const query = navSearch.trim().toLowerCase();

  const visibleOperationalNav = (
    isAdmin
      ? operationalNav
      : operationalNav.filter((item) =>
          userPermissions.allowedSections.includes(item.sectionId)
        )
  ).filter((item) => !query || item.name.toLowerCase().includes(query));

  const permittedManagementNav = (
    isAdmin
      ? ownerAdminNav
      : ownerAdminNav.filter((item) =>
          userPermissions.allowedSections.includes(item.sectionId)
        )
  ).filter((item) => !query || item.name.toLowerCase().includes(query));

  const sidebarSurfaceClass = isDark
    ? "bg-[#0d0d10] border-zinc-800/90 text-zinc-100"
    : "bg-white border-zinc-200 text-zinc-900";

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs lg:hidden print:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        className={`flex shrink-0 flex-col justify-between transition-[width,transform,opacity] duration-300 ease-in-out overflow-hidden print:hidden ${sidebarSurfaceClass} ${
          mobileOpen
            ? "fixed inset-y-0 left-0 z-50 w-64 border-r shadow-2xl translate-x-0 lg:static lg:shadow-none"
            : "fixed inset-y-0 left-0 z-50 w-64 -translate-x-full lg:static lg:translate-x-0"
        } ${
          isCollapsed
            ? "lg:w-0 lg:border-r-0 lg:opacity-0 lg:pointer-events-none"
            : "lg:w-64 lg:border-r lg:opacity-100"
        }`}
        aria-hidden={isCollapsed && !mobileOpen}
      >
        <div className="flex h-full w-64 flex-col justify-between">
          <div className="flex-1 overflow-y-auto">
            {/* Compact Top Logo + Collapse Toggle */}
            <div className="px-4 pt-4 pb-3 flex items-center justify-between gap-2">
              <Link
                href="/admin/today"
                onClick={() => setMobileOpen(false)}
                className="group flex items-center gap-2.5 min-w-0"
              >
                <ClinicLogo size="sm" />
                <div className="min-w-0">
                  <div className="font-heading text-sm font-bold truncate">
                    {brandConfig?.logo?.clinicDisplayName || "CA Smile"}
                  </div>
                  <div
                    className={`text-[11px] truncate ${
                      isDark ? "text-zinc-500" : "text-zinc-500"
                    }`}
                  >
                    {isAdmin
                      ? "Owner Portal"
                      : userPermissions.role.replace(/_/g, " ").toLowerCase()}
                  </div>
                </div>
              </Link>

              <button
                type="button"
                onClick={() => {
                  if (mobileOpen) setMobileOpen(false);
                  else toggleSidebar();
                }}
                title="Hide sidebar (Cmd/Ctrl + B)"
                aria-label="Hide sidebar"
                className={`inline-flex items-center justify-center h-8 w-8 shrink-0 rounded-lg border transition-colors cursor-pointer ${
                  isDark
                    ? "border-zinc-800 bg-zinc-900/80 text-zinc-400 hover:text-white hover:bg-zinc-800"
                    : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100"
                }`}
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </div>

            {/* Sidebar Quick Search (Search... Cmd+K) */}
            <div className="px-3 pb-3">
              <div className="relative">
                <Search
                  className={`absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 pointer-events-none ${
                    isDark ? "text-zinc-500" : "text-zinc-400"
                  }`}
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={navSearch}
                  onChange={(e) => setNavSearch(e.target.value)}
                  placeholder="Search..."
                  className={`w-full rounded-lg border py-1.5 pl-8 pr-11 text-xs focus:outline-none transition-colors ${
                    isDark
                      ? "border-zinc-800 bg-[#141418] text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-600"
                      : "border-zinc-200 bg-zinc-50 text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400"
                  }`}
                />
                <span
                  className={`pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded px-1.5 py-0.5 text-[10px] font-mono ${
                    isDark ? "bg-zinc-800 text-zinc-400" : "bg-zinc-200/80 text-zinc-500"
                  }`}
                >
                  ⌘K
                </span>
              </div>
            </div>

            {/* Operational Navigation */}
            <nav className="space-y-0.5 px-3 pb-4">
              <div
                className={`px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider ${
                  isDark ? "text-zinc-500" : "text-zinc-400"
                }`}
              >
                Platform
              </div>

              {visibleOperationalNav.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/admin" && pathname.startsWith(item.href));

                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    style={
                      isActive && appearance.paletteId !== "obsidian-zinc"
                        ? { backgroundColor: accentColor, color: "#ffffff" }
                        : undefined
                    }
                    className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                      isActive
                        ? appearance.paletteId === "obsidian-zinc"
                          ? isDark
                            ? "bg-[#1f1f24] text-white border border-white/10 shadow-xs"
                            : "bg-zinc-900 text-white shadow-xs"
                          : "font-semibold shadow-xs"
                        : isDark
                        ? "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
                        : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.name}</span>
                    </div>
                    {item.badge && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                          (item as any).isDbBadge
                            ? dbStatus === "TEST"
                              ? "bg-amber-500/20 text-amber-400"
                              : dbStatus === "ONLINE"
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-rose-500/20 text-rose-400"
                            : isActive
                            ? "bg-white/20 text-white"
                            : isDark
                            ? "bg-zinc-800 text-zinc-400"
                            : "bg-zinc-100 text-zinc-600"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}

              {/* System / Owner Section */}
              {permittedManagementNav.length > 0 && (
                <div
                  className={`mt-4 pt-3 border-t ${
                    isDark ? "border-zinc-800/80" : "border-zinc-200"
                  }`}
                >
                  <div className="flex items-center justify-between px-2.5 pb-1.5">
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-wider ${
                        isDark ? "text-zinc-500" : "text-zinc-400"
                      }`}
                    >
                      System
                    </span>
                    {!isAdmin && (
                      <span className="rounded bg-blue-500/15 px-1.5 py-0.5 text-[9px] font-bold text-blue-400">
                        Access
                      </span>
                    )}
                  </div>
                  <div className="space-y-0.5">
                    {permittedManagementNav.map((item) => {
                      const Icon = item.icon;
                      const isActive =
                        pathname === item.href ||
                        (item.href !== "/admin" && pathname.startsWith(item.href));
                      return (
                        <Link
                          key={item.name}
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          style={
                            isActive && appearance.paletteId !== "obsidian-zinc"
                              ? { backgroundColor: accentColor, color: "#ffffff" }
                              : undefined
                          }
                          className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                            isActive
                              ? appearance.paletteId === "obsidian-zinc"
                                ? isDark
                                  ? "bg-[#1f1f24] text-white border border-white/10 shadow-xs"
                                  : "bg-zinc-900 text-white shadow-xs"
                                : "font-semibold shadow-xs"
                              : isDark
                              ? "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
                              : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{item.name}</span>
                          </div>
                          {item.badge && (
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                                isActive
                                  ? "bg-white/20 text-white"
                                  : isDark
                                  ? "bg-zinc-800 text-zinc-400"
                                  : "bg-zinc-100 text-zinc-600"
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}

              {!isAdmin && permittedManagementNav.length === 0 && (
                <div className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/10 p-2.5 text-[11px] text-amber-500">
                  <div className="flex items-center gap-1.5 font-bold">
                    <Shield className="h-3.5 w-3.5" />
                    <span>Staff Access</span>
                  </div>
                </div>
              )}
            </nav>
          </div>

          {/* Bottom Section: Clean Log Out */}
          <div className="p-3 border-t border-brand-border/60">
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/admin/login" })}
              className={`flex w-full items-center justify-center gap-2 rounded-xl py-2 px-3 text-xs font-semibold transition-colors cursor-pointer border ${
                isDark
                  ? "border-zinc-800 text-zinc-400 hover:text-rose-400 hover:bg-rose-950/30"
                  : "border-zinc-200 text-zinc-600 hover:text-rose-600 hover:bg-rose-50"
              }`}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
