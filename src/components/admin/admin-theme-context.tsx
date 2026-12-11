"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  ADMIN_PALETTE_PRESETS,
  AdminAppearanceConfig,
  AdminPalettePreset,
  DEFAULT_ADMIN_APPEARANCE,
} from "@/types/admin-appearance";

interface AdminThemeContextValue {
  appearance: AdminAppearanceConfig;
  activePreset: AdminPalettePreset;
  accentColor: string;
  updateAppearance: (
    patch: Partial<AdminAppearanceConfig>,
    persistToServer?: boolean
  ) => Promise<void>;
  toggleColorMode: () => Promise<void>;
  isSavingTheme: boolean;
}

const AdminThemeContext = createContext<AdminThemeContextValue | undefined>(
  undefined
);

const STORAGE_KEY = "ca_smile_admin_appearance_v1";

export function AdminThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [appearance, setAppearance] = useState<AdminAppearanceConfig>(
    DEFAULT_ADMIN_APPEARANCE
  );
  const [isSavingTheme, setIsSavingTheme] = useState(false);

  // Instant hydration from localStorage + background sync from DB
  useEffect(() => {
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === "object") {
          setAppearance({ ...DEFAULT_ADMIN_APPEARANCE, ...parsed });
        }
      }
    } catch {
      // ignore
    }

    fetch("/api/admin/setup/appearance")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.success && json?.config) {
          const merged = { ...DEFAULT_ADMIN_APPEARANCE, ...json.config };
          setAppearance(merged);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
          } catch {}
        }
      })
      .catch(() => {});
  }, []);

  const activePreset = useMemo(
    () =>
      ADMIN_PALETTE_PRESETS.find((p) => p.id === appearance.paletteId) ||
      ADMIN_PALETTE_PRESETS[0],
    [appearance.paletteId]
  );

  const accentColor =
    appearance.customAccentHex && /^#[0-9a-fA-F]{6}$/.test(appearance.customAccentHex)
      ? appearance.customAccentHex
      : activePreset.accentHex;

  // Apply .dark class to <html> while inside Admin routes, clean up on unmount
  useEffect(() => {
    const html = document.documentElement;
    if (appearance.colorMode === "dark") {
      html.classList.add("dark");
    } else {
      html.classList.remove("dark");
    }
    return () => {
      html.classList.remove("dark");
    };
  }, [appearance.colorMode]);

  const updateAppearance = useCallback(
    async (
      patch: Partial<AdminAppearanceConfig>,
      persistToServer = true
    ) => {
      const next = { ...appearance, ...patch };
      setAppearance(next);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {}

      if (persistToServer) {
        try {
          setIsSavingTheme(true);
          const res = await fetch("/api/admin/setup/appearance", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(next),
          });
          const json = await res.json();
          if (json?.success && json?.config) {
            setAppearance(json.config);
            try {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(json.config));
            } catch {}
          }
        } catch {
          // non-fatal
        } finally {
          setIsSavingTheme(false);
        }
      }
    },
    [appearance]
  );

  const toggleColorMode = useCallback(async () => {
    const nextMode = appearance.colorMode === "dark" ? "light" : "dark";
    await updateAppearance({ colorMode: nextMode }, true);
  }, [appearance.colorMode, updateAppearance]);

  return (
    <AdminThemeContext.Provider
      value={{
        appearance,
        activePreset,
        accentColor,
        updateAppearance,
        toggleColorMode,
        isSavingTheme,
      }}
    >
      {children}
    </AdminThemeContext.Provider>
  );
}

export function useAdminTheme() {
  const ctx = useContext(AdminThemeContext);
  if (!ctx) {
    throw new Error("useAdminTheme must be used within AdminThemeProvider");
  }
  return ctx;
}
