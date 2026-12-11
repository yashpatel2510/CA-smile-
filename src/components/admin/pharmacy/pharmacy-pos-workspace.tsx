"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Download,
  Edit2,
  FileText,
  History,
  MessageCircle,
  Package,
  Pill,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShoppingCart,
  SlidersHorizontal,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import {
  PharmacyInvoicePreview,
  printPharmacySheet,
} from "@/components/admin/pharmacy/pharmacy-invoice-preview";
import { InvoiceCustomizerDrawer } from "@/components/admin/pharmacy/invoice-customizer-drawer";
import {
  DEFAULT_PHARMACY_SETTINGS,
  PaymentMethod,
  PharmacyInvoice,
  PharmacyInvoiceItem,
  PharmacyInvoiceTemplate,
  PharmacyMedicine,
  PharmacyPaperSize,
  PharmacyPrintMode,
  PharmacyRxKit,
  PharmacySettings,
  PharmacyStoreData,
} from "@/types/pharmacy";

type ActiveTab = "pos" | "catalog" | "history" | "settings";

interface PatientLookupItem {
  id: string;
  name: string;
  phone: string;
  patientCode?: string;
  gender?: string;
  age?: number | null;
}

const FOOD_OPTIONS = ["After food", "Before food", "At night", "As needed"];

const EMPTY_MEDICINE_FORM: Omit<PharmacyMedicine, "id"> = {
  name: "",
  genericName: "",
  form: "1 Tab",
  category: "General",
  hsnCode: "300490",
  batchNumber: "",
  expiryDate: "",
  mrp: 0,
  unitPrice: 0,
  gstRate: 0,
  stockQty: 100,
  lowStockThreshold: 20,
  morn: true,
  noon: false,
  night: true,
  specialSchedule: "",
  food: "After food",
  durationDays: 5,
  instruction: "",
};

function formatNowDisplay() {
  return new Date().toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function PharmacyPosWorkspace() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("pos");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [store, setStore] = useState<PharmacyStoreData>({
    settings: DEFAULT_PHARMACY_SETTINGS,
    medicines: [],
    rxKits: [],
    invoices: [],
  });
  const [settingsDraft, setSettingsDraft] = useState<PharmacySettings>(DEFAULT_PHARMACY_SETTINGS);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Rx Kit modal state
  const [isKitModalOpen, setIsKitModalOpen] = useState(false);
  const [editingKit, setEditingKit] = useState<PharmacyRxKit | null>(null);
  const [kitLabel, setKitLabel] = useState("");
  const [kitDuration, setKitDuration] = useState("Next 5 days");
  const [kitMedicineIds, setKitMedicineIds] = useState<string[]>([]);
  const [kitCareInstructions, setKitCareInstructions] = useState("");
  const [careInstructions, setCareInstructions] = useState("");

  // Patient lookup list
  const [patientDirectory, setPatientDirectory] = useState<PatientLookupItem[]>([]);
  const [patientSearch, setPatientSearch] = useState("");
  const [showPatientDropdown, setShowPatientDropdown] = useState(false);

  // Active POS Invoice Draft
  const [patientName, setPatientName] = useState("Walk-in Patient");
  const [uhid, setUhid] = useState("");
  const [ageSex, setAgeSex] = useState("32 y, Male");
  const [phone, setPhone] = useState("");
  const [seenOn, setSeenOn] = useState(() => formatNowDisplay());
  const [vitals, setVitals] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [toothNote, setToothNote] = useState("");
  const [durationSummary, setDurationSummary] = useState("Next 5 days");
  const [items, setItems] = useState<PharmacyInvoiceItem[]>([]);
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Cash");
  const [paperSize, setPaperSize] = useState<PharmacyPaperSize>("a4");
  const [printMode, setPrintMode] = useState<PharmacyPrintMode>("combined");
  const [invoiceTemplate, setInvoiceTemplate] =
    useState<PharmacyInvoiceTemplate>("modern-clinic");
  const [mobilePosPane, setMobilePosPane] = useState<"builder" | "preview">("builder");
  const [isCustomizerOpen, setIsCustomizerOpen] = useState(false);
  const [activeInvoiceNumber, setActiveInvoiceNumber] = useState<string>("");

  // Medicine quick search in POS
  const [posMedSearch, setPosMedSearch] = useState("");

  // Catalog tab search & modal
  const [catalogSearch, setCatalogSearch] = useState("");
  const [editingMedicine, setEditingMedicine] = useState<PharmacyMedicine | null>(null);
  const [isMedModalOpen, setIsMedModalOpen] = useState(false);
  const [addNewMedToBill, setAddNewMedToBill] = useState(false);
  const [medForm, setMedForm] = useState<Omit<PharmacyMedicine, "id">>(EMPTY_MEDICINE_FORM);

  // History search
  const [historySearch, setHistorySearch] = useState("");

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const loadPharmacyData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/pharmacy/pos");
      const json = await res.json();
      if (json.success && json.data) {
        setStore(json.data);
        setSettingsDraft(json.data.settings);
        setPaperSize(json.data.settings.defaultPaperSize || "a4");
        setPrintMode(json.data.settings.defaultPrintMode || "combined");
        setInvoiceTemplate(json.data.settings.invoiceTemplate || "modern-clinic");
        setActiveInvoiceNumber(
          `${json.data.settings.invoicePrefix || "CAS-PH-"}${json.data.settings.nextInvoiceNumber || 1001}`
        );
      }
    } catch (err: any) {
      showToast("error", err.message || "Failed to load pharmacy POS data");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadPatients = useCallback(async () => {
    try {
      const res = await fetch("/api/patients");
      if (!res.ok) return;
      const json = await res.json();
      if (json.success && Array.isArray(json.patients)) {
        setPatientDirectory(
          json.patients.map((p: any) => ({
            id: p.id,
            name: p.name || `${p.firstName || ""} ${p.lastName || ""}`.trim(),
            phone: p.phone || "",
            patientCode: p.patientCode || "",
            gender: p.gender || "",
            age: p.age ?? null,
          }))
        );
      }
    } catch {
      // non-fatal
    }
  }, []);

  useEffect(() => {
    loadPharmacyData();
    loadPatients();
  }, [loadPharmacyData, loadPatients]);

  const filteredPatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase();
    if (!q) return patientDirectory.slice(0, 8);
    return patientDirectory
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.phone.includes(q) ||
          (p.patientCode && p.patientCode.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [patientDirectory, patientSearch]);

  const filteredPosMedicines = useMemo(() => {
    const q = posMedSearch.trim().toLowerCase();
    if (!q) return store.medicines;
    return store.medicines.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.genericName.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
    );
  }, [store.medicines, posMedSearch]);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return store.medicines;
    return store.medicines.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.genericName.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.batchNumber.toLowerCase().includes(q)
    );
  }, [store.medicines, catalogSearch]);

  const filteredInvoices = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return store.invoices;
    return store.invoices.filter(
      (inv) =>
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.patientName.toLowerCase().includes(q) ||
        inv.phone.includes(q)
    );
  }, [store.invoices, historySearch]);

  // Totals Calculation
  const totals = useMemo(() => {
    let subtotal = 0;

    for (const item of items) {
      const lineBase = (Number(item.qty) || 0) * (Number(item.unitPrice) || 0);
      subtotal += lineBase;
    }

    const discPct = Math.max(0, Math.min(100, Number(discountPercent) || 0));
    const discountAmount = (subtotal * discPct) / 100;
    const netBeforeRound = Math.max(0, subtotal - discountAmount);
    const grandTotal = Math.round(netBeforeRound);
    const roundOff = grandTotal - netBeforeRound;

    return {
      subtotal,
      discountAmount,
      gstAmount: 0,
      roundOff,
      grandTotal,
    };
  }, [items, discountPercent]);

  const addMedicineToCart = (med: PharmacyMedicine) => {
    const dosesPerDay =
      (med.morn ? 1 : 0) + (med.noon ? 1 : 0) + (med.night ? 1 : 0) || 1;
    const isLiquidOrUnit =
      med.form.toLowerCase().includes("ml") ||
      med.form.toLowerCase().includes("puff") ||
      med.form.toLowerCase().includes("tube") ||
      med.form.toLowerCase().includes("bottle");
    const defaultQty = isLiquidOrUnit ? 1 : dosesPerDay * (med.durationDays || 3);

    setItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        medicineId: med.id,
        name: med.name,
        form: med.form,
        instruction: med.instruction,
        morn: med.morn,
        noon: med.noon,
        night: med.night,
        specialSchedule: med.specialSchedule,
        food: med.food,
        durationDays: med.durationDays,
        qty: defaultQty,
        unitPrice: med.unitPrice,
        gstRate: med.gstRate,
        batchNumber: med.batchNumber,
        hsnCode: med.hsnCode,
      },
    ]);
  };

  const addCustomBlankItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        name: "Custom Medicine / Dental Item",
        form: "1 Tab",
        instruction: "",
        morn: true,
        noon: false,
        night: true,
        food: "After food",
        durationDays: 5,
        qty: 10,
        unitPrice: 10,
        gstRate: 0,
      },
    ]);
  };

  const updateCartItem = (id: string, patch: Partial<PharmacyInvoiceItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeCartItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const applyDentalKit = (kit: PharmacyRxKit) => {
    const matched = kit.medicineIds
      .map((mid) => store.medicines.find((m) => m.id === mid))
      .filter((m): m is PharmacyMedicine => Boolean(m));

    if (matched.length === 0) {
      showToast("error", "No medicines linked to this kit. Edit it in Pharmacy Settings.");
      return;
    }
    const newItems: PharmacyInvoiceItem[] = matched.map((med) => {
      const dosesPerDay =
        (med.morn ? 1 : 0) + (med.noon ? 1 : 0) + (med.night ? 1 : 0) || 1;
      const isLiquid =
        med.form.toLowerCase().includes("ml") ||
        med.form.toLowerCase().includes("puff") ||
        med.form.toLowerCase().includes("tube");
      const defaultQty = isLiquid ? 1 : dosesPerDay * (med.durationDays || 3);
      return {
        id: `kit-${med.id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        medicineId: med.id,
        name: med.name,
        form: med.form,
        instruction: med.instruction,
        morn: med.morn,
        noon: med.noon,
        night: med.night,
        specialSchedule: med.specialSchedule,
        food: med.food,
        durationDays: med.durationDays,
        qty: defaultQty,
        unitPrice: med.unitPrice,
        gstRate: 0,
        batchNumber: med.batchNumber,
        hsnCode: med.hsnCode,
      };
    });
    setItems(newItems);
    setDurationSummary(kit.durationSummary);
    setCareInstructions(kit.careInstructions || "");
    showToast("success", `Loaded ${kit.label} (${newItems.length} medicines)`);
  };

  const buildInvoicePdfFile = async (): Promise<{
    file: File;
    blobUrl: string;
    fileName: string;
  } | null> => {
    const sheetEl = document.getElementById("pharmacy-printable-sheet");
    if (!sheetEl) return null;

    // Clone into a fixed-width offscreen container so mobile screens & scrolling never clip/distort PDF
    const targetPxWidth =
      paperSize === "thermal_80" ? 302 : paperSize === "a5" ? 559 : 794;
    const targetPxMinHeight =
      paperSize === "thermal_80" ? 0 : paperSize === "a5" ? 794 : 1122;

    const offscreenHost = document.createElement("div");
    offscreenHost.style.position = "fixed";
    offscreenHost.style.left = "-9999px";
    offscreenHost.style.top = "0";
    offscreenHost.style.width = `${targetPxWidth}px`;
    offscreenHost.style.background = "#ffffff";
    offscreenHost.style.zIndex = "-1";

    const clone = sheetEl.cloneNode(true) as HTMLElement;
    clone.style.width = `${targetPxWidth}px`;
    clone.style.maxWidth = `${targetPxWidth}px`;
    clone.style.minHeight = targetPxMinHeight ? `${targetPxMinHeight}px` : "auto";
    clone.style.margin = "0";
    clone.style.boxShadow = "none";
    offscreenHost.appendChild(clone);
    document.body.appendChild(offscreenHost);

    try {
      const canvas = await html2canvas(clone, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
        logging: false,
        width: targetPxWidth,
        windowWidth: targetPxWidth,
      });
      const imgData = canvas.toDataURL("image/png");

      const format =
        paperSize === "thermal_80"
          ? ([80, Math.max(120, Math.round((canvas.height * 80) / canvas.width))] as [
              number,
              number,
            ])
          : paperSize === "a5"
          ? "a5"
          : "a4";

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format,
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgRatio = canvas.height / canvas.width;
      let renderW = pageWidth;
      let renderH = renderW * imgRatio;

      if (renderH > pageHeight) {
        const scaleFactor = pageHeight / renderH;
        renderW = renderW * scaleFactor;
        renderH = pageHeight;
      }

      const offsetX = (pageWidth - renderW) / 2;
      pdf.addImage(imgData, "PNG", offsetX, 0, renderW, renderH, undefined, "FAST");

      const safeInv = (activeInvoiceNumber || "INVOICE").replace(/[^a-zA-Z0-9-_]/g, "_");
      const fileName = `${safeInv}.pdf`;
      const blob = pdf.output("blob");
      const file = new File([blob], fileName, { type: "application/pdf" });
      const blobUrl = URL.createObjectURL(blob);
      return { file, blobUrl, fileName };
    } finally {
      if (offscreenHost.parentNode) offscreenHost.parentNode.removeChild(offscreenHost);
    }
  };

  const handleDownloadPdf = async () => {
    if (items.length === 0) {
      showToast("error", "Add medicines before exporting PDF.");
      return;
    }
    try {
      setExportingPdf(true);
      const result = await buildInvoicePdfFile();
      if (!result) return;
      const a = document.createElement("a");
      a.href = result.blobUrl;
      a.download = result.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(result.blobUrl), 5000);
      showToast("success", `Downloaded ${result.fileName}`);
    } catch (err: any) {
      showToast("error", err.message || "Failed to export PDF");
    } finally {
      setExportingPdf(false);
    }
  };

  const handleSendWhatsAppPdf = async () => {
    if (items.length === 0) {
      showToast("error", "Add medicines before sending PDF on WhatsApp.");
      return;
    }
    try {
      setExportingPdf(true);
      const result = await buildInvoicePdfFile();
      if (!result) return;

      const nav = navigator as Navigator & {
        canShare?: (data?: ShareData) => boolean;
      };

      if (nav.share && nav.canShare && nav.canShare({ files: [result.file] })) {
        try {
          await nav.share({
            files: [result.file],
            title: `Invoice ${activeInvoiceNumber}`,
          });
          showToast("success", "PDF invoice shared!");
          setTimeout(() => URL.revokeObjectURL(result.blobUrl), 5000);
          return;
        } catch {
          // Fallback to download + WhatsApp open if share dialog was cancelled or unsupported
        }
      }

      const cleanPhone = phone.replace(/\D/g, "");
      const waDigits = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

      // Attempt live WhatsApp API notification if configured & phone is entered
      let sentViaMeta = false;
      if (waDigits.length >= 10) {
        try {
          const cur = settingsDraft.dotMatrixMode ? "Rs. " : "₹";
          const apiRes = await fetch("/api/pharmacy/send-whatsapp", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              phone: waDigits,
              message: `${settingsDraft.clinicName} - Invoice ${activeInvoiceNumber} for ${patientName || "Patient"}: Total ${cur}${totals.grandTotal.toFixed(2)} (${paymentMethod}). Thank you!`,
            }),
          });
          const apiJson = await apiRes.json();
          if (apiJson?.mode === "meta_api") {
            sentViaMeta = true;
          }
        } catch {
          // Fall back cleanly to WhatsApp Web + PDF
        }
      }

      // Always download crisp PDF so clinic staff can attach/archive it
      const a = document.createElement("a");
      a.href = result.blobUrl;
      a.download = result.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(result.blobUrl), 5000);

      if (sentViaMeta) {
        showToast("success", `Bill sent via WhatsApp API & ${result.fileName} downloaded!`);
        return;
      }

      const waUrl = waDigits ? `https://wa.me/${waDigits}` : `https://wa.me/`;
      window.open(waUrl, "_blank", "noopener,noreferrer");

      showToast(
        "success",
        waDigits
          ? `Downloaded ${result.fileName} — attach it in the WhatsApp chat`
          : `Downloaded ${result.fileName} — select a contact in WhatsApp and attach the PDF`
      );
    } catch (err: any) {
      showToast("error", err.message || "Failed to prepare WhatsApp PDF");
    } finally {
      setExportingPdf(false);
    }
  };

  const handleUpsertRxKit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kitLabel.trim()) return;
    try {
      setSaving(true);
      const res = await fetch("/api/pharmacy/pos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "UPSERT_RX_KIT",
          kit: {
            id: editingKit?.id,
            label: kitLabel.trim(),
            durationSummary: kitDuration.trim() || "Next 5 days",
            medicineIds: kitMedicineIds,
            careInstructions: kitCareInstructions.trim(),
          },
        }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setStore(json.data);
        setIsKitModalOpen(false);
        setEditingKit(null);
        showToast("success", json.message || "Rx Kit saved!");
      } else {
        showToast("error", json.error || "Failed to save Rx Kit");
      }
    } catch (err: any) {
      showToast("error", err.message || "Error saving Rx Kit");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRxKit = async (id: string) => {
    if (!confirm("Delete this 1-Click Rx Kit?")) return;
    try {
      const res = await fetch("/api/pharmacy/pos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "DELETE_RX_KIT", id }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setStore(json.data);
        showToast("success", "Rx Kit deleted");
      }
    } catch {
      showToast("error", "Failed to delete Rx Kit");
    }
  };

  const handleToggleDotMatrixQuick = async () => {
    const nextDotMatrix = !settingsDraft.dotMatrixMode;
    const nextSettings = { ...settingsDraft, dotMatrixMode: nextDotMatrix };
    setSettingsDraft(nextSettings);
    setStore((prev) => ({ ...prev, settings: nextSettings }));

    try {
      const res = await fetch("/api/pharmacy/pos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SAVE_SETTINGS", settings: nextSettings }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setStore(json.data);
        showToast(
          "success",
          nextDotMatrix
            ? "Dot-Matrix / Impact Mode enabled (Monospace, Rs., no images)"
            : "Standard Digital Letterhead Mode enabled"
        );
      }
    } catch {
      // non-fatal
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await fetch("/api/pharmacy/pos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SAVE_SETTINGS", settings: settingsDraft }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setStore(json.data);
        setSettingsDraft(json.data.settings);
        setActiveInvoiceNumber(
          `${json.data.settings.invoicePrefix || "CAS-PH-"}${json.data.settings.nextInvoiceNumber || 1001}`
        );
        showToast("success", "Pharmacy settings & invoice layout saved!");
      } else {
        showToast("error", json.error || "Failed to save settings");
      }
    } catch (err: any) {
      showToast("error", err.message || "Error saving settings");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettingsDirect = async () => {
    try {
      setSaving(true);
      const res = await fetch("/api/pharmacy/pos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SAVE_SETTINGS",
          settings: {
            ...settingsDraft,
            invoiceTemplate,
            defaultPaperSize: paperSize,
            defaultPrintMode: printMode,
          },
        }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setStore(json.data);
        setSettingsDraft(json.data.settings);
        setIsCustomizerOpen(false);
        showToast("success", "Invoice design & sections saved as default!");
      } else {
        showToast("error", json.error || "Failed to save design");
      }
    } catch (err: any) {
      showToast("error", err.message || "Error saving design");
    } finally {
      setSaving(false);
    }
  };

  const handleUpsertMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = editingMedicine
        ? { ...medForm, id: editingMedicine.id }
        : medForm;
      const res = await fetch("/api/pharmacy/pos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "UPSERT_MEDICINE", medicine: payload }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setStore(json.data);
        if (addNewMedToBill && !editingMedicine) {
          const created = (json.data.medicines as PharmacyMedicine[]).find(
            (m) => m.name.toLowerCase() === payload.name.trim().toLowerCase()
          );
          if (created) {
            addMedicineToCart(created);
          }
        }
        setAddNewMedToBill(false);
        setIsMedModalOpen(false);
        setEditingMedicine(null);
        setMedForm(EMPTY_MEDICINE_FORM);
        showToast("success", json.message || "Medicine saved");
      } else {
        showToast("error", json.error || "Failed to save medicine");
      }
    } catch (err: any) {
      showToast("error", err.message || "Error saving medicine");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMedicine = async (id: string) => {
    if (!confirm("Delete this medicine from the pharmacy catalog?")) return;
    try {
      const res = await fetch("/api/pharmacy/pos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "DELETE_MEDICINE", id }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setStore(json.data);
        showToast("success", "Medicine removed");
      }
    } catch (err: any) {
      showToast("error", err.message || "Failed to delete medicine");
    }
  };

  const handleGenerateAndPrintInvoice = async (shouldPrint = true) => {
    if (items.length === 0) {
      showToast("error", "Add at least one medicine before generating an invoice.");
      return;
    }
    try {
      setSaving(true);
      const res = await fetch("/api/pharmacy/pos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_INVOICE",
          invoice: {
            invoiceNumber: activeInvoiceNumber,
            patientName,
            uhid,
            ageSex,
            phone,
            seenOn,
            vitals,
            chiefComplaint: [],
            diagnosis,
            toothNote,
            durationSummary,
            items,
            subtotal: totals.subtotal,
            discountPercent,
            discountAmount: totals.discountAmount,
            gstAmount: totals.gstAmount,
            roundOff: totals.roundOff,
            grandTotal: totals.grandTotal,
            amountPaid: totals.grandTotal,
            paymentMethod,
            printMode,
            careInstructions,
          },
        }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setStore(json.data);
        setSettingsDraft(json.data.settings);
        showToast("success", json.message || "Invoice saved!");
        if (shouldPrint) {
          setTimeout(() => printPharmacySheet(paperSize), 150);
        }
        setActiveInvoiceNumber(
          `${json.data.settings.invoicePrefix || "CAS-PH-"}${json.data.settings.nextInvoiceNumber}`
        );
      } else {
        showToast("error", json.error || "Failed to generate invoice");
      }
    } catch (err: any) {
      showToast("error", err.message || "Error generating invoice");
    } finally {
      setSaving(false);
    }
  };

  const handleLoadInvoiceForReprint = (inv: PharmacyInvoice) => {
    setActiveInvoiceNumber(inv.invoiceNumber);
    setPatientName(inv.patientName);
    setUhid(inv.uhid);
    setAgeSex(inv.ageSex);
    setPhone(inv.phone);
    setSeenOn(inv.seenOn);
    setVitals(inv.vitals || "");
    setDiagnosis(inv.diagnosis || "");
    setToothNote(inv.toothNote || "");
    setDurationSummary(inv.durationSummary || "Next 5 days");
    setItems(inv.items);
    setDiscountPercent(inv.discountPercent || 0);
    setPaymentMethod(inv.paymentMethod || "Cash");
    setPrintMode(inv.printMode || "combined");
    setCareInstructions(inv.careInstructions || "");
    setActiveTab("pos");
    showToast("success", `Loaded ${inv.invoiceNumber} into POS preview`);
  };

  const handleDeleteInvoice = async (id: string) => {
    if (!confirm("Delete this invoice record from history?")) return;
    try {
      const res = await fetch("/api/pharmacy/pos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "DELETE_INVOICE", id }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setStore(json.data);
        showToast("success", "Invoice deleted");
      }
    } catch {
      showToast("error", "Failed to delete invoice");
    }
  };

  const currencyLabel = settingsDraft.dotMatrixMode ? "Rs. " : "₹";
  const lowStockCount = store.medicines.filter(
    (m) => m.stockQty <= m.lowStockThreshold
  ).length;
  const totalSalesRevenue = store.invoices.reduce(
    (acc, inv) => acc + (Number(inv.grandTotal) || 0),
    0
  );

  return (
    <div className="space-y-5">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-bold shadow-xl border ${
            toast.type === "success"
              ? "bg-emerald-950 text-emerald-100 border-emerald-700"
              : "bg-rose-950 text-rose-100 border-rose-700"
          }`}
        >
          {toast.type === "success" ? (
            <Check className="h-4 w-4 text-emerald-400" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-rose-400" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Top Header & Navigation Tabs */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-xs">
              <Pill className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-heading text-base sm:text-xl font-bold text-slate-900 truncate">
                Pharmacy POS &amp; Invoice Generator
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                Dispense prescriptions, manage pricing &amp; print A4/A5/Thermal or Dot-Matrix bills
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto w-full lg:w-auto pb-1 lg:pb-0">
            <button
              type="button"
              onClick={() => setActiveTab("pos")}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                activeTab === "pos"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              <span>POS &amp; Invoice</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("catalog")}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                activeTab === "catalog"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Package className="h-3.5 w-3.5" />
              <span>Prices &amp; Stock</span>
              {lowStockCount > 0 && (
                <span className="rounded-full bg-amber-500 px-1.5 py-0.2 text-[10px] text-white">
                  {lowStockCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                activeTab === "history"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>Invoices ({store.invoices.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("settings")}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                activeTab === "settings"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Settings</span>
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading Pharmacy POS workspace...
        </div>
      ) : (
        <>
          {/* ============================================================== */}
          {/* TAB 1: POS & LIVE EDITABLE INVOICE GENERATOR                   */}
          {/* ============================================================== */}
          {activeTab === "pos" && (
            <div className="space-y-4 pb-20 xl:pb-0">
              {/* Mobile Pane Switcher (< xl) */}
              <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 xl:hidden">
                <button
                  type="button"
                  onClick={() => setMobilePosPane("builder")}
                  className={`rounded-xl py-2 text-xs font-bold transition-colors ${
                    mobilePosPane === "builder"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  1. Bill Builder ({items.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePosPane("preview")}
                  className={`rounded-xl py-2 text-xs font-bold transition-colors ${
                    mobilePosPane === "preview"
                      ? "bg-teal-600 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  2. Invoice Preview &amp; Print
                </button>
              </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* LEFT: BILLING CONTROLS & EDITABLE MEDICINE LIST */}
              <div
                className={`xl:col-span-5 space-y-4 ${
                  mobilePosPane === "builder" ? "block" : "hidden xl:block"
                }`}
              >
                {/* Patient Lookup & Demographics */}
                <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-teal-600" />
                      <span>Patient &amp; Invoice Details</span>
                    </h2>
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                      {activeInvoiceNumber}
                    </span>
                  </div>

                  {/* Quick Patient Search */}
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={patientSearch}
                      onFocus={() => setShowPatientDropdown(true)}
                      onBlur={() => setTimeout(() => setShowPatientDropdown(false), 180)}
                      onChange={(e) => {
                        setPatientSearch(e.target.value);
                        setShowPatientDropdown(true);
                      }}
                      placeholder="Search existing patient by name or phone..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
                    />
                    {showPatientDropdown && filteredPatients.length > 0 && (
                      <div className="absolute z-20 mt-1 w-full rounded-xl border border-slate-200 bg-white shadow-lg max-h-48 overflow-y-auto">
                        {filteredPatients.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onMouseDown={() => {
                              setPatientName(p.name);
                              setPhone(p.phone);
                              setUhid(p.patientCode ? `#${p.patientCode}` : p.id.slice(-6).toUpperCase());
                              setAgeSex(
                                `${p.age ? `${p.age} y` : "30 y"}, ${
                                  p.gender ? p.gender.charAt(0).toUpperCase() + p.gender.slice(1) : "Adult"
                                }`
                              );
                              setPatientSearch("");
                              setShowPatientDropdown(false);
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 text-left text-xs hover:bg-teal-50 border-b border-slate-100 last:border-0"
                          >
                            <span className="font-semibold text-slate-800">{p.name}</span>
                            <span className="font-mono text-[11px] text-slate-500">{p.phone}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Editable Patient Fields */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Patient Name
                      </label>
                      <input
                        type="text"
                        value={patientName}
                        onChange={(e) => setPatientName(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Phone
                      </label>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 ..."
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Duration Header
                      </label>
                      <input
                        type="text"
                        value={durationSummary}
                        onChange={(e) => setDurationSummary(e.target.value)}
                        placeholder="Next 7 days"
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Age, Sex
                      </label>
                      <input
                        type="text"
                        value={ageSex}
                        onChange={(e) => setAgeSex(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                        Seen On / Date
                      </label>
                      <input
                        type="text"
                        value={seenOn}
                        onChange={(e) => setSeenOn(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* 1-Click Dental Procedure Prescription Kits */}
                <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      1-Click Dental Rx Kits
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab("settings")}
                      className="text-[10.5px] font-semibold text-teal-700 hover:underline"
                    >
                      Manage Kits
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {store.rxKits.map((kit) => (
                      <button
                        key={kit.id}
                        type="button"
                        onClick={() => applyDentalKit(kit)}
                        className="rounded-xl border border-teal-200 bg-teal-50/70 hover:bg-teal-100 px-2.5 py-1.5 text-[11px] font-bold text-teal-800 transition-colors"
                      >
                        + {kit.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick-Add Medicines from Catalog */}
                <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                      <Pill className="h-3.5 w-3.5 text-teal-600" />
                      <span>Add Medicines</span>
                    </h2>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMedicine(null);
                          setMedForm(EMPTY_MEDICINE_FORM);
                          setAddNewMedToBill(true);
                          setIsMedModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-600 hover:bg-teal-700 px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        <Plus className="h-3 w-3" />
                        <span>New Medicine</span>
                      </button>
                      <button
                        type="button"
                        onClick={addCustomBlankItem}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Custom Item</span>
                      </button>
                    </div>
                  </div>

                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={posMedSearch}
                      onChange={(e) => setPosMedSearch(e.target.value)}
                      placeholder="Search medicine by name, salt, category..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                    {filteredPosMedicines.map((med) => {
                      const lowStock = med.stockQty <= med.lowStockThreshold;
                      return (
                        <button
                          key={med.id}
                          type="button"
                          onClick={() => addMedicineToCart(med)}
                          className="w-full flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-teal-50 hover:border-teal-200 px-3 py-2 text-left transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {med.name}
                            </div>
                            <div className="text-[10px] text-slate-500 flex items-center gap-2">
                              <span>{med.form}</span>
                              <span>•</span>
                              <span className={lowStock ? "text-rose-600 font-bold" : ""}>
                                Stock: {med.stockQty}
                              </span>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="text-xs font-bold font-mono text-teal-700">
                              {currencyLabel}
                              {med.unitPrice.toFixed(2)}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Editable Cart Items */}
                <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Editable Prescription &amp; Bill Items ({items.length})
                  </h2>

                  {items.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-4 text-center">
                      Click any medicine above to add it to the prescription &amp; invoice.
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                      {items.map((item) => {
                        const lineAmount = (Number(item.qty) || 0) * (Number(item.unitPrice) || 0);
                        return (
                          <div
                            key={item.id}
                            className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <input
                                type="text"
                                value={item.name}
                                onChange={(e) => updateCartItem(item.id, { name: e.target.value })}
                                className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
                              />
                              <span className="font-mono text-xs font-extrabold text-teal-700 tabular-nums shrink-0">
                                {currencyLabel}
                                {lineAmount.toFixed(2)}
                              </span>
                              <button
                                type="button"
                                onClick={() => removeCartItem(item.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 shrink-0"
                                title="Remove item"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              <div>
                                <label className="block text-[9.5px] font-semibold text-slate-500 mb-0.5">
                                  Form
                                </label>
                                <input
                                  type="text"
                                  value={item.form}
                                  onChange={(e) => updateCartItem(item.id, { form: e.target.value })}
                                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px]"
                                />
                              </div>
                              <div>
                                <label className="block text-[9.5px] font-semibold text-slate-500 mb-0.5">
                                  Days
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  value={item.durationDays}
                                  onChange={(e) =>
                                    updateCartItem(item.id, {
                                      durationDays: Math.max(1, Number(e.target.value) || 1),
                                    })
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px]"
                                />
                              </div>
                              <div>
                                <label className="block text-[9.5px] font-semibold text-slate-500 mb-0.5">
                                  Qty
                                </label>
                                <div className="flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateCartItem(item.id, {
                                        qty: Math.max(1, (Number(item.qty) || 1) - 1),
                                      })
                                    }
                                    className="px-2 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100"
                                  >
                                    -
                                  </button>
                                  <input
                                    type="number"
                                    min={1}
                                    value={item.qty}
                                    onChange={(e) =>
                                      updateCartItem(item.id, {
                                        qty: Math.max(1, Number(e.target.value) || 1),
                                      })
                                    }
                                    className="w-full text-center text-[11px] font-bold focus:outline-none tabular-nums"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateCartItem(item.id, {
                                        qty: (Number(item.qty) || 1) + 1,
                                      })
                                    }
                                    className="px-2 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                              <div>
                                <label className="block text-[9.5px] font-semibold text-slate-500 mb-0.5">
                                  Unit Price
                                </label>
                                <input
                                  type="number"
                                  step="0.5"
                                  min={0}
                                  value={item.unitPrice}
                                  onChange={(e) =>
                                    updateCartItem(item.id, {
                                      unitPrice: Math.max(0, Number(e.target.value) || 0),
                                    })
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-mono font-bold tabular-nums"
                                />
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                {(
                                  [
                                    { key: "morn", label: "Morn" },
                                    { key: "noon", label: "Noon" },
                                    { key: "night", label: "Night" },
                                  ] as const
                                ).map((slot) => {
                                  const active = Boolean(item[slot.key]);
                                  return (
                                    <button
                                      key={slot.key}
                                      type="button"
                                      onClick={() =>
                                        updateCartItem(item.id, { [slot.key]: !active })
                                      }
                                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                        active
                                          ? "bg-slate-900 text-white"
                                          : "border border-slate-200 bg-white text-slate-500 hover:bg-slate-100"
                                      }`}
                                    >
                                      {slot.label}
                                    </button>
                                  );
                                })}
                              </div>

                              <select
                                value={item.food}
                                onChange={(e) => updateCartItem(item.id, { food: e.target.value })}
                                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium"
                              >
                                {FOOD_OPTIONS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <input
                              type="text"
                              value={item.instruction}
                              onChange={(e) =>
                                updateCartItem(item.id, { instruction: e.target.value })
                              }
                              placeholder="Optional instruction note..."
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10.5px] italic text-slate-600"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Discount, Payment & Generate Buttons */}
                  <div className="border-t border-slate-200 pt-3 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                          Discount (%)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={discountPercent}
                          onChange={(e) =>
                            setDiscountPercent(Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                          }
                          className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                          Payment Mode
                        </label>
                        <div className="grid grid-cols-4 gap-1">
                          {(["Cash", "UPI", "Card", "Split"] as PaymentMethod[]).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setPaymentMethod(mode)}
                              className={`rounded-lg py-1.5 text-[11px] font-bold transition-colors ${
                                paymentMethod === mode
                                  ? "bg-slate-900 text-white"
                                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                              }`}
                            >
                              {mode}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-2xl bg-slate-900 px-4 py-3 text-white">
                      <span className="text-xs font-semibold text-slate-300">Net Payable</span>
                      <span className="font-mono text-lg font-extrabold">
                        {currencyLabel}
                        {totals.grandTotal.toFixed(2)}
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[10px] font-semibold text-slate-500">
                          Post-Op Care / Consent Tip Box (Auto-filled by Rx Kits)
                        </label>
                        {careInstructions && (
                          <button
                            type="button"
                            onClick={() => setCareInstructions("")}
                            className="text-[10px] text-rose-600 hover:underline"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <textarea
                        rows={2}
                        value={careInstructions}
                        onChange={(e) => setCareInstructions(e.target.value)}
                        placeholder="Optional post-op instructions (e.g. Bite on gauze for 30 mins...)"
                        className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] text-slate-700"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        disabled={saving || items.length === 0}
                        onClick={() => handleGenerateAndPrintInvoice(false)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-2.5 text-xs font-bold text-slate-800 disabled:opacity-50"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        disabled={exportingPdf || items.length === 0}
                        onClick={handleSendWhatsAppPdf}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-2.5 py-2.5 text-xs font-bold text-white shadow-sm disabled:opacity-50"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>{exportingPdf ? "PDF..." : "WhatsApp PDF"}</span>
                      </button>
                      <button
                        type="button"
                        disabled={saving || items.length === 0}
                        onClick={() => handleGenerateAndPrintInvoice(true)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 px-2.5 py-2.5 text-xs font-bold text-white shadow-sm disabled:opacity-50"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>{saving ? "Saving..." : "Print"}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT: LIVE PRINTABLE PREVIEW + PRINTER TOOLBAR */}
              <div
                className={`xl:col-span-7 space-y-3 ${
                  mobilePosPane === "preview" ? "block" : "hidden xl:block"
                }`}
              >
                <div className="rounded-2xl border border-slate-200 bg-white p-3 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
                  {/* Design Template, Paper Size & Print Mode */}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={invoiceTemplate}
                      onChange={(e) =>
                        setInvoiceTemplate(e.target.value as PharmacyInvoiceTemplate)
                      }
                      aria-label="Invoice Design Template"
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700"
                    >
                      <option value="modern-clinic">Design: Modern Clinic</option>
                      <option value="classic-minimal">Design: Classic Minimal</option>
                      <option value="structured-receipt">Design: Structured Receipt</option>
                    </select>

                    <select
                      value={paperSize}
                      onChange={(e) => setPaperSize(e.target.value as PharmacyPaperSize)}
                      aria-label="Paper Size"
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700"
                    >
                      <option value="a4">A4 Document</option>
                      <option value="a5">A5 Dental Pad</option>
                      <option value="thermal_80">80mm Thermal</option>
                    </select>

                    <select
                      value={printMode}
                      onChange={(e) => setPrintMode(e.target.value as PharmacyPrintMode)}
                      aria-label="Print Content Mode"
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700"
                    >
                      <option value="combined">Rx + Pharmacy Bill</option>
                      <option value="invoice">Pharmacy Invoice Only</option>
                      <option value="rx">Prescription Only (No Price)</option>
                    </select>
                  </div>

                  {/* Dot-Matrix / Impact Mode Quick Toggle */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsCustomizerOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 px-3 py-1.5 text-xs font-bold text-teal-800 transition-colors"
                      title="Open slide-over sidebar to add, remove, or restyle invoice sections"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span>Customize Sections</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleDotMatrixQuick}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                        settingsDraft.dotMatrixMode
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                      title="Optimizes for Epson/TVS 9-pin/24-pin: Monospace, ₹ → Rs., disables images"
                    >
                      <span>Dot-Matrix / Impact Mode</span>
                      <span
                        className={`rounded px-1.5 py-0.2 text-[10px] ${
                          settingsDraft.dotMatrixMode
                            ? "bg-emerald-500 text-white"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {settingsDraft.dotMatrixMode ? "ON" : "OFF"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={exportingPdf || items.length === 0}
                      onClick={handleDownloadPdf}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 disabled:opacity-50"
                      title="Download Invoice as PDF"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => printPharmacySheet(paperSize)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Print</span>
                    </button>
                  </div>
                </div>

                {/* Live Preview Container (Compact single-viewport fit) */}
                <div className="rounded-2xl bg-slate-900/95 p-2.5 sm:p-4 overflow-x-auto">
                  <PharmacyInvoicePreview
                    settings={settingsDraft}
                    paperSize={paperSize}
                    printMode={printMode}
                    invoiceTemplate={invoiceTemplate}
                    invoiceNumber={activeInvoiceNumber}
                    patientName={patientName}
                    ageSex={ageSex}
                    phone={phone}
                    seenOn={seenOn}
                    vitals={vitals}
                    chiefComplaint={[]}
                    diagnosis={diagnosis}
                    toothNote={toothNote}
                    durationSummary={durationSummary}
                    items={items}
                    subtotal={totals.subtotal}
                    discountPercent={discountPercent}
                    discountAmount={totals.discountAmount}
                    roundOff={totals.roundOff}
                    grandTotal={totals.grandTotal}
                    amountPaid={totals.grandTotal}
                    paymentMethod={paymentMethod}
                    careInstructions={careInstructions}
                  />
                </div>
              </div>
            </div>

            {/* Mobile Sticky Checkout Bar (< xl) */}
            <div className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md px-4 py-2.5 flex items-center justify-between gap-3 xl:hidden shadow-lg">
              <div>
                <div className="text-[10px] font-semibold text-slate-500">Net Payable</div>
                <div className="font-mono text-base font-extrabold text-slate-900 tabular-nums">
                  {currencyLabel}
                  {totals.grandTotal.toFixed(2)}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={exportingPdf || items.length === 0}
                  onClick={handleSendWhatsAppPdf}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>WhatsApp</span>
                </button>
                <button
                  type="button"
                  disabled={saving || items.length === 0}
                  onClick={() => handleGenerateAndPrintInvoice(true)}
                  className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print</span>
                </button>
              </div>
            </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: MEDICINE CATALOG, PRICING & STOCK                       */}
          {/* ============================================================== */}
          {activeTab === "catalog" && (
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Medicine Catalog &amp; Pricing ({store.medicines.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Add medicines, change selling price, MRP, stock quantity, and default dosage schedule
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={catalogSearch}
                      onChange={(e) => setCatalogSearch(e.target.value)}
                      placeholder="Filter catalog..."
                      className="rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMedicine(null);
                      setMedForm(EMPTY_MEDICINE_FORM);
                      setIsMedModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 px-3.5 py-2 text-xs font-bold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Medicine</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                      <th className="py-2.5 pr-3">Medicine &amp; Salt</th>
                      <th className="py-2.5 pr-3">Form / Schedule</th>
                      <th className="py-2.5 pr-3">Batch / Expiry</th>
                      <th className="py-2.5 pr-3 text-right">MRP</th>
                      <th className="py-2.5 pr-3 text-right">Selling Price</th>
                      <th className="py-2.5 pr-3 text-right">Stock</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCatalog.map((med) => {
                      const lowStock = med.stockQty <= med.lowStockThreshold;
                      return (
                        <tr key={med.id} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-3">
                            <div className="font-bold text-slate-900">{med.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {med.genericName || med.category}
                            </div>
                          </td>
                          <td className="py-3 pr-3">
                            <div className="font-semibold text-slate-800">{med.form}</div>
                            <div className="text-[11px] text-slate-500">
                              {med.morn ? "1" : "0"}-{med.noon ? "1" : "0"}-{med.night ? "1" : "0"} •{" "}
                              {med.food} • {med.durationDays}d
                            </div>
                          </td>
                          <td className="py-3 pr-3 font-mono text-[11px] text-slate-600">
                            <div>{med.batchNumber || "—"}</div>
                            <div className="text-slate-400">{med.expiryDate || "—"}</div>
                          </td>
                          <td className="py-3 pr-3 text-right font-mono text-slate-500">
                            {currencyLabel}
                            {med.mrp.toFixed(2)}
                          </td>
                          <td className="py-3 pr-3 text-right font-mono font-bold text-teal-700">
                            {currencyLabel}
                            {med.unitPrice.toFixed(2)}
                          </td>
                          <td className="py-3 pr-3 text-right">
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                lowStock
                                  ? "bg-rose-100 text-rose-700"
                                  : "bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              {med.stockQty}
                            </span>
                          </td>
                          <td className="py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMedicine(med);
                                setMedForm({ ...med });
                                setIsMedModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                              title="Edit Medicine & Price"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMedicine(med.id)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                              title="Delete Medicine"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: INVOICE HISTORY                                         */}
          {/* ============================================================== */}
          {activeTab === "history" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-xs font-semibold text-slate-500">Total Invoices</div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">
                    {store.invoices.length}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-xs font-semibold text-slate-500">Total Pharmacy Revenue</div>
                  <div className="mt-1 text-2xl font-bold font-mono text-teal-700">
                    {currencyLabel}
                    {totalSalesRevenue.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-xs font-semibold text-slate-500">Low Stock Alerts</div>
                  <div className="mt-1 text-2xl font-bold text-amber-600">{lowStockCount}</div>
                </div>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-slate-900">Saved Invoices</h2>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      placeholder="Search invoice # or patient..."
                      className="rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs"
                    />
                  </div>
                </div>

                {filteredInvoices.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    No invoices generated yet. Create one in the POS &amp; Invoice tab.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                          <th className="py-2.5 pr-3">Invoice #</th>
                          <th className="py-2.5 pr-3">Patient</th>
                          <th className="py-2.5 pr-3">Date</th>
                          <th className="py-2.5 pr-3">Items</th>
                          <th className="py-2.5 pr-3">Payment</th>
                          <th className="py-2.5 pr-3 text-right">Net Total</th>
                          <th className="py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredInvoices.map((inv) => (
                          <tr key={inv.id} className="hover:bg-slate-50/70">
                            <td className="py-3 pr-3 font-mono font-bold text-slate-900">
                              {inv.invoiceNumber}
                            </td>
                            <td className="py-3 pr-3">
                              <div className="font-semibold text-slate-800">{inv.patientName}</div>
                              <div className="text-[11px] text-slate-500">{inv.phone}</div>
                            </td>
                            <td className="py-3 pr-3 text-slate-600">{inv.seenOn}</td>
                            <td className="py-3 pr-3">{inv.items.length} items</td>
                            <td className="py-3 pr-3">
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold">
                                {inv.paymentMethod}
                              </span>
                            </td>
                            <td className="py-3 pr-3 text-right font-mono font-bold text-teal-700">
                              {currencyLabel}
                              {Number(inv.grandTotal).toFixed(2)}
                            </td>
                            <td className="py-3 text-right whitespace-nowrap space-x-1">
                              <button
                                type="button"
                                onClick={() => handleLoadInvoiceForReprint(inv)}
                                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 hover:bg-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700"
                              >
                                <Printer className="h-3 w-3" />
                                <span>Load / Reprint</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteInvoice(inv.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                title="Delete Invoice"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 4: PHARMACY SETTINGS (ALL EDITABLE + DOT-MATRIX MODE)      */}
          {/* ============================================================== */}
          {activeTab === "settings" && (
            <form
              onSubmit={handleSaveSettings}
              className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Pharmacy Invoice &amp; Prescription Settings
                  </h2>
                  <p className="text-xs text-slate-500">
                    Customize every detail shown on your prescription &amp; pharmacy invoice, including Dot-Matrix printer optimization
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? "Saving..." : "Save Settings"}</span>
                </button>
              </div>

              {/* Printer & Dot-Matrix / Impact Mode Box */}
              <div className="rounded-2xl border-2 border-slate-900/10 bg-slate-50 p-4 space-y-4">
                <label className="flex items-center justify-between gap-4 cursor-pointer">
                  <div>
                    <span className="text-sm font-bold text-slate-900 block">
                      Dot-Matrix / Impact Mode
                    </span>
                    <span className="text-xs text-slate-600">
                      Optimizes for Epson/TVS 9-pin/24-pin: Monospace, ₹ &rarr; Rs., disables images
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settingsDraft.dotMatrixMode}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        dotMatrixMode: e.target.checked,
                      }))
                    }
                    className="h-5 w-5 rounded accent-teal-600 cursor-pointer"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 pt-2 border-t border-slate-200">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Invoice Design
                    </label>
                    <select
                      value={settingsDraft.invoiceTemplate || "modern-clinic"}
                      onChange={(e) => {
                        const val = e.target.value as PharmacyInvoiceTemplate;
                        setSettingsDraft((prev) => ({
                          ...prev,
                          invoiceTemplate: val,
                        }));
                        setInvoiceTemplate(val);
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                    >
                      <option value="modern-clinic">Modern Clinic</option>
                      <option value="classic-minimal">Classic Minimal</option>
                      <option value="structured-receipt">Structured Receipt</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Default Paper Size
                    </label>
                    <select
                      value={settingsDraft.defaultPaperSize}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          defaultPaperSize: e.target.value as PharmacyPaperSize,
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                    >
                      <option value="a4">A4 Document</option>
                      <option value="a5">A5 Dental Pad</option>
                      <option value="thermal_80">80mm Thermal</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Default Print Mode
                    </label>
                    <select
                      value={settingsDraft.defaultPrintMode}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          defaultPrintMode: e.target.value as PharmacyPrintMode,
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                    >
                      <option value="combined">Rx + Pharmacy Bill</option>
                      <option value="invoice">Pharmacy Invoice Only</option>
                      <option value="rx">Prescription Only</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Invoice Prefix
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.invoicePrefix}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, invoicePrefix: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Next Invoice Number
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={settingsDraft.nextInvoiceNumber}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          nextInvoiceNumber: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Doctor & Clinic Header Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Doctor Name
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.doctorName}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, doctorName: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Doctor Qualification
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.doctorQualification}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        doctorQualification: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Specialty / Subtitle
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.doctorSpecialty}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, doctorSpecialty: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Registration No.
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.doctorRegNo}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, doctorRegNo: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Clinic Name
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.clinicName}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, clinicName: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Clinic Phone / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.phone}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        phone: e.target.value,
                        whatsappNumber: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Clinic Address
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.clinicAddress}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, clinicAddress: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Drug License No. (Optional)
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.drugLicenseNo}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, drugLicenseNo: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    GSTIN (Optional)
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.gstin}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, gstin: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Footer Heading
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.footerHeading}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, footerHeading: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Footer CTA Text
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.footerCta}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, footerCta: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp QR Number
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.whatsappNumber}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, whatsappNumber: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    QR Prefix Label
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.footerQrPrefix || "Send Hi to"}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, footerQrPrefix: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Footer Subtext (Bottom Line)
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.footerSubtext}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, footerSubtext: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex items-center gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Header Color
                    </label>
                    <input
                      type="color"
                      value={settingsDraft.headerBgColor}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          headerBgColor: e.target.value,
                        }))
                      }
                      className="h-9 w-16 rounded-lg border border-slate-200 p-1 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Header Text
                    </label>
                    <input
                      type="color"
                      value={settingsDraft.headerTextColor || "#ffffff"}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          headerTextColor: e.target.value,
                        }))
                      }
                      className="h-9 w-16 rounded-lg border border-slate-200 p-1 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Footer Color
                    </label>
                    <input
                      type="color"
                      value={settingsDraft.footerBannerBgColor || settingsDraft.headerBgColor}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          footerBannerBgColor: e.target.value,
                        }))
                      }
                      className="h-9 w-16 rounded-lg border border-slate-200 p-1 cursor-pointer"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Logo URL or Upload
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={settingsDraft.logoUrl}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, logoUrl: e.target.value }))
                      }
                      className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                    <label className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 cursor-pointer shrink-0">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === "string") {
                              setSettingsDraft((prev) => ({
                                ...prev,
                                logoUrl: reader.result as string,
                              }));
                            }
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Display Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
                {[
                  { key: "showHeader", label: "Show Header Banner" },
                  { key: "showFooter", label: "Show Footer Banner" },
                  { key: "showLogo", label: "Show Clinic Logo" },
                  { key: "showPricesOnRx", label: "Show Amount on Prescription" },
                  { key: "showRateColumn", label: "Show Unit Rate Column on Bill" },
                  { key: "showWhatsappQr", label: "Show WhatsApp QR Footer" },
                  { key: "showDoctorSignature", label: "Show Doctor Signature Line" },
                  { key: "showToothDiagram", label: "Show Dental Tooth Badge" },
                  { key: "showChiefComplaint", label: "Show Diagnosis / Notes Block" },
                  { key: "showCareInstructions", label: "Show Post-Op Care Tip Box" },
                ].map((toggle) => (
                  <label
                    key={toggle.key}
                    className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <span>{toggle.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean((settingsDraft as any)[toggle.key])}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          [toggle.key]: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-teal-600"
                    />
                  </label>
                ))}
              </div>

              {/* 1-Click Dental Rx Kits Plan Generator Manager */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      1-Click Dental Rx Kits (Plan Generator)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Create or edit different procedure plans so you can load them in 1 click inside the POS
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingKit(null);
                      setKitLabel("");
                      setKitDuration("Next 5 days");
                      setKitMedicineIds([]);
                      setKitCareInstructions("");
                      setIsKitModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-teal-600 hover:bg-teal-700 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New Plan / Kit</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {store.rxKits.map((kit) => (
                    <div
                      key={kit.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">{kit.label}</div>
                        <div className="text-[11px] text-slate-500">
                          {kit.durationSummary} • {kit.medicineIds.length} medicines
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingKit(kit);
                            setKitLabel(kit.label);
                            setKitDuration(kit.durationSummary);
                            setKitMedicineIds(kit.medicineIds);
                            setKitCareInstructions(kit.careInstructions || "");
                            setIsKitModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                          title="Edit Plan"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRxKit(kit.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete Plan"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </form>
          )}
        </>
      )}

      {/* ================================================================== */}
      {/* SLIDE-OVER SIDEBAR: FULL EDITABLE INVOICE CUSTOMIZER               */}
      {/* ================================================================== */}
      <InvoiceCustomizerDrawer
        isOpen={isCustomizerOpen}
        onClose={() => setIsCustomizerOpen(false)}
        settings={settingsDraft}
        onChangeSettings={(patch) => {
          setSettingsDraft((prev) => ({ ...prev, ...patch }));
          if (patch.invoiceTemplate) {
            setInvoiceTemplate(patch.invoiceTemplate);
          }
        }}
        paperSize={paperSize}
        onChangePaperSize={setPaperSize}
        printMode={printMode}
        onChangePrintMode={setPrintMode}
        onSaveDefaults={handleSaveSettingsDirect}
        saving={saving}
      />

      {/* ================================================================== */}
      {/* MODAL: ADD / EDIT 1-CLICK RX KIT                                   */}
      {/* ================================================================== */}
      {isKitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleUpsertRxKit}
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingKit ? "Edit 1-Click Rx Plan" : "Create New 1-Click Rx Plan"}
              </h3>
              <button
                type="button"
                onClick={() => setIsKitModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Plan / Kit Name *
                </label>
                <input
                  type="text"
                  required
                  value={kitLabel}
                  onChange={(e) => setKitLabel(e.target.value)}
                  placeholder="e.g., Implant Surgery Kit"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Duration Label
                </label>
                <input
                  type="text"
                  value={kitDuration}
                  onChange={(e) => setKitDuration(e.target.value)}
                  placeholder="Next 5 days"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Select Medicines Included ({kitMedicineIds.length})
              </label>
              <div className="max-h-56 overflow-y-auto space-y-1.5 rounded-xl border border-slate-200 p-2.5">
                {store.medicines.map((med) => {
                  const checked = kitMedicineIds.includes(med.id);
                  return (
                    <label
                      key={med.id}
                      className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs cursor-pointer ${
                        checked ? "bg-teal-50 font-semibold text-teal-900" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setKitMedicineIds((prev) =>
                              prev.includes(med.id)
                                ? prev.filter((id) => id !== med.id)
                                : [...prev, med.id]
                            )
                          }
                        />
                        <span className="truncate">{med.name}</span>
                      </div>
                      <span className="font-mono text-[11px] shrink-0">
                        {currencyLabel}
                        {med.unitPrice.toFixed(2)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Post-Op Care &amp; Consent Instructions (Auto-attached to prescription)
              </label>
              <textarea
                rows={3}
                value={kitCareInstructions}
                onChange={(e) => setKitCareInstructions(e.target.value)}
                placeholder="e.g., Bite on gauze for 30 mins, avoid hot/spicy food for 24 hours..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-700"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsKitModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-teal-600 hover:bg-teal-700 px-4 py-2 text-xs font-bold text-white"
              >
                {saving ? "Saving..." : "Save Plan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL: ADD / EDIT MEDICINE & PRICE                                 */}
      {/* ================================================================== */}
      {isMedModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleUpsertMedicine}
            className="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingMedicine ? "Edit Medicine & Pricing" : "Add New Medicine"}
              </h3>
              <button
                type="button"
                onClick={() => setIsMedModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Medicine Name *
                </label>
                <input
                  type="text"
                  required
                  value={medForm.name}
                  onChange={(e) => setMedForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g., Amoxicillin 500 mg + Clavulanic Acid"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Generic / Composition
                </label>
                <input
                  type="text"
                  value={medForm.genericName}
                  onChange={(e) => setMedForm((p) => ({ ...p, genericName: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Dosage Form
                </label>
                <input
                  type="text"
                  value={medForm.form}
                  onChange={(e) => setMedForm((p) => ({ ...p, form: e.target.value }))}
                  placeholder="1 Tab, 10 ml, 2 puffs"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Selling Price per Unit ({currencyLabel.trim()}) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  required
                  value={medForm.unitPrice}
                  onChange={(e) =>
                    setMedForm((p) => ({ ...p, unitPrice: Number(e.target.value) || 0 }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  MRP ({currencyLabel.trim()})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={medForm.mrp}
                  onChange={(e) =>
                    setMedForm((p) => ({ ...p, mrp: Number(e.target.value) || 0 }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Stock Quantity
                </label>
                <input
                  type="number"
                  min={0}
                  value={medForm.stockQty}
                  onChange={(e) =>
                    setMedForm((p) => ({ ...p, stockQty: Number(e.target.value) || 0 }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Batch Number
                </label>
                <input
                  type="text"
                  value={medForm.batchNumber}
                  onChange={(e) => setMedForm((p) => ({ ...p, batchNumber: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Expiry (YYYY-MM)
                </label>
                <input
                  type="text"
                  value={medForm.expiryDate}
                  onChange={(e) => setMedForm((p) => ({ ...p, expiryDate: e.target.value }))}
                  placeholder="2027-12"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
                />
              </div>

              <div className="sm:col-span-2 flex flex-wrap items-center gap-4 pt-1">
                <span className="text-xs font-semibold text-slate-700">Default Timing:</span>
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={medForm.morn}
                    onChange={(e) => setMedForm((p) => ({ ...p, morn: e.target.checked }))}
                  />
                  <span>Morn</span>
                </label>
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={medForm.noon}
                    onChange={(e) => setMedForm((p) => ({ ...p, noon: e.target.checked }))}
                  />
                  <span>Noon</span>
                </label>
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={medForm.night}
                    onChange={(e) => setMedForm((p) => ({ ...p, night: e.target.checked }))}
                  />
                  <span>Night</span>
                </label>
                <select
                  value={medForm.food}
                  onChange={(e) => setMedForm((p) => ({ ...p, food: e.target.value }))}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                >
                  {FOOD_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1.5 text-xs">
                  <span>Days:</span>
                  <input
                    type="number"
                    min={1}
                    value={medForm.durationDays}
                    onChange={(e) =>
                      setMedForm((p) => ({
                        ...p,
                        durationDays: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                    className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Default Instruction
                </label>
                <input
                  type="text"
                  value={medForm.instruction}
                  onChange={(e) => setMedForm((p) => ({ ...p, instruction: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Post-Op Care &amp; Consent Instructions (Auto-attached to prescription)
              </label>
              <textarea
                rows={3}
                value={kitCareInstructions}
                onChange={(e) => setKitCareInstructions(e.target.value)}
                placeholder="e.g., Bite on gauze for 30 mins, avoid hot/spicy food for 24 hours..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-700"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsMedModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-teal-600 hover:bg-teal-700 px-4 py-2 text-xs font-bold text-white"
              >
                {saving ? "Saving..." : "Save Medicine"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
