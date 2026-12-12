"use client";

import React, { useEffect, useRef } from "react";
import { Check, PenTool, Save, SlidersHorizontal, X } from "lucide-react";
import {
  PharmacyInvoiceTemplate,
  PharmacyPaperSize,
  PharmacyPrintMode,
  PharmacySettings,
} from "@/types/pharmacy";

interface InvoiceCustomizerDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  settings: PharmacySettings;
  onChangeSettings: (patch: Partial<PharmacySettings>) => void;
  paperSize: PharmacyPaperSize;
  onChangePaperSize: (size: PharmacyPaperSize) => void;
  printMode: PharmacyPrintMode;
  onChangePrintMode: (mode: PharmacyPrintMode) => void;
  onSaveDefaults: () => void;
  saving: boolean;
  onOpenSignatureModal?: () => void;
  effectiveSignatureUrl?: string;
}

const TEMPLATES: {
  id: PharmacyInvoiceTemplate;
  name: string;
  desc: string;
}[] = [
  {
    id: "modern-clinic",
    name: "Modern Clinic",
    desc: "Header banner with scannable WhatsApp QR footer",
  },
  {
    id: "classic-minimal",
    name: "Classic Minimal",
    desc: "High-contrast white ink-saver letterhead",
  },
  {
    id: "structured-receipt",
    name: "Structured Receipt",
    desc: "Numbered bordered receipt grid layout",
  },
];

export function InvoiceCustomizerDrawer({
  isOpen,
  onClose,
  settings,
  onChangeSettings,
  paperSize,
  onChangePaperSize,
  printMode,
  onChangePrintMode,
  onSaveDefaults,
  saving,
  onOpenSignatureModal,
  effectiveSignatureUrl,
}: InvoiceCustomizerDrawerProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    closeButtonRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeTemplate = settings.invoiceTemplate || "modern-clinic";

  const toggleItems: { key: keyof PharmacySettings; label: string }[] = [
    { key: "showHeader", label: "Header banner" },
    { key: "showLogo", label: "Clinic logo" },
    { key: "showSubBar", label: "Days / invoice / count bar" },
    { key: "showPatientAge", label: "Patient age & sex" },
    { key: "showPatientPhone", label: "Patient phone" },
    { key: "showSeenOn", label: "Visit date & time" },
    { key: "showDurationBars", label: "Duration progress bars" },
    { key: "showBatchNumber", label: "Medicine batch number" },
    { key: "showPricesOnRx", label: "Amounts on prescription" },
    { key: "showRateColumn", label: "Unit rate column" },
    { key: "showPaymentStatus", label: "Payment status & mode" },
    { key: "showRoundOff", label: "Round-off line" },
    { key: "showDoctorSignature", label: "Doctor signature line" },
    { key: "showOutsideMedicines", label: "Buy outside store section" },
    { key: "showCareInstructions", label: "Post-op care note" },
    { key: "showFooter", label: "Bottom footer banner" },
    { key: "showWhatsappQr", label: "Scannable WhatsApp QR" },
  ];

  const inputClass =
    "w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs text-zinc-900 dark:text-zinc-100 focus:border-zinc-900 dark:focus:border-zinc-400 focus:outline-none";

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/45 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customizer-drawer-title"
    >
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <aside className="relative flex h-full w-full max-w-md flex-col bg-white dark:bg-[#121215] border-l border-zinc-200 dark:border-zinc-800 shadow-xl overscroll-contain">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <SlidersHorizontal className="h-4 w-4 text-zinc-600 dark:text-zinc-400 shrink-0" />
            <div className="min-w-0">
              <h2
                id="customizer-drawer-title"
                className="text-sm font-semibold text-zinc-950 dark:text-zinc-100 truncate"
              >
                Customize Bill Layout
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                Toggle sections, paper format &amp; clinic labels live
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close customizer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:border-zinc-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Controls */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-6">
          {/* 1. Design Template & Paper */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Template &amp; print format
            </h3>

            <div className="grid grid-cols-1 gap-2">
              {TEMPLATES.map((tpl) => {
                const selected = activeTemplate === tpl.id && !settings.dotMatrixMode;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() =>
                      onChangeSettings({
                        invoiceTemplate: tpl.id,
                        dotMatrixMode: false,
                      })
                    }
                    className={`flex items-center justify-between rounded-[4px] border px-3 py-2.5 text-left transition-colors ${
                      selected
                        ? "border-zinc-900 dark:border-zinc-200 bg-zinc-50 dark:bg-zinc-900"
                        : "border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50/70 dark:hover:bg-zinc-900/50"
                    }`}
                  >
                    <div>
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {tpl.name}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{tpl.desc}</div>
                    </div>
                    {selected && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-[3px] bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 shrink-0">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <label className="flex items-center justify-between rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 px-3 py-2.5 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Dot-Matrix impact mode
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Monospace, Rs. currency, strips images for 9/24-pin printers
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.dotMatrixMode}
                onChange={(e) => onChangeSettings({ dotMatrixMode: e.target.checked })}
                className="h-4 w-4 accent-zinc-900"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Paper size
                </label>
                <select
                  value={paperSize}
                  onChange={(e) => onChangePaperSize(e.target.value as PharmacyPaperSize)}
                  className={inputClass}
                >
                  <option value="a4">A4 Document</option>
                  <option value="a5">A5 Dental Pad</option>
                  <option value="thermal_80">80mm Thermal</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Content mode
                </label>
                <select
                  value={printMode}
                  onChange={(e) => onChangePrintMode(e.target.value as PharmacyPrintMode)}
                  className={inputClass}
                >
                  <option value="combined">Rx + Pharmacy Bill</option>
                  <option value="invoice">Invoice Only</option>
                  <option value="rx">Rx Only (No Price)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Header
                </label>
                <input
                  type="color"
                  value={settings.headerBgColor}
                  onChange={(e) => onChangeSettings({ headerBgColor: e.target.value })}
                  className="h-8 w-full rounded-[4px] border border-zinc-200 dark:border-zinc-800 p-0.5 cursor-pointer bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Header text
                </label>
                <input
                  type="color"
                  value={settings.headerTextColor || "#ffffff"}
                  onChange={(e) => onChangeSettings({ headerTextColor: e.target.value })}
                  className="h-8 w-full rounded-[4px] border border-zinc-200 dark:border-zinc-800 p-0.5 cursor-pointer bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Footer
                </label>
                <input
                  type="color"
                  value={settings.footerBannerBgColor || settings.headerBgColor}
                  onChange={(e) =>
                    onChangeSettings({ footerBannerBgColor: e.target.value })
                  }
                  className="h-8 w-full rounded-[4px] border border-zinc-200 dark:border-zinc-800 p-0.5 cursor-pointer bg-white"
                />
              </div>
            </div>
          </section>

          {/* 2. Visible Sections */}
          <section className="space-y-2.5 border-t border-zinc-200 dark:border-zinc-800 pt-4">
            <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Visible bill sections
            </h3>
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800 rounded-[4px] border border-zinc-200 dark:border-zinc-800 overflow-hidden">
              {toggleItems.map((item) => {
                const checked = settings[item.key] !== false && Boolean(settings[item.key]);
                return (
                  <label
                    key={item.key}
                    className="flex items-center justify-between px-3 py-2 text-xs text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900/50 cursor-pointer bg-white dark:bg-zinc-950/30"
                  >
                    <span>{item.label}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        onChangeSettings({
                          [item.key]: e.target.checked,
                        } as Partial<PharmacySettings>)
                      }
                      className="h-4 w-4 accent-zinc-900"
                    />
                  </label>
                );
              })}
            </div>
          </section>

          {/* 3. Edit Text & Labels Live */}
          <section className="space-y-3 border-t border-zinc-200 dark:border-zinc-800 pt-4">
            <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Labels &amp; signatory
            </h3>

            <div className="space-y-2.5">
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Section heading
                </label>
                <input
                  type="text"
                  value={settings.planTitle || "Your plan"}
                  onChange={(e) => onChangeSettings({ planTitle: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    Doctor name
                  </label>
                  <input
                    type="text"
                    value={settings.doctorName}
                    onChange={(e) => onChangeSettings({ doctorName: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    Qualification
                  </label>
                  <input
                    type="text"
                    value={settings.doctorQualification}
                    onChange={(e) =>
                      onChangeSettings({ doctorQualification: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    Clinic name
                  </label>
                  <input
                    type="text"
                    value={settings.clinicName}
                    onChange={(e) => onChangeSettings({ clinicName: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    Phone / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={settings.phone}
                    onChange={(e) =>
                      onChangeSettings({
                        phone: e.target.value,
                        whatsappNumber: e.target.value,
                      })
                    }
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Clinic address
                </label>
                <input
                  type="text"
                  value={settings.clinicAddress}
                  onChange={(e) => onChangeSettings({ clinicAddress: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    Footer heading
                  </label>
                  <input
                    type="text"
                    value={settings.footerHeading}
                    onChange={(e) => onChangeSettings({ footerHeading: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    Footer CTA
                  </label>
                  <input
                    type="text"
                    value={settings.footerCta}
                    onChange={(e) => onChangeSettings({ footerCta: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Footer subtext
                </label>
                <input
                  type="text"
                  value={settings.footerSubtext}
                  onChange={(e) => onChangeSettings({ footerSubtext: e.target.value })}
                  className={inputClass}
                />
              </div>

              {/* Doctor E-Signature */}
              <div className="rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Doctor E-Signature
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Handwritten, script, or uploaded stamp
                    </div>
                  </div>
                  {onOpenSignatureModal && (
                    <button
                      type="button"
                      onClick={onOpenSignatureModal}
                      className="inline-flex items-center gap-1.5 rounded-[4px] border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:border-zinc-900"
                    >
                      <PenTool className="h-3 w-3" />
                      <span>
                        {(effectiveSignatureUrl ?? settings.signatureUrl) ? "Edit" : "Add sign"}
                      </span>
                    </button>
                  )}
                </div>

                {(effectiveSignatureUrl ?? settings.signatureUrl) && (
                  <div className="rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white p-2 flex items-center justify-center print-paper-exempt">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={effectiveSignatureUrl ?? settings.signatureUrl}
                      alt="Doctor E-Signature"
                      className="max-h-14 max-w-full object-contain"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    Signatory label
                  </label>
                  <input
                    type="text"
                    value={settings.signatureLabel || "Authorized Signatory"}
                    onChange={(e) => onChangeSettings({ signatureLabel: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Sticky Footer */}
        <div className="border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 px-5 py-3 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:border-zinc-400"
          >
            Done
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onSaveDefaults}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950 px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? "Saving..." : "Save as default"}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
