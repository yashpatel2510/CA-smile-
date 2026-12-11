"use client";

import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Calendar, MapPin, PenTool, Phone, Pill, Plus, Smile, Trash2 } from "lucide-react";
import {
  PaymentMethod,
  PharmacyInvoiceItem,
  PharmacyInvoiceTemplate,
  PharmacyPaperSize,
  PharmacyPrintMode,
  PharmacySettings,
} from "@/types/pharmacy";
import { getPharmacyItemLineTotal } from "@/lib/pharmacy/pharmacy-math";

const PAYMENT_METHODS: PaymentMethod[] = ["Cash", "UPI", "Card", "Split"];
const PAYMENT_STATUSES = ["PAID", "PARTIAL", "PENDING"];
const FOOD_OPTIONS = [
  "After food",
  "Before food",
  "With food",
  "Empty stomach",
  "At bedtime",
  "Twice daily",
  "Apply locally",
  "Rinse & spit",
];

/**
 * Produces a static, print/PDF-ready clone of #pharmacy-printable-sheet with all
 * interactive form controls (<input>, <textarea>, <select>) flattened to plain text
 * and all .pharmacy-edit-only badges/buttons stripped.
 */
export function cloneCleanPrintableSheet(source: HTMLElement): HTMLElement {
  if (document.activeElement instanceof HTMLElement && source.contains(document.activeElement)) {
    document.activeElement.blur();
  }

  const clone = source.cloneNode(true) as HTMLElement;
  const srcFields = Array.from(source.querySelectorAll("input, textarea, select"));
  const cloneFields = Array.from(clone.querySelectorAll("input, textarea, select"));

  cloneFields.forEach((field, idx) => {
    const srcField = srcFields[idx];
    const span = document.createElement("span");
    span.className = field.className
      .replace(/\bborder\S*/g, "")
      .replace(/\bbg-\S+/g, "")
      .replace(/\bcursor-\S+/g, "");
    if (srcField instanceof HTMLSelectElement) {
      span.textContent = srcField.options[srcField.selectedIndex]?.text || srcField.value || "";
    } else if (srcField instanceof HTMLInputElement || srcField instanceof HTMLTextAreaElement) {
      span.textContent = srcField.value || "";
    }
    field.parentNode?.replaceChild(span, field);
  });

  clone.querySelectorAll(".pharmacy-edit-only").forEach((el) => el.remove());
  clone.style.transform = "none";
  clone.style.margin = "0 auto";
  clone.style.boxShadow = "none";
  return clone;
}

/**
 * Prints #pharmacy-printable-sheet via a body-level @media print portal so both
 * mobile browsers (iOS Safari, Android Chrome) and desktop browsers print crisp A4/A5/Thermal sheets
 * without hidden-iframe failures, admin shell clipping, or preview transform scaling.
 */
export function printPharmacySheet(paperSize: PharmacyPaperSize) {
  const sheet = document.getElementById("pharmacy-printable-sheet");
  if (!sheet) {
    window.print();
    return;
  }

  // Clean up any leftover portal from an interrupted print
  document.getElementById("pharmacy-print-portal")?.remove();
  document.getElementById("pharmacy-print-style")?.remove();

  const clone = cloneCleanPrintableSheet(sheet);
  clone.id = "pharmacy-printable-sheet-print";

  const pageSizeCss =
    paperSize === "thermal_80"
      ? "80mm auto"
      : paperSize === "a5"
      ? "A5 portrait"
      : "A4 portrait";
  const pageMarginCss = paperSize === "thermal_80" ? "2mm" : "8mm";
  const sheetMinH =
    paperSize === "thermal_80" ? "auto" : paperSize === "a5" ? "192mm" : "279mm";

  const styleEl = document.createElement("style");
  styleEl.id = "pharmacy-print-style";
  styleEl.textContent = `
    #pharmacy-print-portal {
      display: none;
    }
    @media print {
      @page {
        size: ${pageSizeCss};
        margin: ${pageMarginCss};
      }
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        height: auto !important;
        overflow: visible !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      body > *:not(#pharmacy-print-portal) {
        display: none !important;
      }
      #pharmacy-print-portal {
        display: block !important;
        position: static !important;
        width: 100% !important;
        background: #ffffff !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      #pharmacy-printable-sheet-print {
        width: 100% !important;
        max-width: 100% !important;
        min-height: ${sheetMinH} !important;
        margin: 0 !important;
        box-shadow: none !important;
        border-radius: 0 !important;
        transform: none !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      #pharmacy-printable-sheet-print * {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .pharmacy-edit-only {
        display: none !important;
      }
    }
  `;

  const portal = document.createElement("div");
  portal.id = "pharmacy-print-portal";
  portal.appendChild(clone);

  document.head.appendChild(styleEl);
  document.body.appendChild(portal);

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    window.removeEventListener("afterprint", onAfterPrint);
    portal.remove();
    styleEl.remove();
  };

  const onAfterPrint = () => {
    setTimeout(cleanup, 350);
  };
  window.addEventListener("afterprint", onAfterPrint);

  const runPrint = async () => {
    const imgs = Array.from(clone.querySelectorAll("img"));
    await Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((res) => {
              img.onload = () => res();
              img.onerror = () => res();
              setTimeout(res, 900);
            })
      )
    );
    window.focus();
    window.print();
    // Safety cleanup if a mobile browser does not fire afterprint reliably
    setTimeout(cleanup, 60_000);
  };

  requestAnimationFrame(() => {
    setTimeout(() => {
      void runPrint();
    }, 100);
  });
}

function RealWhatsAppQr({ phone, size = 46 }: { phone: string; size?: number }) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    const digits = (phone || "").replace(/\D/g, "");
    const normalizedDigits = digits.length === 10 ? `91${digits}` : digits || "917226098074";
    const waUrl = `https://wa.me/${normalizedDigits}?text=${encodeURIComponent(
      "Hi CA Smile Dental Clinic"
    )}`;

    QRCode.toDataURL(waUrl, {
      width: size * 3,
      margin: 1,
      color: {
        dark: "#0b192c",
        light: "#ffffff",
      },
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl("");
      });

    return () => {
      active = false;
    };
  }, [phone, size]);

  if (!dataUrl) {
    return (
      <div
        className="bg-slate-100 rounded border border-slate-200 flex items-center justify-center text-[7px] font-mono text-slate-400"
        style={{ width: size, height: size }}
      >
        QR
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={dataUrl}
      alt={`WhatsApp QR for ${phone}`}
      width={size}
      height={size}
      className="block rounded-sm"
      style={{ width: size, height: size }}
    />
  );
}

interface InlineTextFieldProps {
  value: string;
  onCommit?: (next: string) => void;
  editable?: boolean;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  multiline?: boolean;
  darkSurface?: boolean;
  title?: string;
}

function InlineTextField({
  value,
  onCommit,
  editable,
  placeholder = "Click to edit",
  className = "",
  inputClassName = "",
  multiline = false,
  darkSurface = false,
  title,
}: InlineTextFieldProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  if (!editable || !onCommit) {
    return <span className={className}>{value || placeholder}</span>;
  }

  const commit = () => {
    setEditing(false);
    const trimmed = draft;
    if (trimmed !== value) {
      onCommit(trimmed);
    }
  };

  if (editing) {
    const baseInputCls = darkSurface
      ? "bg-white/95 text-slate-900 border border-teal-400 rounded-[3px] px-1.5 py-0.5 outline-none"
      : "bg-white text-slate-950 border border-teal-500 rounded-[3px] px-1.5 py-0.5 outline-none shadow-sm";

    if (multiline) {
      return (
        <textarea
          ref={inputRef as React.RefObject<HTMLTextAreaElement>}
          value={draft}
          rows={2}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setDraft(value);
              setEditing(false);
            } else if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              commit();
            }
          }}
          className={`w-full resize-none font-inherit leading-snug ${baseInputCls} ${inputClassName}`}
        />
      );
    }

    return (
      <input
        ref={inputRef as React.RefObject<HTMLInputElement>}
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setDraft(value);
            setEditing(false);
          } else if (e.key === "Enter") {
            e.preventDefault();
            commit();
          }
        }}
        className={`w-full min-w-[60px] font-inherit leading-tight ${baseInputCls} ${inputClassName}`}
      />
    );
  }

  const hoverCls = darkSurface
    ? "hover:bg-white/15 hover:outline hover:outline-1 hover:outline-dashed hover:outline-teal-300/80"
    : "hover:bg-teal-50/90 hover:outline hover:outline-1 hover:outline-dashed hover:outline-teal-500/70";

  const isEmpty = !value || !value.trim();

  return (
    <span
      role="button"
      tabIndex={0}
      title={title || "Click to edit"}
      onClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setEditing(true);
        }
      }}
      className={`cursor-text rounded-[2px] transition-colors inline-block max-w-full ${hoverCls} ${className}`}
    >
      {isEmpty ? (
        <span className="pharmacy-edit-only italic opacity-60 font-normal">
          {placeholder}
        </span>
      ) : (
        value
      )}
    </span>
  );
}

interface InlineNumberFieldProps {
  value: number;
  displayText: string;
  onCommit?: (next: number) => void;
  editable?: boolean;
  allowDecimal?: boolean;
  min?: number;
  className?: string;
  alignRight?: boolean;
  title?: string;
}

function InlineNumberField({
  value,
  displayText,
  onCommit,
  editable,
  allowDecimal = true,
  min = 0,
  className = "",
  alignRight = false,
  title = "Click to change amount/number",
}: InlineNumberFieldProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!editing) {
      setDraft(allowDecimal ? String(Number(value.toFixed(2))) : String(Math.round(value)));
    }
  }, [value, editing, allowDecimal]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  if (!editable || !onCommit) {
    return <span className={className}>{displayText}</span>;
  }

  const commit = () => {
    setEditing(false);
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(min, parsed);
    onCommit(allowDecimal ? clamped : Math.round(clamped));
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="number"
        inputMode={allowDecimal ? "decimal" : "numeric"}
        step={allowDecimal ? "any" : "1"}
        min={min}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setEditing(false);
          } else if (e.key === "Enter") {
            e.preventDefault();
            commit();
          }
        }}
        className={`w-20 rounded-[3px] border border-teal-500 bg-white px-1.5 py-0.5 text-slate-950 font-mono text-[11px] font-bold outline-none shadow-sm ${
          alignRight ? "text-right" : "text-left"
        }`}
      />
    );
  }

  return (
    <span
      role="button"
      tabIndex={0}
      title={title}
      onClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setEditing(true);
        }
      }}
      className={`cursor-pointer rounded-[2px] hover:bg-teal-50 hover:text-teal-900 hover:outline hover:outline-1 hover:outline-dashed hover:outline-teal-500/75 transition-colors inline-block ${className}`}
    >
      {displayText}
    </span>
  );
}

export interface InvoiceInlinePatch {
  invoiceNumber?: string;
  patientName?: string;
  ageSex?: string;
  phone?: string;
  seenOn?: string;
  vitals?: string;
  diagnosis?: string;
  toothNote?: string;
  durationSummary?: string;
  paymentMethod?: PaymentMethod;
  paymentStatusLabel?: string;
  discountPercent?: number;
  flatDiscountAmount?: number | null;
  customGrandTotal?: number | null;
  customAmountPaid?: number | null;
  careInstructions?: string;
}

export interface PharmacyInvoicePreviewProps {
  settings: PharmacySettings;
  paperSize: PharmacyPaperSize;
  printMode: PharmacyPrintMode;
  invoiceTemplate?: PharmacyInvoiceTemplate;
  invoiceNumber: string;
  patientName: string;
  ageSex: string;
  phone: string;
  seenOn: string;
  vitals: string;
  chiefComplaint: string[];
  diagnosis: string;
  toothNote: string;
  durationSummary: string;
  items: PharmacyInvoiceItem[];
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  roundOff: number;
  grandTotal: number;
  amountPaid: number;
  paymentMethod: PaymentMethod;
  paymentStatusLabel?: string;
  signatureUrl?: string;
  signatureLabel?: string;
  careInstructions?: string;
  editable?: boolean;
  onUpdateSettings?: (patch: Partial<PharmacySettings>) => void;
  onUpdateInvoiceFields?: (patch: InvoiceInlinePatch) => void;
  onUpdateItem?: (id: string, patch: Partial<PharmacyInvoiceItem>) => void;
  onAddItem?: () => void;
  onAddOutsideItem?: () => void;
  onRemoveItem?: (id: string) => void;
  onOpenSignatureModal?: () => void;
}

export function PharmacyInvoicePreview({
  settings,
  paperSize,
  printMode,
  invoiceTemplate,
  invoiceNumber,
  patientName,
  ageSex,
  phone,
  seenOn,
  vitals,
  chiefComplaint,
  diagnosis,
  toothNote,
  durationSummary,
  items,
  subtotal,
  discountPercent,
  discountAmount,
  roundOff,
  grandTotal,
  amountPaid,
  paymentMethod,
  paymentStatusLabel = "PAID",
  signatureUrl,
  signatureLabel,
  careInstructions,
  editable = false,
  onUpdateSettings,
  onUpdateInvoiceFields,
  onUpdateItem,
  onAddItem,
  onAddOutsideItem,
  onRemoveItem,
  onOpenSignatureModal,
}: PharmacyInvoicePreviewProps) {
  const isDotMatrix = settings.dotMatrixMode;
  const activeTemplate: PharmacyInvoiceTemplate =
    invoiceTemplate || settings.invoiceTemplate || "modern-clinic";
  const isThermal = paperSize === "thermal_80";
  const billedItems = items.filter((it) => !it.buyOutside);
  const outsideItems = items.filter((it) => Boolean(it.buyOutside));
  const showSchedule = printMode !== "invoice";
  const showPrices = printMode !== "rx" && (printMode === "invoice" || settings.showPricesOnRx);
  const showRateCol = showPrices && settings.showRateColumn === true;

  const effectiveSignatureUrl =
    signatureUrl !== undefined ? signatureUrl : settings.signatureUrl || "";
  const effectiveSignatureLabel =
    signatureLabel || settings.signatureLabel || "Authorized Signatory";

  const currency = isDotMatrix ? "Rs. " : "₹";
  const formatAmt = (val: number) => `${currency}${val.toFixed(2)}`;
  const balanceDue = Math.max(0, Number((grandTotal - amountPaid).toFixed(2)));

  const widthClass =
    paperSize === "thermal_80"
      ? "w-[80mm] max-w-full"
      : paperSize === "a5"
      ? "w-[148mm]"
      : "w-[210mm]";

  const minHeightStyle =
    paperSize === "thermal_80" ? "auto" : paperSize === "a5" ? "440px" : "520px";

  const maxDuration = Math.max(1, ...items.map((item) => Number(item.durationDays) || 1));

  const patchSettings = onUpdateSettings
    ? (patch: Partial<PharmacySettings>) => onUpdateSettings(patch)
    : undefined;
  const patchInvoice = onUpdateInvoiceFields
    ? (patch: InvoiceInlinePatch) => onUpdateInvoiceFields(patch)
    : undefined;

  const handleEditItemLineTotal = (med: PharmacyInvoiceItem, newTotal: number) => {
    if (!onUpdateItem) return;
    const qty = Number(med.qty) || 0;
    const derivedUnit =
      qty > 0 ? Math.round((newTotal / qty) * 100) / 100 : Math.round(newTotal * 100) / 100;
    onUpdateItem(med.id, {
      customLineTotal: Math.round(newTotal * 100) / 100,
      unitPrice: derivedUnit,
    });
  };

  return (
    <div
      id="pharmacy-printable-sheet"
      className={`mx-auto flex flex-col justify-between bg-white text-slate-900 shadow-2xl transition-all ${widthClass} ${
        isDotMatrix ? "font-mono text-black tracking-tight" : "font-sans"
      } ${
        !isDotMatrix && activeTemplate === "structured-receipt"
          ? "border border-slate-300"
          : ""
      }`}
      style={{
        minHeight: minHeightStyle,
        backgroundColor: "#ffffff",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
    >
      <div>
        {/* ============================================================== */}
        {/* 1. HEADER SECTION (DOT-MATRIX / MODERN / MINIMAL / RECEIPT)    */}
        {/* ============================================================== */}
        {settings.showHeader !== false && (
          <>
            {isDotMatrix ? (
              <div className="border-b-2 border-dashed border-black px-4 py-3 text-black">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold uppercase">
                      <InlineTextField
                        value={settings.doctorName}
                        editable={editable}
                        placeholder="Doctor Name"
                        onCommit={(v) => patchSettings?.({ doctorName: v })}
                      />
                    </div>
                    <div className="text-[10px]">
                      <InlineTextField
                        value={settings.doctorQualification}
                        editable={editable}
                        placeholder="Qualification"
                        onCommit={(v) => patchSettings?.({ doctorQualification: v })}
                      />
                    </div>
                    <div className="text-[10px]">
                      <InlineTextField
                        value={settings.doctorSpecialty}
                        editable={editable}
                        placeholder="Specialty"
                        onCommit={(v) => patchSettings?.({ doctorSpecialty: v })}
                      />
                    </div>
                  </div>
                  <div className={isThermal ? "w-full pt-1" : "text-right max-w-[52%]"}>
                    <div className="text-xs font-bold uppercase">
                      <InlineTextField
                        value={settings.clinicName}
                        editable={editable}
                        placeholder="Clinic Name"
                        onCommit={(v) => patchSettings?.({ clinicName: v })}
                      />
                    </div>
                    <div className="text-[9.5px] leading-snug">
                      <InlineTextField
                        value={settings.clinicAddress}
                        editable={editable}
                        multiline
                        placeholder="Clinic Address"
                        onCommit={(v) => patchSettings?.({ clinicAddress: v })}
                      />
                    </div>
                    <div className="text-[10px] font-bold mt-0.5">
                      Ph:{" "}
                      <InlineTextField
                        value={settings.phone}
                        editable={editable}
                        placeholder="Phone"
                        onCommit={(v) => patchSettings?.({ phone: v })}
                      />
                    </div>
                    {(settings.drugLicenseNo || editable) && (
                      <div className="text-[9px]">
                        DL:{" "}
                        <InlineTextField
                          value={settings.drugLicenseNo || ""}
                          editable={editable}
                          placeholder="+ Add DL No."
                          onCommit={(v) => patchSettings?.({ drugLicenseNo: v })}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : activeTemplate === "classic-minimal" ? (
              <div
                className="px-5 py-4 border-b-2 border-slate-200 bg-white text-slate-900"
                style={{ borderTop: `4px solid ${settings.headerBgColor || "#0b192c"}` }}
              >
                <div
                  className={`flex flex-wrap items-start justify-between gap-3 ${
                    isThermal ? "text-center justify-center" : ""
                  }`}
                >
                  <div className="space-y-0.5">
                    <h2 className="text-lg font-extrabold tracking-tight text-slate-950">
                      <InlineTextField
                        value={settings.clinicName}
                        editable={editable}
                        placeholder="Clinic Name"
                        onCommit={(v) => patchSettings?.({ clinicName: v })}
                      />
                    </h2>
                    <p className="text-[10px] text-slate-600 max-w-md leading-snug">
                      <InlineTextField
                        value={settings.clinicAddress}
                        editable={editable}
                        multiline
                        placeholder="Clinic Address"
                        onCommit={(v) => patchSettings?.({ clinicAddress: v })}
                      />
                    </p>
                    <p className="text-[10.5px] font-semibold text-slate-800">
                      <InlineTextField
                        value={settings.phone}
                        editable={editable}
                        placeholder="Phone"
                        onCommit={(v) => patchSettings?.({ phone: v })}
                      />
                      {(settings.drugLicenseNo || editable) && (
                        <span>
                          {" "}
                          &bull; DL:{" "}
                          <InlineTextField
                            value={settings.drugLicenseNo || ""}
                            editable={editable}
                            placeholder="+ DL No."
                            onCommit={(v) => patchSettings?.({ drugLicenseNo: v })}
                          />
                        </span>
                      )}
                    </p>
                  </div>
                  <div
                    className={
                      isThermal
                        ? "w-full pt-1 border-t border-slate-100"
                        : "text-right space-y-0.5"
                    }
                  >
                    <div className="text-sm font-bold text-slate-900">
                      <InlineTextField
                        value={settings.doctorName}
                        editable={editable}
                        placeholder="Doctor Name"
                        onCommit={(v) => patchSettings?.({ doctorName: v })}
                      />
                    </div>
                    <div className="text-[10px] font-medium text-slate-600">
                      <InlineTextField
                        value={settings.doctorQualification}
                        editable={editable}
                        placeholder="Qualification"
                        onCommit={(v) => patchSettings?.({ doctorQualification: v })}
                      />
                    </div>
                    <div className="text-[10px] text-slate-500">
                      <InlineTextField
                        value={settings.doctorSpecialty}
                        editable={editable}
                        placeholder="Specialty"
                        onCommit={(v) => patchSettings?.({ doctorSpecialty: v })}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : activeTemplate === "structured-receipt" ? (
              <div className="px-5 py-4 border-b-2 border-slate-900 bg-slate-50 text-slate-900">
                <div
                  className={`flex items-center justify-between gap-3 ${
                    isThermal ? "flex-col text-center" : ""
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {settings.showLogo !== false && settings.logoUrl && !isThermal && (
                      <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={settings.logoUrl}
                          alt={settings.clinicName}
                          className="h-7 w-auto max-w-[95px] object-contain"
                        />
                      </div>
                    )}
                    <div>
                      <h2 className="text-base font-extrabold uppercase tracking-tight text-slate-950">
                        <InlineTextField
                          value={settings.clinicName}
                          editable={editable}
                          placeholder="Clinic Name"
                          onCommit={(v) => patchSettings?.({ clinicName: v })}
                        />
                      </h2>
                      <p className="text-[9.5px] text-slate-600 max-w-sm leading-snug">
                        <InlineTextField
                          value={settings.clinicAddress}
                          editable={editable}
                          multiline
                          placeholder="Clinic Address"
                          onCommit={(v) => patchSettings?.({ clinicAddress: v })}
                        />
                      </p>
                    </div>
                  </div>
                  <div className={isThermal ? "" : "text-right"}>
                    <div className="text-xs font-bold text-slate-900">
                      <InlineTextField
                        value={settings.doctorName}
                        editable={editable}
                        placeholder="Doctor Name"
                        onCommit={(v) => patchSettings?.({ doctorName: v })}
                      />
                    </div>
                    <div className="text-[9.5px] text-slate-600">
                      <InlineTextField
                        value={settings.doctorQualification}
                        editable={editable}
                        placeholder="Qualification"
                        onCommit={(v) => patchSettings?.({ doctorQualification: v })}
                      />
                    </div>
                    <div className="text-[10px] font-mono font-bold text-slate-800">
                      <InlineTextField
                        value={settings.phone}
                        editable={editable}
                        placeholder="Phone"
                        onCommit={(v) => patchSettings?.({ phone: v })}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* modern-clinic (Default Dark Navy Banner) */
              <div
                className="relative w-full px-4 py-3.5 sm:px-5 sm:py-4"
                style={{
                  backgroundColor: settings.headerBgColor || "#0b192c",
                  color: settings.headerTextColor || "#ffffff",
                  WebkitPrintColorAdjust: "exact",
                  printColorAdjust: "exact",
                }}
              >
                {isThermal ? (
                  <div className="space-y-1.5 text-center">
                    <h2 className="text-sm font-bold">
                      <InlineTextField
                        value={settings.clinicName}
                        editable={editable}
                        darkSurface
                        placeholder="Clinic Name"
                        onCommit={(v) => patchSettings?.({ clinicName: v })}
                      />
                    </h2>
                    <p className="text-[9px] opacity-85 leading-snug">
                      <InlineTextField
                        value={settings.clinicAddress}
                        editable={editable}
                        darkSurface
                        multiline
                        placeholder="Clinic Address"
                        onCommit={(v) => patchSettings?.({ clinicAddress: v })}
                      />
                    </p>
                    <p className="text-[10px] font-bold">
                      <InlineTextField
                        value={settings.phone}
                        editable={editable}
                        darkSurface
                        placeholder="Phone"
                        onCommit={(v) => patchSettings?.({ phone: v })}
                      />
                    </p>
                    <div className="pt-1 border-t border-white/15">
                      <div className="text-xs font-bold">
                        <InlineTextField
                          value={settings.doctorName}
                          editable={editable}
                          darkSurface
                          placeholder="Doctor Name"
                          onCommit={(v) => patchSettings?.({ doctorName: v })}
                        />
                      </div>
                      <div className="text-[9px] opacity-85">
                        <InlineTextField
                          value={settings.doctorQualification}
                          editable={editable}
                          darkSurface
                          placeholder="Qualification"
                          onCommit={(v) => patchSettings?.({ doctorQualification: v })}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-12 gap-3 items-center">
                    <div className="col-span-5 space-y-0.5">
                      <h2 className="text-base sm:text-lg font-bold tracking-tight leading-tight">
                        <InlineTextField
                          value={settings.doctorName}
                          editable={editable}
                          darkSurface
                          placeholder="Doctor Name"
                          onCommit={(v) => patchSettings?.({ doctorName: v })}
                        />
                      </h2>
                      <p className="text-[10px] sm:text-[11px] opacity-85 font-medium leading-tight">
                        <InlineTextField
                          value={settings.doctorQualification}
                          editable={editable}
                          darkSurface
                          placeholder="Qualification"
                          onCommit={(v) => patchSettings?.({ doctorQualification: v })}
                        />
                      </p>
                      <p className="text-[10px] opacity-75 font-semibold">
                        <InlineTextField
                          value={settings.doctorSpecialty}
                          editable={editable}
                          darkSurface
                          placeholder="Specialty"
                          onCommit={(v) => patchSettings?.({ doctorSpecialty: v })}
                        />
                      </p>
                    </div>

                    <div className="col-span-4 space-y-0.5">
                      <h3 className="text-xs sm:text-sm font-bold tracking-tight leading-tight">
                        <InlineTextField
                          value={settings.clinicName}
                          editable={editable}
                          darkSurface
                          placeholder="Clinic Name"
                          onCommit={(v) => patchSettings?.({ clinicName: v })}
                        />
                      </h3>
                      <div className="flex items-start gap-1 text-[9.5px] opacity-85 leading-snug">
                        <MapPin className="h-3 w-3 shrink-0 opacity-75 mt-0.5" />
                        <InlineTextField
                          value={settings.clinicAddress}
                          editable={editable}
                          darkSurface
                          multiline
                          placeholder="Clinic Address"
                          onCommit={(v) => patchSettings?.({ clinicAddress: v })}
                        />
                      </div>
                      {(settings.drugLicenseNo || editable) && (
                        <div className="pt-0.5 text-[8.5px] opacity-75">
                          DL:{" "}
                          <InlineTextField
                            value={settings.drugLicenseNo || ""}
                            editable={editable}
                            darkSurface
                            placeholder="+ Add DL No."
                            onCommit={(v) => patchSettings?.({ drugLicenseNo: v })}
                          />
                        </div>
                      )}
                    </div>

                    <div className="col-span-3 flex flex-col items-end justify-center space-y-1">
                      {settings.showLogo !== false && (
                        <div className="rounded-lg bg-white px-2.5 py-1 shadow-sm flex items-center justify-center">
                          {settings.logoUrl && !settings.logoUrl.includes("placeholder") ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={settings.logoUrl}
                              alt={settings.clinicName}
                              className="h-6 w-auto max-w-[95px] object-contain"
                            />
                          ) : (
                            <span className="text-xs font-black tracking-tight text-slate-900">
                              CA <span className="text-teal-600 font-normal">smile</span>
                            </span>
                          )}
                        </div>
                      )}
                      <span className="text-[9px] opacity-80">Call or WhatsApp</span>
                      <div className="flex items-center gap-1 font-bold text-xs sm:text-sm tracking-tight">
                        <Phone className="h-3 w-3 text-emerald-400 shrink-0" />
                        <InlineTextField
                          value={settings.phone}
                          editable={editable}
                          darkSurface
                          placeholder="Phone"
                          onCommit={(v) => patchSettings?.({ phone: v })}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* ============================================================== */}
        {/* 2. SUB-BAR (DURATION, INVOICE NO & MEDICINE COUNT)             */}
        {/* ============================================================== */}
        {settings.showSubBar !== false && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-[11px] font-semibold ${
              isDotMatrix
                ? "border-b border-black bg-white text-black"
                : "border-y border-slate-200 bg-slate-50/90 text-slate-700"
            }`}
          >
            <div className="flex items-center gap-1.5">
              {!isDotMatrix && <Calendar className="h-3.5 w-3.5 text-slate-600" />}
              <InlineTextField
                value={durationSummary || "Next 7 days"}
                editable={editable}
                placeholder="Duration summary"
                onCommit={(v) => patchInvoice?.({ durationSummary: v })}
              />
            </div>
            {showPrices && (
              <span className={isDotMatrix ? "font-bold" : "font-mono text-[10.5px] text-slate-800"}>
                INV:{" "}
                <InlineTextField
                  value={invoiceNumber}
                  editable={editable}
                  placeholder="CAS-PH-1001"
                  onCommit={(v) => patchInvoice?.({ invoiceNumber: v })}
                />
              </span>
            )}
            <div className="flex items-center gap-1.5">
              {!isDotMatrix && <Pill className="h-3.5 w-3.5 text-slate-600" />}
              <span>
                {items.length} {items.length === 1 ? "medicine" : "medicines"}
              </span>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* 3. PATIENT DEMOGRAPHICS & VITALS STRIP                         */}
        {/* ============================================================== */}
        <div className="px-4 py-3">
          <div
            className={`mb-2.5 pb-2 text-[10.5px] ${
              isDotMatrix
                ? "border-b border-dashed border-black"
                : activeTemplate === "structured-receipt"
                ? "rounded-lg border border-slate-200 bg-slate-50/50 p-2.5"
                : "border-b border-slate-300"
            }`}
          >
            <div className={`grid gap-2 ${isThermal ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4"}`}>
              <div>
                <span className={`block text-[9px] font-medium ${isDotMatrix ? "text-black" : "text-slate-400"}`}>
                  Patient
                </span>
                <strong className="font-bold">
                  <InlineTextField
                    value={patientName || "Walk-in Patient"}
                    editable={editable}
                    placeholder="Patient Name"
                    onCommit={(v) => patchInvoice?.({ patientName: v })}
                  />
                </strong>
              </div>
              {settings.showPatientAge !== false && (
                <div>
                  <span className={`block text-[9px] font-medium ${isDotMatrix ? "text-black" : "text-slate-400"}`}>
                    Age, sex
                  </span>
                  <strong className="font-bold">
                    <InlineTextField
                      value={ageSex}
                      editable={editable}
                      placeholder="— (click)"
                      onCommit={(v) => patchInvoice?.({ ageSex: v })}
                    />
                  </strong>
                </div>
              )}
              {settings.showPatientPhone !== false && (
                <div>
                  <span className={`block text-[9px] font-medium ${isDotMatrix ? "text-black" : "text-slate-400"}`}>
                    Phone
                  </span>
                  <strong className="font-bold">
                    <InlineTextField
                      value={phone}
                      editable={editable}
                      placeholder="— (click to add)"
                      onCommit={(v) => patchInvoice?.({ phone: v })}
                    />
                  </strong>
                </div>
              )}
              {settings.showSeenOn !== false && (
                <div>
                  <span className={`block text-[9px] font-medium ${isDotMatrix ? "text-black" : "text-slate-400"}`}>
                    Seen on
                  </span>
                  <strong className="font-bold">
                    <InlineTextField
                      value={seenOn}
                      editable={editable}
                      placeholder="Date / Time"
                      onCommit={(v) => patchInvoice?.({ seenOn: v })}
                    />
                  </strong>
                </div>
              )}
            </div>

            {(vitals?.trim() || editable) && (
              <div
                className={`mt-2 pt-1.5 flex items-center gap-2 text-[10px] ${
                  !vitals?.trim() ? "pharmacy-edit-only" : ""
                } ${isDotMatrix ? "border-t border-dotted border-black" : "border-t border-slate-100"}`}
              >
                <span
                  className={`uppercase tracking-wider text-[9px] font-semibold ${
                    isDotMatrix ? "text-black" : "text-slate-400"
                  }`}
                >
                  Vitals
                </span>
                <span className="font-bold font-mono flex-1">
                  <InlineTextField
                    value={vitals}
                    editable={editable}
                    placeholder="+ Add vitals / BP / allergy note (optional)"
                    onCommit={(v) => patchInvoice?.({ vitals: v })}
                  />
                </span>
              </div>
            )}
          </div>

          {settings.showChiefComplaint && (chiefComplaint.length > 0 || diagnosis || toothNote || editable) && (
            <div
              className={`grid gap-3 py-2 mb-2 text-[10.5px] ${
                isThermal ? "grid-cols-1" : "grid-cols-12"
              } ${isDotMatrix ? "border-b border-dashed border-black" : "border-b border-slate-200"}`}
            >
              {chiefComplaint.length > 0 && (
                <div className={isThermal ? "" : "col-span-7"}>
                  <h4 className="font-bold text-xs mb-1">Chief Complaint</h4>
                  <ul className="list-disc list-inside space-y-0.5">
                    {chiefComplaint.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
              {(diagnosis || toothNote || editable) && (
                <div className={isThermal ? "" : "col-span-5"}>
                  {(diagnosis || editable) && (
                    <div className={!diagnosis ? "pharmacy-edit-only" : ""}>
                      <h4 className="font-bold text-xs mb-1">Diagnosis</h4>
                      <p className="font-bold text-xs leading-snug">
                        <InlineTextField
                          value={diagnosis}
                          editable={editable}
                          placeholder="+ Click to add diagnosis"
                          onCommit={(v) => patchInvoice?.({ diagnosis: v })}
                        />
                      </p>
                    </div>
                  )}
                  {settings.showToothDiagram && (toothNote || editable) && (
                    <span
                      className={`mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 text-[9.5px] font-bold ${
                        !toothNote ? "pharmacy-edit-only" : ""
                      } ${isDotMatrix ? "border border-black text-black" : "rounded bg-teal-100 text-teal-900"}`}
                    >
                      {!isDotMatrix && <Smile className="h-3 w-3" />}
                      <InlineTextField
                        value={toothNote}
                        editable={editable}
                        placeholder="+ Tooth No."
                        onCommit={(v) => patchInvoice?.({ toothNote: v })}
                      />
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* 4. MEDICINE PLAN & INVOICE TABLE (CLICK ANYTHING TO EDIT)      */}
          {/* ============================================================== */}
          <div className="py-1.5">
            <div className="flex items-center justify-between mb-1.5">
              <h3 className="font-bold text-sm">
                <InlineTextField
                  value={printMode === "invoice" ? "Pharmacy Invoice" : settings.planTitle || "Your plan"}
                  editable={editable && printMode !== "invoice"}
                  placeholder="Your plan"
                  onCommit={(v) => patchSettings?.({ planTitle: v })}
                />
              </h3>
              {showPrices && settings.showPaymentStatus !== false && (
                <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide">
                  <span>Mode:</span>
                  {editable && patchInvoice ? (
                    <select
                      aria-label="Payment mode"
                      value={paymentMethod}
                      onChange={(e) =>
                        patchInvoice({ paymentMethod: e.target.value as PaymentMethod })
                      }
                      className="rounded-[3px] border border-slate-200 bg-white px-1 py-0.5 text-[10px] font-bold uppercase text-slate-900 cursor-pointer hover:border-teal-500"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span>{paymentMethod}</span>
                  )}
                </div>
              )}
            </div>

            {items.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg space-y-2">
                <p>Add medicines from the POS panel or click below to insert a clinic or outside-chemist row.</p>
                {editable && (onAddItem || onAddOutsideItem) && (
                  <div className="pharmacy-edit-only flex flex-wrap items-center justify-center gap-2">
                    {onAddItem && (
                      <button
                        type="button"
                        onClick={onAddItem}
                        className="inline-flex items-center gap-1 rounded-[4px] bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Clinic Item
                      </button>
                    )}
                    {onAddOutsideItem && (
                      <button
                        type="button"
                        onClick={onAddOutsideItem}
                        className="inline-flex items-center gap-1 rounded-[4px] border border-amber-400 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Buy Outside Rx
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : billedItems.length === 0 ? null : isThermal ? (
              <div className="divide-y divide-dashed divide-slate-300 text-[10px]">
                {billedItems.map((med, idx) => {
                  const lineTotal = getPharmacyItemLineTotal(med);
                  return (
                    <div key={med.id || idx} className="py-1.5 space-y-1">
                      <div className="flex justify-between font-bold gap-2 items-start">
                        <div className="flex-1 min-w-0">
                          <InlineTextField
                            value={med.name}
                            editable={editable}
                            placeholder="Medicine name"
                            onCommit={(v) => onUpdateItem?.(med.id, { name: v })}
                          />{" "}
                          <span className="font-normal text-slate-600">
                            (
                            <InlineTextField
                              value={med.form}
                              editable={editable}
                              placeholder="1 Tab"
                              onCommit={(v) => onUpdateItem?.(med.id, { form: v })}
                            />
                            )
                          </span>
                        </div>
                        <span className="shrink-0">
                          Qty{" "}
                          <InlineNumberField
                            value={Number(med.qty) || 0}
                            displayText={String(med.qty)}
                            allowDecimal={false}
                            min={1}
                            editable={editable}
                            alignRight
                            onCommit={(n) => onUpdateItem?.(med.id, { qty: n, customLineTotal: undefined })}
                          />
                        </span>
                      </div>
                      {showSchedule && (
                        <div className="text-[9.5px] flex flex-wrap items-center gap-1">
                          {med.specialSchedule ? (
                            <InlineTextField
                              value={med.specialSchedule}
                              editable={editable}
                              placeholder="Schedule"
                              onCommit={(v) => onUpdateItem?.(med.id, { specialSchedule: v })}
                            />
                          ) : editable && onUpdateItem ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onUpdateItem(med.id, { morn: !med.morn })}
                                className="px-1 border border-slate-300 rounded-[2px] font-mono"
                              >
                                M:{med.morn ? "1" : "0"}
                              </button>
                              <button
                                type="button"
                                onClick={() => onUpdateItem(med.id, { noon: !med.noon })}
                                className="px-1 border border-slate-300 rounded-[2px] font-mono"
                              >
                                N:{med.noon ? "1" : "0"}
                              </button>
                              <button
                                type="button"
                                onClick={() => onUpdateItem(med.id, { night: !med.night })}
                                className="px-1 border border-slate-300 rounded-[2px] font-mono"
                              >
                                Ni:{med.night ? "1" : "0"}
                              </button>
                            </span>
                          ) : (
                            <span>
                              {med.morn ? "1" : "0"}-{med.noon ? "1" : "0"}-{med.night ? "1" : "0"}
                            </span>
                          )}{" "}
                          &bull;{" "}
                          <InlineTextField
                            value={med.food}
                            editable={editable}
                            placeholder="After food"
                            onCommit={(v) => onUpdateItem?.(med.id, { food: v })}
                          />{" "}
                          &bull;{" "}
                          <InlineNumberField
                            value={Number(med.durationDays) || 1}
                            displayText={`${med.durationDays}d`}
                            allowDecimal={false}
                            min={1}
                            editable={editable}
                            onCommit={(n) => onUpdateItem?.(med.id, { durationDays: n })}
                          />
                        </div>
                      )}
                      {(med.instruction || editable) && (
                        <div className={`text-[9px] italic ${!med.instruction ? "pharmacy-edit-only" : ""}`}>
                          <InlineTextField
                            value={med.instruction}
                            editable={editable}
                            placeholder="+ instruction note"
                            onCommit={(v) => onUpdateItem?.(med.id, { instruction: v })}
                          />
                        </div>
                      )}
                      {showPrices && (
                        <div className="flex justify-between items-center font-mono text-[9.5px]">
                          <span>Amount:</span>
                          <div className="flex items-center gap-2">
                            <InlineNumberField
                              value={lineTotal}
                              displayText={formatAmt(lineTotal)}
                              editable={editable}
                              alignRight
                              className="font-bold"
                              onCommit={(n) => handleEditItemLineTotal(med, n)}
                            />
                            {editable && onRemoveItem && (
                              <button
                                type="button"
                                onClick={() => onRemoveItem(med.id)}
                                title="Remove row"
                                className="pharmacy-edit-only text-slate-400 hover:text-red-600"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <table
                className={`w-full text-left text-[11px] border-collapse ${
                  !isDotMatrix && activeTemplate === "structured-receipt"
                    ? "border border-slate-200"
                    : ""
                }`}
              >
                <thead>
                  <tr
                    className={`text-[9.5px] font-bold uppercase ${
                      isDotMatrix
                        ? "border-b border-black text-black"
                        : activeTemplate === "structured-receipt"
                        ? "bg-slate-100 border-b border-slate-300 text-slate-700"
                        : "border-b border-slate-300 text-slate-500"
                    }`}
                  >
                    {!isDotMatrix && activeTemplate === "structured-receipt" && (
                      <th className="py-2 px-2 w-7 text-center">#</th>
                    )}
                    <th className={activeTemplate === "structured-receipt" ? "py-2 px-2" : "pb-1.5"}>
                      Medicine
                    </th>
                    {showSchedule && (
                      <>
                        <th className="pb-1.5 py-1.5 text-center w-10">Morn</th>
                        <th className="pb-1.5 py-1.5 text-center w-10">Noon</th>
                        <th className="pb-1.5 py-1.5 text-center w-10">Night</th>
                        <th className="pb-1.5 py-1.5">Food</th>
                        <th className="pb-1.5 py-1.5">How long</th>
                      </>
                    )}
                    <th
                      className={`pb-1.5 py-1.5 text-right pr-3 ${
                        activeTemplate === "structured-receipt" ? "px-2.5" : ""
                      }`}
                    >
                      Qty
                    </th>
                    {showRateCol && (
                      <th
                        className={`pb-1.5 py-1.5 text-right pr-3 ${
                          activeTemplate === "structured-receipt" ? "px-2.5" : ""
                        }`}
                      >
                        Rate
                      </th>
                    )}
                    {showPrices && (
                      <th
                        className={`pb-1.5 py-1.5 text-right pl-2 ${
                          activeTemplate === "structured-receipt" ? "px-2.5" : ""
                        }`}
                      >
                        Amount
                      </th>
                    )}
                    {editable && onRemoveItem && (
                      <th className="pharmacy-edit-only pb-1.5 py-1.5 w-6" aria-label="Row actions" />
                    )}
                  </tr>
                </thead>
                <tbody className={isDotMatrix ? "divide-y divide-dotted divide-black" : "divide-y divide-slate-100"}>
                  {billedItems.map((med, idx) => {
                    const lineTotal = getPharmacyItemLineTotal(med);
                    const barPct = Math.min(
                      100,
                      Math.max(20, Math.round(((med.durationDays || 1) / maxDuration) * 100))
                    );
                    return (
                      <tr key={med.id || idx} className="align-middle group">
                        {!isDotMatrix && activeTemplate === "structured-receipt" && (
                          <td className="py-2 px-2 text-center font-mono text-[10px] text-slate-500">
                            {idx + 1}
                          </td>
                        )}
                        <td className={`py-2 pr-2 ${activeTemplate === "structured-receipt" ? "px-2" : ""}`}>
                          <div className="font-bold text-[11px] leading-tight">
                            <InlineTextField
                              value={med.name}
                              editable={editable}
                              placeholder="Enter medicine / item name"
                              onCommit={(v) => onUpdateItem?.(med.id, { name: v })}
                            />{" "}
                            <span
                              className={`font-normal text-[10px] ${
                                isDotMatrix ? "text-black" : "text-slate-500"
                              }`}
                            >
                              <InlineTextField
                                value={med.form}
                                editable={editable}
                                placeholder="1 Tab"
                                onCommit={(v) => onUpdateItem?.(med.id, { form: v })}
                              />
                            </span>
                          </div>
                          {(med.instruction || editable) && (
                            <div
                              className={`text-[9px] italic mt-0.5 leading-snug ${
                                !med.instruction ? "pharmacy-edit-only" : ""
                              } ${isDotMatrix ? "text-black" : "text-slate-500"}`}
                            >
                              <InlineTextField
                                value={med.instruction}
                                editable={editable}
                                placeholder="+ Add instruction note"
                                onCommit={(v) => onUpdateItem?.(med.id, { instruction: v })}
                              />
                            </div>
                          )}
                          {showPrices &&
                            settings.showBatchNumber !== false &&
                            (med.batchNumber || editable) && (
                              <div
                                className={`text-[8.5px] font-mono mt-0.5 ${
                                  !med.batchNumber ? "pharmacy-edit-only" : ""
                                } ${isDotMatrix ? "text-black" : "text-slate-400"}`}
                              >
                                Batch:{" "}
                                <InlineTextField
                                  value={med.batchNumber || ""}
                                  editable={editable}
                                  placeholder="—"
                                  onCommit={(v) => onUpdateItem?.(med.id, { batchNumber: v })}
                                />
                              </div>
                            )}
                        </td>

                        {showSchedule && (
                          <>
                            {med.specialSchedule ? (
                              <td colSpan={3} className="py-2 text-center">
                                <span
                                  className={`inline-block px-2 py-0.5 font-bold text-[9px] ${
                                    isDotMatrix
                                      ? "border border-black text-black"
                                      : "rounded-full border border-slate-900 text-slate-900"
                                  }`}
                                >
                                  <InlineTextField
                                    value={med.specialSchedule}
                                    editable={editable}
                                    placeholder="Schedule"
                                    onCommit={(v) => onUpdateItem?.(med.id, { specialSchedule: v })}
                                  />
                                </span>
                              </td>
                            ) : (
                              <>
                                {(
                                  [
                                    { key: "morn", active: med.morn },
                                    { key: "noon", active: med.noon },
                                    { key: "night", active: med.night },
                                  ] as const
                                ).map((slot) => (
                                  <td key={slot.key} className="py-2 text-center">
                                    <button
                                      type="button"
                                      disabled={!editable || !onUpdateItem}
                                      onClick={() =>
                                        onUpdateItem?.(med.id, { [slot.key]: !slot.active })
                                      }
                                      title={
                                        editable
                                          ? `Click to toggle ${slot.key} dose`
                                          : undefined
                                      }
                                      className={`inline-flex items-center justify-center rounded-full transition ${
                                        editable && onUpdateItem
                                          ? "cursor-pointer hover:scale-110 p-0.5"
                                          : "cursor-default"
                                      }`}
                                    >
                                      {isDotMatrix ? (
                                        <span className="font-bold text-[10px]">
                                          {slot.active ? "[X]" : "-"}
                                        </span>
                                      ) : slot.active ? (
                                        <span
                                          className="inline-flex h-4 w-4 items-center justify-center rounded-full"
                                          style={{
                                            backgroundColor: "#020617",
                                            color: "#ffffff",
                                            WebkitPrintColorAdjust: "exact",
                                            printColorAdjust: "exact",
                                          }}
                                        >
                                          <svg
                                            width="10"
                                            height="10"
                                            viewBox="0 0 16 16"
                                            fill="none"
                                            xmlns="http://www.w3.org/2000/svg"
                                            aria-hidden="true"
                                          >
                                            <path
                                              d="M3 8.5L6.5 12L13 4.5"
                                              stroke="#ffffff"
                                              strokeWidth="2.6"
                                              strokeLinecap="round"
                                              strokeLinejoin="round"
                                            />
                                          </svg>
                                        </span>
                                      ) : (
                                        <span className="text-slate-400 font-bold">&ndash;</span>
                                      )}
                                    </button>
                                  </td>
                                ))}
                              </>
                            )}

                            <td className="py-2 text-[10.5px] whitespace-nowrap pr-2">
                              {editable && onUpdateItem ? (
                                <select
                                  aria-label={`Food timing for ${med.name}`}
                                  value={
                                    FOOD_OPTIONS.includes(med.food) ? med.food : FOOD_OPTIONS[0]
                                  }
                                  onChange={(e) =>
                                    onUpdateItem(med.id, { food: e.target.value })
                                  }
                                  className="bg-transparent border border-transparent hover:border-teal-400 rounded-[3px] py-0.5 pr-1 text-[10.5px] cursor-pointer focus:bg-white focus:border-teal-500 outline-none"
                                >
                                  {FOOD_OPTIONS.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                med.food
                              )}
                            </td>

                            <td className="py-2 pr-3">
                              <div className="flex items-center gap-1.5">
                                {!isDotMatrix &&
                                  activeTemplate !== "classic-minimal" &&
                                  settings.showDurationBars !== false && (
                                    <div
                                      className="w-12 h-2 rounded-full overflow-hidden shrink-0"
                                      style={{
                                        backgroundColor: "#e2e8f0",
                                        WebkitPrintColorAdjust: "exact",
                                        printColorAdjust: "exact",
                                      }}
                                    >
                                      <div
                                        className="h-full rounded-full"
                                        style={{
                                          width: `${barPct}%`,
                                          backgroundColor: "#020617",
                                          WebkitPrintColorAdjust: "exact",
                                          printColorAdjust: "exact",
                                        }}
                                      />
                                    </div>
                                  )}
                                <span className="font-bold text-[10.5px] whitespace-nowrap">
                                  <InlineNumberField
                                    value={Number(med.durationDays) || 1}
                                    displayText={`${med.durationDays} ${
                                      med.durationDays === 1 ? "day" : "days"
                                    }`}
                                    allowDecimal={false}
                                    min={1}
                                    editable={editable}
                                    onCommit={(n) => onUpdateItem?.(med.id, { durationDays: n })}
                                  />
                                </span>
                              </div>
                            </td>
                          </>
                        )}

                        <td
                          className={`py-2 text-right font-semibold whitespace-nowrap tabular-nums pr-3 ${
                            activeTemplate === "structured-receipt" ? "px-2.5" : ""
                          }`}
                        >
                          <InlineNumberField
                            value={Number(med.qty) || 0}
                            displayText={`Qty ${med.qty}`}
                            allowDecimal={false}
                            min={1}
                            editable={editable}
                            alignRight
                            onCommit={(n) =>
                              onUpdateItem?.(med.id, { qty: n, customLineTotal: undefined })
                            }
                          />
                        </td>

                        {showRateCol && (
                          <td
                            className={`py-2 text-right font-mono text-[10.5px] whitespace-nowrap pr-3 tabular-nums ${
                              activeTemplate === "structured-receipt" ? "px-2.5" : ""
                            }`}
                          >
                            <InlineNumberField
                              value={Number(med.unitPrice) || 0}
                              displayText={formatAmt(Number(med.unitPrice) || 0)}
                              editable={editable}
                              alignRight
                              onCommit={(n) =>
                                onUpdateItem?.(med.id, {
                                  unitPrice: n,
                                  customLineTotal: undefined,
                                })
                              }
                            />
                          </td>
                        )}

                        {showPrices && (
                          <td
                            className={`py-2 text-right font-mono font-bold text-[10.5px] whitespace-nowrap pl-2 tabular-nums ${
                              activeTemplate === "structured-receipt" ? "px-2.5" : ""
                            }`}
                          >
                            <InlineNumberField
                              value={lineTotal}
                              displayText={formatAmt(lineTotal)}
                              editable={editable}
                              alignRight
                              title="Click to edit line amount"
                              onCommit={(n) => handleEditItemLineTotal(med, n)}
                            />
                          </td>
                        )}

                        {editable && onRemoveItem && (
                          <td className="pharmacy-edit-only py-2 pl-1 text-right">
                            <button
                              type="button"
                              onClick={() => onRemoveItem(med.id)}
                              title="Remove row"
                              className="inline-flex h-5 w-5 items-center justify-center rounded-[3px] text-slate-300 hover:text-red-600 hover:bg-red-50 transition"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {editable && onAddItem && billedItems.length > 0 && (
              <div className="pharmacy-edit-only mt-2 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={onAddItem}
                  className="inline-flex items-center gap-1 rounded-[4px] border border-dashed border-slate-300 bg-slate-50 px-2.5 py-1 text-[10px] font-bold text-slate-600 hover:border-teal-500 hover:text-teal-800 hover:bg-teal-50/60 transition"
                >
                  <Plus className="h-3 w-3" />
                  Add Row in Preview
                </button>
              </div>
            )}
          </div>

          {/* ============================================================== */}
          {/* 5. INVOICE TOTALS SUMMARY & E-SIGNATURE BLOCK                  */}
          {/* ============================================================== */}
          {(showPrices && billedItems.length > 0) || settings.showDoctorSignature ? (
            <div
              className={`mt-2 pt-2.5 flex flex-col sm:flex-row justify-between gap-3 text-[10.5px] ${
                isDotMatrix
                  ? "border-t-2 border-dashed border-black"
                  : activeTemplate === "structured-receipt"
                  ? "rounded-lg border border-slate-300 bg-slate-50/70 p-3"
                  : "border-t border-slate-300"
              }`}
            >
              <div className="space-y-1 text-[9.5px]">
                {showPrices && billedItems.length > 0 && settings.showPaymentStatus !== false && (
                  <>
                    <div className="font-bold flex flex-wrap items-center gap-1">
                      <span>Payment Status:</span>
                      {editable && patchInvoice ? (
                        <select
                          aria-label="Payment status"
                          value={paymentStatusLabel}
                          onChange={(e) =>
                            patchInvoice({ paymentStatusLabel: e.target.value })
                          }
                          className="rounded-[3px] border border-slate-200 bg-white px-1 py-0.2 text-[9.5px] font-bold text-slate-900 cursor-pointer"
                        >
                          {PAYMENT_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span>{paymentStatusLabel}</span>
                      )}
                      <span>({paymentMethod})</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span>Amount Paid:</span>
                      <InlineNumberField
                        value={amountPaid}
                        displayText={formatAmt(amountPaid)}
                        editable={editable}
                        className="font-bold font-mono"
                        title="Click to edit Amount Paid"
                        onCommit={(n) =>
                          patchInvoice?.({
                            customAmountPaid: n,
                            paymentStatusLabel:
                              n <= 0 ? "PENDING" : n < grandTotal ? "PARTIAL" : "PAID",
                          })
                        }
                      />
                      {balanceDue > 0.009 && (
                        <span className="font-mono font-bold text-amber-700">
                          (Due: {formatAmt(balanceDue)})
                        </span>
                      )}
                    </div>
                  </>
                )}

                {settings.showDoctorSignature && (
                  <div className="pt-2">
                    {effectiveSignatureUrl ? (
                      <div
                        className={`inline-block ${
                          editable && onOpenSignatureModal
                            ? "cursor-pointer group rounded-[4px] p-1 -ml-1 hover:bg-teal-50/70 transition"
                            : ""
                        }`}
                        onClick={() => {
                          if (editable && onOpenSignatureModal) onOpenSignatureModal();
                        }}
                        title={editable ? "Click to change or clear E-Signature" : undefined}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={effectiveSignatureUrl}
                          alt={`${settings.doctorName} signature`}
                          className={`h-11 w-auto max-w-[175px] object-contain object-left mb-0.5 ${
                            isDotMatrix ? "grayscale contrast-150" : ""
                          }`}
                        />
                        {editable && onOpenSignatureModal && (
                          <span className="pharmacy-edit-only ml-1 text-[9px] font-semibold text-teal-700 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition">
                            Change E-Sign
                          </span>
                        )}
                      </div>
                    ) : editable && onOpenSignatureModal ? (
                      <div className="mb-1.5">
                        <button
                          type="button"
                          onClick={onOpenSignatureModal}
                          className="pharmacy-edit-only inline-flex items-center gap-1 rounded-[4px] border border-dashed border-teal-500 bg-teal-50/80 px-2.5 py-1 text-[10px] font-bold text-teal-800 hover:bg-teal-100 transition"
                        >
                          <PenTool className="h-3 w-3" />
                          + Add E-Signature
                        </button>
                      </div>
                    ) : (
                      <div className="h-6" aria-hidden="true" />
                    )}

                    <div>
                      <span className="border-t border-slate-400 pt-0.5 font-semibold inline-block">
                        <InlineTextField
                          value={settings.doctorName}
                          editable={editable}
                          placeholder="Doctor Name"
                          onCommit={(v) => patchSettings?.({ doctorName: v })}
                        />{" "}
                        (
                        <InlineTextField
                          value={effectiveSignatureLabel}
                          editable={editable}
                          placeholder="Authorized Signatory"
                          onCommit={(v) => patchSettings?.({ signatureLabel: v })}
                        />
                        )
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {showPrices && billedItems.length > 0 && (
                <div className="w-full sm:w-56 space-y-1 font-mono text-[10.5px] tabular-nums">
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span>{formatAmt(subtotal)}</span>
                  </div>
                  {(discountAmount > 0 || editable) && (
                    <div
                      className={`flex justify-between items-center ${
                        discountAmount <= 0 ? "pharmacy-edit-only text-slate-400" : ""
                      }`}
                    >
                      <span>Discount ({discountPercent}%):</span>
                      <InlineNumberField
                        value={discountAmount}
                        displayText={
                          discountAmount > 0 ? `-${formatAmt(discountAmount)}` : "+ ₹0.00"
                        }
                        editable={editable}
                        alignRight
                        title="Click to edit flat discount amount (₹)"
                        onCommit={(n) =>
                          patchInvoice?.({
                            flatDiscountAmount: n > 0 ? n : 0,
                            customGrandTotal: null,
                          })
                        }
                      />
                    </div>
                  )}
                  {settings.showRoundOff !== false && Math.abs(roundOff) > 0.001 && (
                    <div className="flex justify-between">
                      <span>Round Off:</span>
                      <span>
                        {roundOff >= 0 ? `+${roundOff.toFixed(2)}` : roundOff.toFixed(2)}
                      </span>
                    </div>
                  )}
                  <div
                    className={`flex justify-between items-center pt-1 text-xs font-bold ${
                      isDotMatrix
                        ? "border-t border-black"
                        : "border-t border-slate-300 text-slate-950"
                    }`}
                  >
                    <span>NET PAYABLE:</span>
                    <InlineNumberField
                      value={grandTotal}
                      displayText={formatAmt(grandTotal)}
                      editable={editable}
                      alignRight
                      title="Click to override Net Payable total"
                      onCommit={(n) =>
                        patchInvoice?.({
                          customGrandTotal: n,
                        })
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {/* ============================================================== */}
          {/* 6. OUTSIDE PHARMACY / CHEMIST SECTION (DOWN SIDE — NOT BILLED) */}
          {/* ============================================================== */}
          {settings.showOutsideMedicines !== false &&
            (outsideItems.length > 0 || (editable && items.length > 0 && onAddOutsideItem)) && (
              <div
                className={`mt-3 ${
                  outsideItems.length === 0
                    ? "pharmacy-edit-only rounded-[4px] border border-dashed border-amber-300 bg-amber-50/40 px-3 py-2 flex items-center justify-between gap-2"
                    : isDotMatrix
                    ? "border border-dashed border-black px-3 py-2 text-black"
                    : "rounded-[6px] border border-amber-300 bg-amber-50/50 px-3 py-2.5 text-slate-900"
                }`}
                style={
                  outsideItems.length > 0 && !isDotMatrix
                    ? {
                        backgroundColor: "#fffbeb",
                        WebkitPrintColorAdjust: "exact",
                        printColorAdjust: "exact",
                      }
                    : undefined
                }
              >
                {outsideItems.length === 0 ? (
                  <>
                    <span className="text-[10px] font-semibold text-amber-900">
                      Medicine not available in clinic? Add to Buy Outside section below.
                    </span>
                    <button
                      type="button"
                      onClick={onAddOutsideItem}
                      className="inline-flex items-center gap-1 rounded-[4px] border border-amber-400 bg-white px-2.5 py-1 text-[10px] font-bold text-amber-900 hover:bg-amber-100 shrink-0"
                    >
                      <Plus className="h-3 w-3" />
                      Add Outside Medicine
                    </button>
                  </>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/80 pb-1">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-900">
                        Buy from Outside Medical Store / Chemist
                      </div>
                      <span
                        className={`text-[8.5px] font-bold uppercase px-1.5 py-0.5 rounded-[3px] ${
                          isDotMatrix
                            ? "border border-black text-black"
                            : "bg-amber-200/80 text-amber-950"
                        }`}
                      >
                        Not Included in Clinic Bill
                      </span>
                    </div>

                    {isThermal ? (
                      <div className="divide-y divide-dashed divide-amber-300 text-[10px]">
                        {outsideItems.map((med, idx) => (
                          <div key={med.id || idx} className="py-1.5 space-y-0.5">
                            <div className="flex justify-between font-bold gap-2">
                              <div className="flex-1 min-w-0">
                                <InlineTextField
                                  value={med.name}
                                  editable={editable}
                                  placeholder="Outside medicine name"
                                  onCommit={(v) => onUpdateItem?.(med.id, { name: v })}
                                />{" "}
                                <span className="font-normal text-slate-600">
                                  (
                                  <InlineTextField
                                    value={med.form}
                                    editable={editable}
                                    placeholder="1 Tab"
                                    onCommit={(v) => onUpdateItem?.(med.id, { form: v })}
                                  />
                                  )
                                </span>
                              </div>
                              <span className="shrink-0">
                                Qty{" "}
                                <InlineNumberField
                                  value={Number(med.qty) || 0}
                                  displayText={String(med.qty)}
                                  allowDecimal={false}
                                  min={1}
                                  editable={editable}
                                  alignRight
                                  onCommit={(n) => onUpdateItem?.(med.id, { qty: n })}
                                />
                              </span>
                            </div>
                            <div className="text-[9.5px] flex flex-wrap items-center gap-1">
                              <span>
                                {med.morn ? "1" : "0"}-{med.noon ? "1" : "0"}-{med.night ? "1" : "0"}
                              </span>
                              <span>&bull;</span>
                              <InlineTextField
                                value={med.food}
                                editable={editable}
                                placeholder="After food"
                                onCommit={(v) => onUpdateItem?.(med.id, { food: v })}
                              />
                              <span>&bull;</span>
                              <InlineNumberField
                                value={Number(med.durationDays) || 1}
                                displayText={`${med.durationDays}d`}
                                allowDecimal={false}
                                min={1}
                                editable={editable}
                                onCommit={(n) => onUpdateItem?.(med.id, { durationDays: n })}
                              />
                            </div>
                            {med.instruction && (
                              <div className="text-[9px] italic text-slate-600">{med.instruction}</div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <table className="w-full text-left text-[10.5px] border-collapse">
                        <thead>
                          <tr
                            className={`text-[9px] font-bold uppercase ${
                              isDotMatrix
                                ? "border-b border-black text-black"
                                : "border-b border-amber-200 text-slate-600"
                            }`}
                          >
                            <th className="py-1 pr-2">Medicine (Outside Chemist)</th>
                            <th className="py-1 text-center w-9">Morn</th>
                            <th className="py-1 text-center w-9">Noon</th>
                            <th className="py-1 text-center w-9">Night</th>
                            <th className="py-1">Food</th>
                            <th className="py-1">Days</th>
                            <th className="py-1 text-right">Qty</th>
                            {editable && (
                              <th className="pharmacy-edit-only py-1 w-14 text-right" aria-label="Actions" />
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-amber-200/60">
                          {outsideItems.map((med, idx) => (
                            <tr key={med.id || idx} className="align-middle">
                              <td className="py-1.5 pr-2">
                                <div className="font-bold text-[10.5px] leading-tight">
                                  <InlineTextField
                                    value={med.name}
                                    editable={editable}
                                    placeholder="Outside medicine name"
                                    onCommit={(v) => onUpdateItem?.(med.id, { name: v })}
                                  />{" "}
                                  <span className="font-normal text-[9.5px] text-slate-600">
                                    <InlineTextField
                                      value={med.form}
                                      editable={editable}
                                      placeholder="1 Tab"
                                      onCommit={(v) => onUpdateItem?.(med.id, { form: v })}
                                    />
                                  </span>
                                </div>
                                {(med.instruction || editable) && (
                                  <div
                                    className={`text-[8.5px] italic text-slate-500 mt-0.5 ${
                                      !med.instruction ? "pharmacy-edit-only" : ""
                                    }`}
                                  >
                                    <InlineTextField
                                      value={med.instruction}
                                      editable={editable}
                                      placeholder="+ Add instruction note"
                                      onCommit={(v) => onUpdateItem?.(med.id, { instruction: v })}
                                    />
                                  </div>
                                )}
                              </td>

                              {(
                                [
                                  { key: "morn", active: med.morn },
                                  { key: "noon", active: med.noon },
                                  { key: "night", active: med.night },
                                ] as const
                              ).map((slot) => (
                                <td key={slot.key} className="py-1.5 text-center">
                                  <button
                                    type="button"
                                    disabled={!editable || !onUpdateItem}
                                    onClick={() =>
                                      onUpdateItem?.(med.id, { [slot.key]: !slot.active })
                                    }
                                    className={`inline-flex items-center justify-center rounded-full min-w-[22px] min-h-[22px] ${
                                      editable ? "cursor-pointer" : "cursor-default"
                                    }`}
                                  >
                                    {isDotMatrix ? (
                                      <span className="font-bold text-[10px]">
                                        {slot.active ? "[X]" : "-"}
                                      </span>
                                    ) : slot.active ? (
                                      <span
                                        className="inline-flex h-4 w-4 items-center justify-center rounded-full"
                                        style={{
                                          backgroundColor: "#020617",
                                          color: "#ffffff",
                                          WebkitPrintColorAdjust: "exact",
                                          printColorAdjust: "exact",
                                        }}
                                      >
                                        <svg
                                          width="10"
                                          height="10"
                                          viewBox="0 0 16 16"
                                          fill="none"
                                          xmlns="http://www.w3.org/2000/svg"
                                          aria-hidden="true"
                                        >
                                          <path
                                            d="M3 8.5L6.5 12L13 4.5"
                                            stroke="#ffffff"
                                            strokeWidth="2.6"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                          />
                                        </svg>
                                      </span>
                                    ) : (
                                      <span className="text-slate-400 font-bold">&ndash;</span>
                                    )}
                                  </button>
                                </td>
                              ))}

                              <td className="py-1.5 text-[10px] whitespace-nowrap pr-2">
                                {editable && onUpdateItem ? (
                                  <select
                                    aria-label={`Food timing for ${med.name}`}
                                    value={
                                      FOOD_OPTIONS.includes(med.food) ? med.food : FOOD_OPTIONS[0]
                                    }
                                    onChange={(e) =>
                                      onUpdateItem(med.id, { food: e.target.value })
                                    }
                                    className="bg-transparent border border-transparent hover:border-amber-400 rounded-[3px] py-0.5 text-[10px] cursor-pointer outline-none"
                                  >
                                    {FOOD_OPTIONS.map((opt) => (
                                      <option key={opt} value={opt}>
                                        {opt}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  med.food
                                )}
                              </td>

                              <td className="py-1.5 pr-2 font-bold text-[10px] whitespace-nowrap">
                                <InlineNumberField
                                  value={Number(med.durationDays) || 1}
                                  displayText={`${med.durationDays} ${
                                    med.durationDays === 1 ? "day" : "days"
                                  }`}
                                  allowDecimal={false}
                                  min={1}
                                  editable={editable}
                                  onCommit={(n) => onUpdateItem?.(med.id, { durationDays: n })}
                                />
                              </td>

                              <td className="py-1.5 text-right font-semibold whitespace-nowrap tabular-nums">
                                <InlineNumberField
                                  value={Number(med.qty) || 0}
                                  displayText={`Qty ${med.qty}`}
                                  allowDecimal={false}
                                  min={1}
                                  editable={editable}
                                  alignRight
                                  onCommit={(n) => onUpdateItem?.(med.id, { qty: n })}
                                />
                              </td>

                              {editable && (
                                <td className="pharmacy-edit-only py-1.5 pl-1 text-right whitespace-nowrap">
                                  {onUpdateItem && (
                                    <button
                                      type="button"
                                      onClick={() => onUpdateItem(med.id, { buyOutside: false })}
                                      title="Move to clinic bill"
                                      className="mr-1 rounded-[3px] border border-slate-300 bg-white px-1 py-0.5 text-[8.5px] font-bold text-slate-700 hover:bg-slate-100"
                                    >
                                      Clinic
                                    </button>
                                  )}
                                  {onRemoveItem && (
                                    <button
                                      type="button"
                                      onClick={() => onRemoveItem(med.id)}
                                      title="Remove row"
                                      className="inline-flex h-5 w-5 items-center justify-center rounded-[3px] text-slate-400 hover:text-red-600"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  )}
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {editable && onAddOutsideItem && (
                      <div className="pharmacy-edit-only pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={onAddOutsideItem}
                          className="inline-flex items-center gap-1 rounded-[4px] border border-dashed border-amber-400 bg-white px-2 py-0.5 text-[9.5px] font-bold text-amber-900 hover:bg-amber-100"
                        >
                          <Plus className="h-3 w-3" />
                          Add Outside Rx
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

          {/* ============================================================== */}
          {/* 7. POST-OP CARE & CONSENT INSTRUCTIONS TIP BOX                 */}
          {/* ============================================================== */}
          {settings.showCareInstructions !== false && (careInstructions?.trim() || editable) && (
            <div
              className={`mt-3 px-3 py-2 text-[10px] leading-relaxed ${
                !careInstructions?.trim() ? "pharmacy-edit-only" : ""
              } ${
                isDotMatrix
                  ? "border border-dashed border-black text-black"
                  : "rounded-xl border border-teal-200 bg-teal-50/70 text-slate-800"
              }`}
              style={
                isDotMatrix
                  ? undefined
                  : {
                      backgroundColor: "#f0fdfa",
                      WebkitPrintColorAdjust: "exact",
                      printColorAdjust: "exact",
                    }
              }
            >
              <div className="font-bold uppercase tracking-wider text-[9px] mb-0.5">
                Post-Op Care &amp; Instructions
              </div>
              <InlineTextField
                value={careInstructions || ""}
                editable={editable}
                multiline
                placeholder="+ Click to add post-op care instructions"
                onCommit={(v) => patchInvoice?.({ careInstructions: v })}
              />
            </div>
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* 7. BOTTOM FOOTER (REAL SCANNABLE QR + ALL EDITABLE FIELDS)     */}
      {/* ============================================================== */}
      {settings.showFooter !== false && (
        <div>
          {isDotMatrix ? (
            <div className="border-t-2 border-dashed border-black px-4 py-2 text-[9.5px] text-black flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold">
                  <InlineTextField
                    value={settings.footerCta}
                    editable={editable}
                    placeholder="Footer CTA"
                    onCommit={(v) => patchSettings?.({ footerCta: v })}
                  />
                </div>
                <div>
                  WhatsApp:{" "}
                  <InlineTextField
                    value={settings.whatsappNumber}
                    editable={editable}
                    placeholder="WhatsApp No."
                    onCommit={(v) => patchSettings?.({ whatsappNumber: v })}
                  />
                </div>
              </div>
              <div className="text-right">
                <InlineTextField
                  value={settings.footerSubtext}
                  editable={editable}
                  placeholder="Footer subtext"
                  onCommit={(v) => patchSettings?.({ footerSubtext: v })}
                />
              </div>
            </div>
          ) : activeTemplate === "classic-minimal" ? (
            <div className="border-t border-slate-200 bg-slate-50 px-5 py-2.5 flex items-center justify-between gap-3 text-slate-800">
              <div>
                <p className="text-[9.5px] text-slate-500">
                  <InlineTextField
                    value={settings.footerHeading}
                    editable={editable}
                    placeholder="Footer heading"
                    onCommit={(v) => patchSettings?.({ footerHeading: v })}
                  />
                </p>
                <div className="text-xs font-bold text-slate-900">
                  <InlineTextField
                    value={settings.footerCta}
                    editable={editable}
                    placeholder="Footer CTA"
                    onCommit={(v) => patchSettings?.({ footerCta: v })}
                  />{" "}
                  &bull;{" "}
                  <InlineTextField
                    value={settings.whatsappNumber}
                    editable={editable}
                    placeholder="WhatsApp"
                    onCommit={(v) => patchSettings?.({ whatsappNumber: v })}
                  />
                </div>
                {(settings.footerSubtext || editable) && (
                  <p className="text-[8.5px] text-slate-400 mt-0.5">
                    <InlineTextField
                      value={settings.footerSubtext}
                      editable={editable}
                      placeholder="Footer subtext"
                      onCommit={(v) => patchSettings?.({ footerSubtext: v })}
                    />
                  </p>
                )}
              </div>
              {settings.showWhatsappQr && (
                <div className="rounded-lg border border-slate-200 bg-white p-1">
                  <RealWhatsAppQr phone={settings.whatsappNumber} size={isThermal ? 34 : 42} />
                </div>
              )}
            </div>
          ) : (
            <div>
              <div
                className="w-full px-5 py-3 flex items-center justify-between gap-3"
                style={{
                  backgroundColor: settings.footerBannerBgColor || "#0b192c",
                  color: settings.headerTextColor || "#ffffff",
                  WebkitPrintColorAdjust: "exact",
                  printColorAdjust: "exact",
                }}
              >
                <div>
                  <p className="text-[9.5px] opacity-75 font-medium">
                    <InlineTextField
                      value={settings.footerHeading}
                      editable={editable}
                      darkSurface
                      placeholder="Footer heading"
                      onCommit={(v) => patchSettings?.({ footerHeading: v })}
                    />
                  </p>
                  <h4 className="text-xs sm:text-sm font-extrabold tracking-tight">
                    <InlineTextField
                      value={settings.footerCta}
                      editable={editable}
                      darkSurface
                      placeholder="Footer CTA"
                      onCommit={(v) => patchSettings?.({ footerCta: v })}
                    />
                  </h4>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="text-[10px] font-semibold opacity-85">
                    <InlineTextField
                      value={settings.footerQrPrefix || "Send Hi to"}
                      editable={editable}
                      darkSurface
                      placeholder="Send Hi to"
                      onCommit={(v) => patchSettings?.({ footerQrPrefix: v })}
                    />{" "}
                    <InlineTextField
                      value={settings.whatsappNumber}
                      editable={editable}
                      darkSurface
                      placeholder="WhatsApp"
                      onCommit={(v) => patchSettings?.({ whatsappNumber: v })}
                    />
                  </span>
                  {settings.showWhatsappQr && (
                    <div className="rounded-lg bg-white p-1 shadow-sm">
                      <RealWhatsAppQr
                        phone={settings.whatsappNumber}
                        size={isThermal ? 36 : 46}
                      />
                    </div>
                  )}
                </div>
              </div>
              {(settings.footerSubtext || editable) && (
                <div className="py-1 text-center text-[8.5px] text-slate-400 font-medium bg-white">
                  <InlineTextField
                    value={settings.footerSubtext}
                    editable={editable}
                    placeholder="Footer subtext"
                    onCommit={(v) => patchSettings?.({ footerSubtext: v })}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
