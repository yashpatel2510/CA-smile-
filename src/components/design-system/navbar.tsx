"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  motion,
  AnimatePresence,
  useReducedMotion,
  type Variants,
} from "framer-motion";
import {
  Menu,
  X,
  ArrowUpRight,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { useClinicTheme } from "@/components/theme/clinic-theme-provider";
import { useContactModal } from "@/components/public/contact-modal";

export interface NavItem {
  label: string;
  href: string;
  badge?: string;
}

export interface NavbarProps {
  clinicName?: string;
  emergencyPhone?: string;
  navItems?: NavItem[];
  initialThemeMode?: "dark" | "light";
  hideBlogNav?: boolean;
}

export const defaultNavItems: NavItem[] = [
  { label: "Home", href: "/" },
  { label: "Services", href: "/services" },
  { label: "About Us", href: "/about" },
  { label: "Blog", href: "/blog" },
  { label: "FAQ", href: "/faq" },
];

function ToothIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M7.5 2C4.5 2 2.5 4.2 2.5 7.2c0 2.4 1.1 4.8 2.1 7.2.9 2.3 1.9 5.6 3.4 5.6 1.4 0 1.8-3 4-3s2.6 3 4 3c1.5 0 2.5-3.3 3.4-5.6 1-2.4 2.1-4.8 2.1-7.2 0-3-2-5.2-5-5.2-1.9 0-3.3 1-4.5 2.2C10.8 3 9.4 2 7.5 2z" />
    </svg>
  );
}

export function Navbar({
  clinicName = "CA Smile Dental Clinic",
  navItems = defaultNavItems,
  initialThemeMode = "light",
  hideBlogNav = false,
}: NavbarProps) {
  const effectiveNavItems = (navItems || defaultNavItems).filter(
    (item) => !hideBlogNav || item.href !== "/blog"
  );
  const pathname = usePathname();
  const router = useRouter();
  const { brandConfig } = useClinicTheme();
  const { openContactModal } = useContactModal();
  const shouldReduceMotion = useReducedMotion();

  // Respect slow / data-saver networks: only idle-prefetch nav routes on fast connections (hover/touch prefetch still works)
  useEffect(() => {
    if (typeof navigator !== "undefined") {
      const conn = (navigator as any).connection;
      if (
        conn &&
        (conn.saveData ||
          conn.effectiveType === "slow-2g" ||
          conn.effectiveType === "2g" ||
          conn.effectiveType === "3g")
      ) {
        return;
      }
    }

    const doPrefetch = () => {
      effectiveNavItems.forEach((item) => {
        if (item.href?.startsWith("/")) {
          router.prefetch(item.href);
        }
      });
      router.prefetch("/");
      router.prefetch("/services");
      router.prefetch("/about");
      if (!hideBlogNav) router.prefetch("/blog");
      router.prefetch("/faq");
    };

    const w = window as any;
    let idleId: any = null;
    let timer: any = null;
    if (typeof w.requestIdleCallback === "function") {
      idleId = w.requestIdleCallback(doPrefetch, { timeout: 3000 });
    } else {
      timer = setTimeout(doPrefetch, 2000);
    }

    return () => {
      if (idleId && typeof w.cancelIdleCallback === "function") {
        w.cancelIdleCallback(idleId);
      }
      if (timer) clearTimeout(timer);
    };
  }, [effectiveNavItems, hideBlogNav, router]);

  const [themeMode, setThemeMode] = useState<"dark" | "light">(initialThemeMode);

  useEffect(() => {
    setThemeMode(initialThemeMode);
  }, [initialThemeMode]);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const toggleButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Lock body scroll when mobile menu is active
  useEffect(() => {
    if (mobileMenuOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [mobileMenuOpen]);

  // Handle Escape key
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!mobileMenuOpen) return;
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
        toggleButtonRef.current?.focus();
      }
    },
    [mobileMenuOpen]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const mobileMenuVariants: Variants = {
    closed: {
      opacity: 0,
      y: -8,
      transition: {
        duration: shouldReduceMotion ? 0 : 0.2,
        ease: "easeInOut",
      },
    },
    open: {
      opacity: 1,
      y: 0,
      transition: {
        duration: shouldReduceMotion ? 0 : 0.25,
        ease: "easeOut",
      },
    },
  };

  const displayName =
    brandConfig?.logo?.clinicDisplayName ||
    brandConfig?.clinicName ||
    clinicName ||
    "CA Smile Dental Clinic";

  const mobileDisplayName =
    brandConfig?.logo?.mobileClinicDisplayName ||
    "CA SMILE";

  const headerBgColor = brandConfig?.headerBgColor || "#f4f4f5";
  const headerTextColor = brandConfig?.headerTextColor || "#18181b";
  const headerContactBtnBgColor =
    brandConfig?.headerContactBtnBgColor || "#000000";
  const headerContactBtnTextColor =
    brandConfig?.headerContactBtnTextColor || "#ffffff";
  const isContactOrBook = pathname === "/contact" || pathname === "/book";
  const isDark = themeMode === "dark";

  // Match the page background behind the floating navbar:
  // - In dark mode on /contact or /book: belt is deep black (#0c0d0f)
  // - In light mode: seamless with page background, avoiding flickering between pages
  const headerBeltBgClass = isContactOrBook && isDark ? "bg-[#0c0d0f]" : "";

  const isPillDark =
    !headerBgColor ||
    headerBgColor === "#18181b" ||
    headerBgColor === "#000000" ||
    headerBgColor.startsWith("#1") ||
    headerBgColor.startsWith("#2");

  const effectiveLogoUrl = isPillDark
    ? "/images/ca-smile-logo-dark.webp"
    : (brandConfig?.logo?.imageUrl || "/images/ca-smile-logo-light.webp");

  const showClinicName = brandConfig?.logo?.showClinicName !== false;
  const logoHeight = brandConfig?.logo?.logoHeight || brandConfig?.logo?.logoSize || 36;

  return (
    <header
      className={`sticky top-0 z-50 relative w-full px-3 py-2.5 sm:px-6 sm:py-3.5 ${headerBeltBgClass}`}
    >
      {/* Floating Pill Container (Matching Sample Design) */}
      <div
        className={`mx-auto flex h-14 sm:h-16 max-w-6xl items-center justify-between rounded-2xl px-3.5 sm:px-6 shadow-xs backdrop-blur-md ${
          isPillDark
            ? "border border-white/10"
            : "border border-zinc-200/90 dark:border-zinc-800"
        }`}
        style={{
          backgroundColor: headerBgColor,
        }}
      >
        {/* Left: Tooth / Custom Logo Badge + Brand Title */}
        <Link
          href="/"
          prefetch={true}
          onMouseEnter={() => router.prefetch("/")}
          onTouchStart={() => router.prefetch("/")}
          onFocus={() => router.prefetch("/")}
          className="group flex items-center gap-2.5 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
          aria-label={`${displayName} homepage`}
        >
          {effectiveLogoUrl ? (
            <div
              className="flex w-auto items-center justify-center overflow-hidden transition-all duration-200 group-hover:scale-105"
              style={{
                height: `${logoHeight}px`,
                maxHeight: `${Math.max(logoHeight, 48)}px`,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={effectiveLogoUrl}
                alt={displayName}
                width={Math.round((logoHeight || 36) * 1.5)}
                height={logoHeight || 36}
                loading="eager"
                decoding="async"
                className="w-auto object-contain transition-all duration-200"
                style={{
                  height: `${logoHeight}px`,
                  maxHeight: "100%",
                }}
              />
            </div>
          ) : (
            <div
              className="flex items-center justify-center rounded-xl bg-black text-white shadow-xs transition-transform duration-200 group-hover:scale-105 dark:bg-white dark:text-black"
              style={{
                height: `${logoHeight}px`,
                width: `${logoHeight}px`,
              }}
            >
              <ToothIcon className="h-5 w-5" />
            </div>
          )}

          {/* Mobile Brand Name: ONLY SHOW WHEN showClinicName is TRUE */}
          {showClinicName && (
            <span
              className="font-heading text-base sm:text-lg font-bold tracking-tight transition-colors group-hover:opacity-85 md:hidden"
              style={{ color: headerTextColor }}
            >
              {mobileDisplayName}
            </span>
          )}

          {/* Desktop / Tablet Brand Name: ONLY SHOW WHEN showClinicName is TRUE */}
          {showClinicName && (
            <span
              className="font-heading text-lg font-bold tracking-tight transition-colors group-hover:opacity-85 hidden md:inline sm:text-xl"
              style={{ color: headerTextColor }}
            >
              {displayName}
            </span>
          )}
        </Link>

        {/* Center: 5 Desktop Nav Links (Home, Services, About Us, Blog, FAQ) */}
        <nav
          className="hidden items-center gap-6 md:flex lg:gap-8"
          aria-label="Main Navigation"
        >
          {effectiveNavItems.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                onMouseEnter={() => router.prefetch(item.href)}
                onTouchStart={() => router.prefetch(item.href)}
                onFocus={() => router.prefetch(item.href)}
                className={`text-sm transition-opacity hover:opacity-75 ${
                  isActive ? "font-bold underline decoration-2 underline-offset-4" : "font-medium opacity-90"
                }`}
                style={{ color: headerTextColor }}
                aria-current={isActive ? "page" : undefined}
              >
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right: Desktop Contact Button + Mobile Menu Toggle */}
        <div className="flex items-center gap-2">
          {/* Desktop Contact Button with Arrow Badge */}
          <Link
            href="/contact"
            onClick={(e) => {
              if (pathname !== "/contact") {
                e.preventDefault();
                openContactModal();
              }
            }}
            className="group hidden md:inline-flex items-center justify-between gap-2.5 rounded-xl pl-4 pr-1.5 py-1.5 text-xs sm:text-sm font-semibold shadow-xs transition-all duration-200 hover:opacity-95 hover:shadow-md select-none cursor-pointer"
            style={{
              backgroundColor: headerContactBtnBgColor,
              color: headerContactBtnTextColor,
            }}
            aria-label="Contact clinic"
          >
            <span className="font-heading tracking-wide">Contact</span>
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white shadow-xs transition-transform duration-200 group-hover:translate-x-0.5"
              aria-hidden="true"
            >
              <ArrowRight
                className="h-3.5 w-3.5 stroke-[2.2]"
                style={{ color: headerContactBtnBgColor }}
              />
            </span>
          </Link>

          {/* Mobile Hamburger Toggle Button */}
          <button
            ref={toggleButtonRef}
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            style={{ color: headerTextColor }}
            className="inline-flex items-center justify-center rounded-xl p-2 opacity-90 hover:opacity-100 hover:bg-black/5 transition-colors focus:outline-none focus:ring-2 focus:ring-zinc-900 md:hidden"
            aria-label={
              mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Navigation (Floats ON TOP of hero image without shifting page layout) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            {/* Soft backdrop to tap outside */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-40 bg-black/25 backdrop-blur-xs md:hidden"
              aria-hidden="true"
            />

            <motion.div
              ref={mobileMenuRef}
              role="dialog"
              aria-modal="true"
              aria-label="Mobile Navigation Menu"
              initial="closed"
              animate="open"
              exit="closed"
              variants={mobileMenuVariants}
              className="absolute left-3 right-3 top-full mt-2 max-w-6xl mx-auto overflow-hidden rounded-2xl border border-zinc-200/90 p-4 shadow-2xl backdrop-blur-xl md:hidden dark:border-zinc-800 z-50"
              style={{
                backgroundColor: headerBgColor,
              }}
            >
              <nav
                aria-label="Mobile navigation links"
                className="flex flex-col space-y-1.5"
              >
                {effectiveNavItems.map((item) => {
                  const isActive =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={true}
                      onMouseEnter={() => router.prefetch(item.href)}
                      onTouchStart={() => router.prefetch(item.href)}
                      onFocus={() => router.prefetch(item.href)}
                      onClick={() => setMobileMenuOpen(false)}
                      style={{ color: headerTextColor }}
                      className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                        isActive
                          ? "bg-black/10 font-bold"
                          : "opacity-85 hover:bg-black/5 hover:opacity-100"
                      }`}
                      aria-current={isActive ? "page" : undefined}
                    >
                      <span>{item.label}</span>
                      <ArrowRight
                        className="h-4 w-4 opacity-60"
                        aria-hidden="true"
                      />
                    </Link>
                  );
                })}
              </nav>

              <div className="mt-3 pt-3 border-t border-black/10 dark:border-white/10 space-y-2">
                <Link
                  href="/contact"
                  prefetch={true}
                  onClick={(e) => {
                    setMobileMenuOpen(false);
                    if (pathname !== "/contact") {
                      e.preventDefault();
                      openContactModal();
                    }
                  }}
                  className="group flex w-full items-center justify-between rounded-xl pl-5 pr-2 py-2.5 text-sm font-semibold shadow-xs transition-opacity hover:opacity-95 select-none cursor-pointer"
                  style={{
                    backgroundColor: headerContactBtnBgColor,
                    color: headerContactBtnTextColor,
                  }}
                >
                  <span className="font-heading tracking-wide">Contact</span>
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white shadow-xs transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  >
                    <ArrowRight
                      className="h-4 w-4 stroke-[2.2]"
                      style={{ color: headerContactBtnBgColor }}
                    />
                  </span>
                </Link>

                <Link
                  href="/admin"
                  prefetch={true}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300 pt-1"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Staff Portal</span>
                </Link>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}
