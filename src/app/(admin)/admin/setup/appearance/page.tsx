"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Moon, Palette, RotateCcw, Save, Sun } from "lucide-react";
import { useAdminTheme } from "@/components/admin/admin-theme-context";
import {
  ADMIN_PALETTE_PRESETS,
  AdminDensity,
  DEFAULT_ADMIN_APPEARANCE,
} from "@/types/admin-appearance";

export default function AdminAppearanceSetupPage() {
  const { appearance, accentColor, updateAppearance, isSavingTheme } = useAdminTheme();
  const [savedNotice, setSavedNotice] = useState(false);

  const isDark = appearance.colorMode === "dark";

  const handleSave = async () => {
    await updateAppearance(appearance, true);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/admin/setup"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-muted hover:text-brand-text"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Setup</span>
          </Link>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-brand-text">
            Admin Customizer — Design &amp; Colors
          </h1>
          <p className="text-xs sm:text-sm text-brand-muted">
            Switch Dark / Light mode, change accent color palettes, and customize the admin interface.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => updateAppearance(DEFAULT_ADMIN_APPEARANCE, true)}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-brand-border bg-brand-surface px-3 py-2 text-xs font-bold text-brand-text hover:opacity-90"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            disabled={isSavingTheme}
            onClick={handleSave}
            style={{ backgroundColor: accentColor, color: "#ffffff" }}
            className="inline-flex items-center gap-1.5 rounded-[4px] px-4 py-2 text-xs font-bold transition-opacity disabled:opacity-60"
          >
            {savedNotice ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
            <span>{savedNotice ? "Saved!" : isSavingTheme ? "Saving..." : "Save Appearance"}</span>
          </button>
        </div>
      </div>

      {/* 1. Dark / Light Mode Cards */}
      <section className="rounded-[6px] border border-brand-border bg-brand-surface p-5 space-y-4">
        <div>
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-brand-text">Color Mode</h2>
          <p className="text-xs text-brand-muted">
            Choose Dark Mode (Obsidian Studio) or Light Mode (Clean Crisp) for the admin workspace.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => updateAppearance({ colorMode: "dark" }, true)}
            className={`group rounded-[4px] border p-4 text-left transition-all ${
              isDark
                ? "border-emerald-500 ring-2 ring-emerald-500/20 bg-zinc-950 text-white"
                : "border-brand-border bg-zinc-950 text-white opacity-80 hover:opacity-100"
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Moon className="h-4 w-4 text-emerald-400" />
                <span className="text-sm font-bold">Dark Mode (Obsidian)</span>
              </div>
              {isDark && (
                <span className="flex h-5 w-5 items-center justify-center rounded-[3px] bg-emerald-500 text-white">
                  <Check className="h-3 w-3" />
                </span>
              )}
            </div>
            <div className="rounded-[4px] border border-zinc-800 bg-[#121215] p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>Revenue</span>
                <span className="text-emerald-400 font-semibold">+8.0%</span>
              </div>
              <div className="text-base font-bold text-white">$30,240</div>
              <div className="h-1.5 w-full rounded-[2px] bg-zinc-800 overflow-hidden">
                <div className="h-full w-2/3 rounded-[2px] bg-zinc-300" />
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => updateAppearance({ colorMode: "light" }, true)}
            className={`group rounded-[4px] border p-4 text-left transition-all ${
              !isDark
                ? "border-teal-600 ring-2 ring-teal-500/20 bg-zinc-100 text-zinc-900"
                : "border-brand-border bg-zinc-100 text-zinc-900 opacity-85 hover:opacity-100"
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Sun className="h-4 w-4 text-amber-500" />
                <span className="text-sm font-bold text-zinc-900">Light Mode (Crisp)</span>
              </div>
              {!isDark && (
                <span className="flex h-5 w-5 items-center justify-center rounded-[3px] bg-teal-600 text-white">
                  <Check className="h-3 w-3" />
                </span>
              )}
            </div>
            <div className="rounded-[4px] border border-zinc-200 bg-white p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-zinc-500">
                <span>Revenue</span>
                <span className="text-emerald-600 font-semibold">+8.0%</span>
              </div>
              <div className="text-base font-bold text-zinc-900">$30,240</div>
              <div className="h-1.5 w-full rounded-[2px] bg-zinc-100 overflow-hidden">
                <div className="h-full w-2/3 rounded-[2px] bg-zinc-900" />
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* 2. Color Palettes & Custom Accent */}
      <section className="rounded-[6px] border border-brand-border bg-brand-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-brand-text flex items-center gap-2">
              <Palette className="h-4 w-4" style={{ color: accentColor }} />
              <span>Color Palette</span>
            </h2>
            <p className="text-xs text-brand-muted">
              Select a preset palette or pick any custom accent color for active navigation and primary buttons.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-brand-muted">Custom:</label>
            <input
              type="color"
              value={accentColor}
              onChange={(e) =>
                updateAppearance({ customAccentHex: e.target.value }, true)
              }
              className="h-8 w-12 rounded-lg border border-brand-border p-0.5 cursor-pointer bg-transparent"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {ADMIN_PALETTE_PRESETS.map((preset) => {
            const active =
              appearance.paletteId === preset.id && !appearance.customAccentHex;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  updateAppearance({ paletteId: preset.id, customAccentHex: "" }, true)
                }
                className={`flex items-start gap-3 rounded-[4px] border p-3.5 text-left transition-all ${
                  active
                    ? "border-teal-500 ring-1 ring-teal-500/30 bg-brand-background"
                    : "border-brand-border hover:bg-brand-background/60"
                }`}
              >
                <span
                  className="mt-0.5 h-5 w-5 rounded-[3px] shrink-0 border border-white/20"
                  style={{ backgroundColor: preset.accentHex }}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-brand-text truncate">
                      {preset.name}
                    </span>
                    {active && <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />}
                  </div>
                  <p className="text-[11px] text-brand-muted leading-snug mt-0.5">
                    {preset.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Layout Density */}
      <section className="rounded-[6px] border border-brand-border bg-brand-surface p-5 space-y-4">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-brand-text">Layout Preferences</h2>

        <div className="max-w-sm">
          <label className="block text-xs font-semibold text-brand-muted mb-1.5">
            Interface Density
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(["comfortable", "compact"] as AdminDensity[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => updateAppearance({ density: d }, true)}
                className={`rounded-[4px] border px-3 py-2 text-xs font-bold capitalize transition-colors ${
                  appearance.density === d
                    ? "border-teal-500 bg-teal-500/10 text-brand-text"
                    : "border-brand-border text-brand-muted hover:text-brand-text"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
