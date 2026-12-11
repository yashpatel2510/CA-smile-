"use client";

import React from "react";
import { Check, Palette, PenTool, Save, SlidersHorizontal, Type, X } from "lucide-react";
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
    desc: "Dark navy header & QR banner",
  },
  {
    id: "classic-minimal",
    name: "Classic Minimal",
    desc: "Clean white ink-saver style",
  },
  {
    id: "structured-receipt",
    name: "Structured Receipt",
    desc: "Numbered bordered bill grid",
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
  if (!isOpen) return null;

  const activeTemplate = settings.invoiceTemplate || "modern-clinic";

  const toggleItems: { key: keyof PharmacySettings; label: string }[] = [
    { key: "showHeader", label: "Header Banner" },
    { key: "showLogo", label: "Clinic Logo" },
    { key: "showSubBar", label: "Days / Invoice / Count Bar" },
    { key: "showPatientAge", label: "Patient Age & Sex" },
    { key: "showPatientPhone", label: "Patient Phone" },
    { key: "showSeenOn", label: "Seen On Date & Time" },
    { key: "showDurationBars", label: "Duration Progress Bars" },
    { key: "showBatchNumber", label: "Medicine Batch No." },
    { key: "showPricesOnRx", label: "Show Amounts on Rx" },
    { key: "showRateColumn", label: "Show Unit Rate Column" },
    { key: "showPaymentStatus", label: "Payment Status & Mode" },
    { key: "showRoundOff", label: "Round-Off Line" },
    { key: "showDoctorSignature", label: "Doctor Signature Line" },
    { key: "showOutsideMedicines", label: "Buy Outside / Chemist Section" },
    { key: "showCareInstructions", label: "Post-Op Care Tip Box" },
    { key: "showFooter", label: "Bottom Footer Banner" },
    { key: "showWhatsappQr", label: "Scannable WhatsApp QR" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-xs">
      <div
        className="flex-1"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl border-l border-slate-200 animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Customize Invoice &amp; Sections
              </h2>
              <p className="text-[11px] text-slate-500">
                Add, remove, or restyle any part of the bill live
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customizer"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Controls */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* 1. Design Template & Paper */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Palette className="h-3.5 w-3.5 text-teal-600" />
              <span>Invoice Design &amp; Printer</span>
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
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                      selected
                        ? "border-teal-600 bg-teal-50/60"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900">{tpl.name}</div>
                      <div className="text-[11px] text-slate-500">{tpl.desc}</div>
                    </div>
                    {selected && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-600 text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <label className="flex items-center justify-between rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 cursor-pointer">
              <div>
                <div className="text-xs font-bold text-slate-900">
                  Dot-Matrix / Impact Mode
                </div>
                <div className="text-[10.5px] text-slate-500">
                  Epson/TVS 9-pin/24-pin: Monospace, Rs., no images
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.dotMatrixMode}
                onChange={(e) =>
                  onChangeSettings({ dotMatrixMode: e.target.checked })
                }
                className="h-4 w-4 accent-teal-600"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10.5px] font-semibold text-slate-600 mb-1">
                  Paper Size
                </label>
                <select
                  value={paperSize}
                  onChange={(e) =>
                    onChangePaperSize(e.target.value as PharmacyPaperSize)
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="a4">A4 Document</option>
                  <option value="a5">A5 Dental Pad</option>
                  <option value="thermal_80">80mm Thermal</option>
                </select>
              </div>
              <div>
                <label className="block text-[10.5px] font-semibold text-slate-600 mb-1">
                  Content Mode
                </label>
                <select
                  value={printMode}
                  onChange={(e) =>
                    onChangePrintMode(e.target.value as PharmacyPrintMode)
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="combined">Rx + Pharmacy Bill</option>
                  <option value="invoice">Invoice Only</option>
                  <option value="rx">Rx Only (No Price)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                  Header Bg
                </label>
                <input
                  type="color"
                  value={settings.headerBgColor}
                  onChange={(e) =>
                    onChangeSettings({ headerBgColor: e.target.value })
                  }
                  className="h-8 w-full rounded-lg border border-slate-200 p-0.5 cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                  Banner Text
                </label>
                <input
                  type="color"
                  value={settings.headerTextColor || "#ffffff"}
                  onChange={(e) =>
                    onChangeSettings({ headerTextColor: e.target.value })
                  }
                  className="h-8 w-full rounded-lg border border-slate-200 p-0.5 cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                  Footer Bg
                </label>
                <input
                  type="color"
                  value={settings.footerBannerBgColor || settings.headerBgColor}
                  onChange={(e) =>
                    onChangeSettings({ footerBannerBgColor: e.target.value })
                  }
                  className="h-8 w-full rounded-lg border border-slate-200 p-0.5 cursor-pointer"
                />
              </div>
            </div>
          </section>

          {/* 2. Show / Hide Any Section */}
          <section className="space-y-2.5 border-t border-slate-200 pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Show / Remove Invoice Sections
            </h3>
            <div className="grid grid-cols-1 gap-1.5">
              {toggleItems.map((item) => {
                const checked = settings[item.key] !== false && Boolean(settings[item.key]);
                return (
                  <label
                    key={item.key}
                    className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <span>{item.label}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        onChangeSettings({ [item.key]: e.target.checked } as Partial<PharmacySettings>)
                      }
                      className="h-4 w-4 accent-teal-600"
                    />
                  </label>
                );
              })}
            </div>
          </section>

          {/* 3. Edit Text & Titles Live */}
          <section className="space-y-3 border-t border-slate-200 pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Type className="h-3.5 w-3.5 text-teal-600" />
              <span>Edit Invoice Text &amp; Labels</span>
            </h3>

            <div className="space-y-2.5">
              <div>
                <label className="block text-[10.5px] font-semibold text-slate-600 mb-0.5">
                  Section Heading
                </label>
                <input
                  type="text"
                  value={settings.planTitle || "Your plan"}
                  onChange={(e) => onChangeSettings({ planTitle: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10.5px] font-semibold text-slate-600 mb-0.5">
                    Doctor Name
                  </label>
                  <input
                    type="text"
                    value={settings.doctorName}
                    onChange={(e) => onChangeSettings({ doctorName: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-semibold text-slate-600 mb-0.5">
                    Qualification
                  </label>
                  <input
                    type="text"
                    value={settings.doctorQualification}
                    onChange={(e) =>
                      onChangeSettings({ doctorQualification: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10.5px] font-semibold text-slate-600 mb-0.5">
                    Clinic Name
                  </label>
                  <input
                    type="text"
                    value={settings.clinicName}
                    onChange={(e) => onChangeSettings({ clinicName: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-semibold text-slate-600 mb-0.5">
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
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10.5px] font-semibold text-slate-600 mb-0.5">
                  Clinic Address
                </label>
                <input
                  type="text"
                  value={settings.clinicAddress}
                  onChange={(e) =>
                    onChangeSettings({ clinicAddress: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10.5px] font-semibold text-slate-600 mb-0.5">
                    Footer Heading
                  </label>
                  <input
                    type="text"
                    value={settings.footerHeading}
                    onChange={(e) =>
                      onChangeSettings({ footerHeading: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-semibold text-slate-600 mb-0.5">
                    Footer CTA
                  </label>
                  <input
                    type="text"
                    value={settings.footerCta}
                    onChange={(e) => onChangeSettings({ footerCta: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10.5px] font-semibold text-slate-600 mb-0.5">
                  Footer Subtext
                </label>
                <input
                  type="text"
                  value={settings.footerSubtext}
                  onChange={(e) =>
                    onChangeSettings({ footerSubtext: e.target.value })
                  }
                  className="w-full rounded-[4px] border border-slate-200 px-3 py-1.5 text-xs"
                />
              </div>

              {/* Doctor E-Signature */}
              <div className="rounded-[4px] border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900">Doctor E-Signature</div>
                    <div className="text-[10.5px] text-slate-500">
                      Draw, type cursive, or upload stamp image
                    </div>
                  </div>
                  {onOpenSignatureModal && (
                    <button
                      type="button"
                      onClick={onOpenSignatureModal}
                      className="inline-flex items-center gap-1 rounded-[4px] bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
                    >
                      <PenTool className="h-3 w-3" />
                      <span>{(effectiveSignatureUrl ?? settings.signatureUrl) ? "Change" : "Add Sign"}</span>
                    </button>
                  )}
                </div>

                {(effectiveSignatureUrl ?? settings.signatureUrl) && (
                  <div className="rounded-[4px] border border-slate-200 bg-white p-2 flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={effectiveSignatureUrl ?? settings.signatureUrl}
                      alt="Doctor E-Signature"
                      className="max-h-14 max-w-full object-contain"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                    Signatory Label
                  </label>
                  <input
                    type="text"
                    value={settings.signatureLabel || "Authorized Signatory"}
                    onChange={(e) =>
                      onChangeSettings({ signatureLabel: e.target.value })
                    }
                    className="w-full rounded-[4px] border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Sticky Save Footer */}
        <div className="border-t border-slate-200 bg-slate-50 px-5 py-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Done
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onSaveDefaults}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 px-4 py-2 text-xs font-bold text-white shadow-sm disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? "Saving..." : "Save as Default"}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
