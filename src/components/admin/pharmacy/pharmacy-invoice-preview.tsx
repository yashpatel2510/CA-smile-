"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Calendar, Check, MapPin, Phone, Pill, Smile } from "lucide-react";
import {
  PaymentMethod,
  PharmacyInvoiceItem,
  PharmacyInvoiceTemplate,
  PharmacyPaperSize,
  PharmacyPrintMode,
  PharmacySettings,
} from "@/types/pharmacy";

/**
 * Prints #pharmacy-printable-sheet inside a clean isolated iframe so parent
 * admin shells (overflow-hidden, sidebars, fixed widths) never shift or clip A4/A5/Thermal output.
 */
export function printPharmacySheet(paperSize: PharmacyPaperSize) {
  const sheet = document.getElementById("pharmacy-printable-sheet");
  if (!sheet) {
    window.print();
    return;
  }

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    window.print();
    return;
  }

  const headStyles = Array.from(
    document.querySelectorAll('link[rel="stylesheet"], style')
  )
    .map((el) => el.outerHTML)
    .join("\n");

  const pageSizeCss =
    paperSize === "thermal_80"
      ? "80mm auto"
      : paperSize === "a5"
      ? "A5 portrait"
      : "A4 portrait";
  const pageMarginCss = paperSize === "thermal_80" ? "2mm" : "8mm";
  const sheetMinH =
    paperSize === "thermal_80" ? "auto" : paperSize === "a5" ? "192mm" : "279mm";

  doc.open();
  doc.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Pharmacy Invoice</title>
  ${headStyles}
  <style>
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: #ffffff !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    @page {
      size: ${pageSizeCss};
      margin: ${pageMarginCss};
    }
    #pharmacy-printable-sheet {
      width: 100% !important;
      max-width: 100% !important;
      min-height: ${sheetMinH} !important;
      margin: 0 !important;
      box-shadow: none !important;
      border-radius: 0 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    #pharmacy-printable-sheet * {
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
  </style>
</head>
<body>
  ${sheet.outerHTML}
</body>
</html>`);
  doc.close();

  const triggerPrint = async () => {
    try {
      const imgs = Array.from(doc.querySelectorAll("img"));
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((res) => {
                img.onload = () => res();
                img.onerror = () => res();
                setTimeout(res, 1000);
              })
        )
      );
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  };

  if (iframe.contentDocument?.readyState === "complete") {
    setTimeout(() => void triggerPrint(), 180);
  } else {
    iframe.onload = () => setTimeout(() => void triggerPrint(), 180);
  }
}

function RealWhatsAppQr({
  phone,
  size = 44,
}: {
  phone: string;
  size?: number;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEffect(() => {
    const digits = (phone || "").replace(/\D/g, "");
    const normalized = digits.length === 10 ? `91${digits}` : digits || "917226098074";
    const waUrl = `https://wa.me/${normalized}?text=Hi`;

    let active = true;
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
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        // ignore fallback
      });
    return () => {
      active = false;
    };
  }, [phone, size]);

  if (!qrDataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="bg-white flex items-center justify-center text-[8px] font-mono text-slate-400"
      >
        QR
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={qrDataUrl}
      alt={`WhatsApp QR for ${phone}`}
      width={size}
      height={size}
      style={{ width: size, height: size, imageRendering: "pixelated" }}
      className="block shrink-0 bg-white"
    />
  );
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
  careInstructions?: string;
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
  careInstructions,
}: PharmacyInvoicePreviewProps) {
  const isDotMatrix = settings.dotMatrixMode;
  const activeTemplate: PharmacyInvoiceTemplate =
    invoiceTemplate || settings.invoiceTemplate || "modern-clinic";
  const isThermal = paperSize === "thermal_80";
  const showSchedule = printMode !== "invoice";
  const showPrices = printMode !== "rx" && (printMode === "invoice" || settings.showPricesOnRx);
  // Rate is hidden from patients by default unless explicitly enabled
  const showRateCol = showPrices && settings.showRateColumn === true;

  const currency = isDotMatrix ? "Rs. " : "₹";
  const formatAmt = (val: number) => `${currency}${val.toFixed(2)}`;

  const widthClass =
    paperSize === "thermal_80"
      ? "w-[80mm] max-w-full"
      : paperSize === "a5"
      ? "w-[148mm] max-w-full"
      : "w-[210mm] max-w-full";

  const minHeightStyle =
    paperSize === "thermal_80" ? "auto" : paperSize === "a5" ? "440px" : "520px";

  const maxDuration = Math.max(1, ...items.map((item) => Number(item.durationDays) || 1));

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
                    <div className="text-sm font-bold uppercase">{settings.doctorName}</div>
                    <div className="text-[10px]">{settings.doctorQualification}</div>
                    <div className="text-[10px]">{settings.doctorSpecialty}</div>
                  </div>
                  <div className={isThermal ? "w-full pt-1" : "text-right max-w-[52%]"}>
                    <div className="text-xs font-bold uppercase">{settings.clinicName}</div>
                    <div className="text-[9.5px] leading-snug">{settings.clinicAddress}</div>
                    <div className="text-[10px] font-bold mt-0.5">Ph: {settings.phone}</div>
                    {settings.drugLicenseNo && (
                      <div className="text-[9px]">DL: {settings.drugLicenseNo}</div>
                    )}
                  </div>
                </div>
              </div>
            ) : activeTemplate === "classic-minimal" ? (
              <div
                className="px-5 py-4 border-b-2 border-slate-200 bg-white text-slate-900"
                style={{ borderTop: `4px solid ${settings.headerBgColor || "#0b192c"}` }}
              >
                <div className={`flex flex-wrap items-start justify-between gap-3 ${isThermal ? "text-center justify-center" : ""}`}>
                  <div className="space-y-0.5">
                    <h2 className="text-lg font-extrabold tracking-tight text-slate-950">
                      {settings.clinicName}
                    </h2>
                    <p className="text-[10px] text-slate-600 max-w-md leading-snug">
                      {settings.clinicAddress}
                    </p>
                    <p className="text-[10.5px] font-semibold text-slate-800">
                      {settings.phone}
                      {settings.drugLicenseNo ? ` • DL: ${settings.drugLicenseNo}` : ""}
                    </p>
                  </div>
                  <div className={isThermal ? "w-full pt-1 border-t border-slate-100" : "text-right space-y-0.5"}>
                    <div className="text-sm font-bold text-slate-900">{settings.doctorName}</div>
                    <div className="text-[10px] font-medium text-slate-600">
                      {settings.doctorQualification}
                    </div>
                    <div className="text-[10px] text-slate-500">{settings.doctorSpecialty}</div>
                  </div>
                </div>
              </div>
            ) : activeTemplate === "structured-receipt" ? (
              <div className="px-5 py-4 border-b-2 border-slate-900 bg-slate-50 text-slate-900">
                <div className={`flex items-center justify-between gap-3 ${isThermal ? "flex-col text-center" : ""}`}>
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
                        {settings.clinicName}
                      </h2>
                      <p className="text-[9.5px] text-slate-600 max-w-sm leading-snug">
                        {settings.clinicAddress}
                      </p>
                    </div>
                  </div>
                  <div className={isThermal ? "" : "text-right"}>
                    <div className="inline-block rounded bg-slate-900 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white mb-1">
                      {printMode === "rx" ? "Prescription" : "Pharmacy Tax-Free Bill"}
                    </div>
                    <div className="text-xs font-bold text-slate-900">{settings.doctorName}</div>
                    <div className="text-[9.5px] text-slate-600">{settings.doctorQualification}</div>
                    <div className="text-[10px] font-mono font-bold text-slate-800">{settings.phone}</div>
                  </div>
                </div>
              </div>
            ) : (
              /* modern-clinic (Default Dark Navy Banner matching uploaded screenshot) */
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
                    <h2 className="text-sm font-bold">{settings.clinicName}</h2>
                    <p className="text-[9px] opacity-80 leading-snug">{settings.clinicAddress}</p>
                    <p className="text-[10px] font-bold">{settings.phone}</p>
                    <div className="pt-1 border-t border-white/15">
                      <div className="text-xs font-bold">{settings.doctorName}</div>
                      <div className="text-[9px] opacity-80">{settings.doctorQualification}</div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-12 gap-3 items-center">
                    <div className="col-span-5 space-y-0.5">
                      <h2 className="text-base sm:text-lg font-bold tracking-tight leading-tight">
                        {settings.doctorName}
                      </h2>
                      <p className="text-[10px] sm:text-[11px] opacity-85 font-medium leading-tight">
                        {settings.doctorQualification}
                      </p>
                      <p className="text-[10px] opacity-70 font-semibold">
                        {settings.doctorSpecialty}
                      </p>
                    </div>

                    <div className="col-span-4 space-y-0.5">
                      <h3 className="text-xs sm:text-sm font-bold tracking-tight leading-tight">
                        {settings.clinicName}
                      </h3>
                      <div className="flex items-start gap-1 text-[9.5px] opacity-85 leading-snug">
                        <MapPin className="h-3 w-3 shrink-0 opacity-75 mt-0.5" />
                        <span>{settings.clinicAddress}</span>
                      </div>
                      {settings.drugLicenseNo && (
                        <div className="pt-0.5 text-[8.5px] opacity-75">
                          DL: {settings.drugLicenseNo}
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
                        <span>{settings.phone}</span>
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
              <span>{durationSummary || "Next 7 days"}</span>
            </div>
            {showPrices && (
              <span className={isDotMatrix ? "font-bold" : "font-mono text-[10.5px] text-slate-800"}>
                INV: {invoiceNumber}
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
                <strong className="font-bold">{patientName || "Walk-in Patient"}</strong>
              </div>
              {settings.showPatientAge !== false && (
                <div>
                  <span className={`block text-[9px] font-medium ${isDotMatrix ? "text-black" : "text-slate-400"}`}>
                    Age, sex
                  </span>
                  <strong className="font-bold">{ageSex || "—"}</strong>
                </div>
              )}
              {settings.showPatientPhone !== false && (
                <div>
                  <span className={`block text-[9px] font-medium ${isDotMatrix ? "text-black" : "text-slate-400"}`}>
                    Phone
                  </span>
                  <strong className="font-bold">{phone || "—"}</strong>
                </div>
              )}
              {settings.showSeenOn !== false && (
                <div>
                  <span className={`block text-[9px] font-medium ${isDotMatrix ? "text-black" : "text-slate-400"}`}>
                    Seen on
                  </span>
                  <strong className="font-bold">{seenOn}</strong>
                </div>
              )}
            </div>

            {vitals?.trim() && (
              <div
                className={`mt-2 pt-1.5 flex items-center gap-2 text-[10px] ${
                  isDotMatrix ? "border-t border-dotted border-black" : "border-t border-slate-100"
                }`}
              >
                <span className={`uppercase tracking-wider text-[9px] font-semibold ${isDotMatrix ? "text-black" : "text-slate-400"}`}>
                  Vitals
                </span>
                <span className="font-bold font-mono">{vitals}</span>
              </div>
            )}
          </div>

          {settings.showChiefComplaint && (chiefComplaint.length > 0 || diagnosis || toothNote) && (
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
              {(diagnosis || toothNote) && (
                <div className={isThermal ? "" : "col-span-5"}>
                  {diagnosis && (
                    <>
                      <h4 className="font-bold text-xs mb-1">Diagnosis</h4>
                      <p className="font-bold text-xs leading-snug">{diagnosis}</p>
                    </>
                  )}
                  {settings.showToothDiagram && toothNote && (
                    <span
                      className={`mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 text-[9.5px] font-bold ${
                        isDotMatrix
                          ? "border border-black text-black"
                          : "rounded bg-teal-100 text-teal-900"
                      }`}
                    >
                      {!isDotMatrix && <Smile className="h-3 w-3" />}
                      {toothNote}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* 4. MEDICINE PLAN & INVOICE TABLE (NO RATE BY DEFAULT)          */}
          {/* ============================================================== */}
          <div className="py-1.5">
            <div className="flex items-center justify-between mb-1.5">
              <h3 className="font-bold text-sm">
                {printMode === "invoice"
                  ? "Pharmacy Invoice"
                  : settings.planTitle || "Your plan"}
              </h3>
              {showPrices && settings.showPaymentStatus !== false && (
                <span className="text-[10px] font-semibold uppercase tracking-wide">
                  Mode: {paymentMethod}
                </span>
              )}
            </div>

            {items.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                Add medicines from the POS panel on the left to preview the prescription &amp; invoice.
              </div>
            ) : isThermal ? (
              <div className="divide-y divide-dashed divide-slate-300 text-[10px]">
                {items.map((med, idx) => {
                  const lineTotal = (Number(med.qty) || 0) * (Number(med.unitPrice) || 0);
                  return (
                    <div key={med.id || idx} className="py-1.5 space-y-0.5">
                      <div className="flex justify-between font-bold gap-2">
                        <span>
                          {med.name} ({med.form})
                        </span>
                        <span className="shrink-0">Qty {med.qty}</span>
                      </div>
                      {showSchedule && (
                        <div className="text-[9.5px]">
                          {med.specialSchedule
                            ? med.specialSchedule
                            : `${med.morn ? "1" : "0"}-${med.noon ? "1" : "0"}-${med.night ? "1" : "0"}`}{" "}
                          • {med.food} • {med.durationDays} days
                        </div>
                      )}
                      {med.instruction && (
                        <div className="text-[9px] italic">{med.instruction}</div>
                      )}
                      {showPrices && (
                        <div className="flex justify-between font-mono text-[9.5px]">
                          <span>Amount:</span>
                          <span className="font-bold">{formatAmt(lineTotal)}</span>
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
                    <th className={`pb-1.5 py-1.5 text-right pr-4 ${activeTemplate === "structured-receipt" ? "px-2.5" : ""}`}>
                      Qty
                    </th>
                    {showRateCol && (
                      <th className={`pb-1.5 py-1.5 text-right pr-4 ${activeTemplate === "structured-receipt" ? "px-2.5" : ""}`}>
                        Rate
                      </th>
                    )}
                    {showPrices && (
                      <th className={`pb-1.5 py-1.5 text-right pl-2 ${activeTemplate === "structured-receipt" ? "px-2.5" : ""}`}>
                        Amount
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className={isDotMatrix ? "divide-y divide-dotted divide-black" : "divide-y divide-slate-100"}>
                  {items.map((med, idx) => {
                    const lineTotal = (Number(med.qty) || 0) * (Number(med.unitPrice) || 0);
                    const barPct = Math.min(
                      100,
                      Math.max(20, Math.round(((med.durationDays || 1) / maxDuration) * 100))
                    );
                    return (
                      <tr key={med.id || idx} className="align-middle">
                        {!isDotMatrix && activeTemplate === "structured-receipt" && (
                          <td className="py-2 px-2 text-center font-mono text-[10px] text-slate-500">
                            {idx + 1}
                          </td>
                        )}
                        <td className={`py-2 pr-2 ${activeTemplate === "structured-receipt" ? "px-2" : ""}`}>
                          <div className="font-bold text-[11px] leading-tight">
                            {med.name}{" "}
                            <span className={`font-normal text-[10px] ${isDotMatrix ? "text-black" : "text-slate-500"}`}>
                              {med.form}
                            </span>
                          </div>
                          {med.instruction && (
                            <div className={`text-[9px] italic mt-0.5 leading-snug ${isDotMatrix ? "text-black" : "text-slate-500"}`}>
                              {med.instruction}
                            </div>
                          )}
                          {showPrices && settings.showBatchNumber !== false && med.batchNumber && (
                            <div className={`text-[8.5px] font-mono mt-0.5 ${isDotMatrix ? "text-black" : "text-slate-400"}`}>
                              Batch: {med.batchNumber}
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
                                  {med.specialSchedule}
                                </span>
                              </td>
                            ) : (
                              <>
                                {[med.morn, med.noon, med.night].map((active, slotIdx) => (
                                  <td key={slotIdx} className="py-2 text-center">
                                    {isDotMatrix ? (
                                      <span className="font-bold text-[10px]">
                                        {active ? "[X]" : "-"}
                                      </span>
                                    ) : active ? (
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
                                  </td>
                                ))}
                              </>
                            )}

                            <td className="py-2 text-[10.5px] whitespace-nowrap pr-2">
                              {med.food}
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
                                  {med.durationDays} {med.durationDays === 1 ? "day" : "days"}
                                </span>
                              </div>
                            </td>
                          </>
                        )}

                        <td className={`py-2 text-right font-semibold whitespace-nowrap tabular-nums pr-4 ${activeTemplate === "structured-receipt" ? "px-2.5" : ""}`}>
                          Qty {med.qty}
                        </td>

                        {showRateCol && (
                          <td className={`py-2 text-right font-mono text-[10.5px] whitespace-nowrap pr-4 tabular-nums ${activeTemplate === "structured-receipt" ? "px-2.5" : ""}`}>
                            {formatAmt(Number(med.unitPrice) || 0)}
                          </td>
                        )}

                        {showPrices && (
                          <td className={`py-2 text-right font-mono font-bold text-[10.5px] whitespace-nowrap pl-2 tabular-nums ${activeTemplate === "structured-receipt" ? "px-2.5" : ""}`}>
                            {formatAmt(lineTotal)}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* ============================================================== */}
          {/* 5. INVOICE TOTALS SUMMARY                                      */}
          {/* ============================================================== */}
          {showPrices && items.length > 0 && (
            <div
              className={`mt-2 pt-2.5 flex flex-col sm:flex-row justify-between gap-3 text-[10.5px] ${
                isDotMatrix
                  ? "border-t-2 border-dashed border-black"
                  : activeTemplate === "structured-receipt"
                  ? "rounded-lg border border-slate-300 bg-slate-50/70 p-3"
                  : "border-t border-slate-300"
              }`}
            >
              <div className="space-y-0.5 text-[9.5px]">
                {settings.showPaymentStatus !== false && (
                  <>
                    <div className="font-bold">Payment Status: PAID ({paymentMethod})</div>
                    <div>Amount Paid: {formatAmt(amountPaid)}</div>
                  </>
                )}
                {settings.showDoctorSignature && (
                  <div className="pt-4">
                    <span className="border-t border-slate-400 pt-0.5 font-semibold inline-block">
                      {settings.doctorName} (Authorized Signatory)
                    </span>
                  </div>
                )}
              </div>

              <div className="w-full sm:w-56 space-y-1 font-mono text-[10.5px] tabular-nums">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>{formatAmt(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between">
                    <span>Discount ({discountPercent}%):</span>
                    <span>-{formatAmt(discountAmount)}</span>
                  </div>
                )}
                {settings.showRoundOff !== false && Math.abs(roundOff) > 0.001 && (
                  <div className="flex justify-between">
                    <span>Round Off:</span>
                    <span>{roundOff >= 0 ? `+${roundOff.toFixed(2)}` : roundOff.toFixed(2)}</span>
                  </div>
                )}
                <div
                  className={`flex justify-between pt-1 text-xs font-bold ${
                    isDotMatrix ? "border-t border-black" : "border-t border-slate-300 text-slate-950"
                  }`}
                >
                  <span>NET PAYABLE:</span>
                  <span>{formatAmt(grandTotal)}</span>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* 6. POST-OP CARE & CONSENT INSTRUCTIONS TIP BOX                 */}
          {/* ============================================================== */}
          {settings.showCareInstructions !== false && careInstructions?.trim() && (
            <div
              className={`mt-3 px-3 py-2 text-[10px] leading-relaxed ${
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
              <p>{careInstructions}</p>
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
                <div className="font-bold">{settings.footerCta}</div>
                <div>WhatsApp: {settings.whatsappNumber}</div>
              </div>
              <div className="text-right">{settings.footerSubtext}</div>
            </div>
          ) : activeTemplate === "classic-minimal" ? (
            <div className="border-t border-slate-200 bg-slate-50 px-5 py-2.5 flex items-center justify-between gap-3 text-slate-800">
              <div>
                <p className="text-[9.5px] text-slate-500">{settings.footerHeading}</p>
                <div className="text-xs font-bold text-slate-900">
                  {settings.footerCta} &bull; {settings.whatsappNumber}
                </div>
                {settings.footerSubtext && (
                  <p className="text-[8.5px] text-slate-400 mt-0.5">{settings.footerSubtext}</p>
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
                    {settings.footerHeading}
                  </p>
                  <h4 className="text-xs sm:text-sm font-extrabold tracking-tight">
                    {settings.footerCta}
                  </h4>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="text-[10px] font-semibold opacity-85">
                    {settings.footerQrPrefix || "Send Hi to"} {settings.whatsappNumber}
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
              {settings.footerSubtext && (
                <div className="py-1 text-center text-[8.5px] text-slate-400 font-medium bg-white">
                  {settings.footerSubtext}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
