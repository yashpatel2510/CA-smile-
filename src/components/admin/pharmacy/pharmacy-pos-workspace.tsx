"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  AlertTriangle,
  Check,
  Download,
  Edit2,
  History,
  Maximize2,
  MessageCircle,
  Minimize2,
  Package,
  PackageCheck,
  PackagePlus,
  PenTool,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShoppingCart,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import {
  cloneCleanPrintableSheet,
  InvoiceInlinePatch,
  PharmacyInvoicePreview,
  printPharmacySheet,
} from "@/components/admin/pharmacy/pharmacy-invoice-preview";
import { InvoiceCustomizerDrawer } from "@/components/admin/pharmacy/invoice-customizer-drawer";
import {
  SignaturePadModal,
  SignaturePadResult,
} from "@/components/admin/pharmacy/signature-pad-modal";
import {
  ReorderListModal,
  ReturnInvoiceModal,
  ReturnInvoicePayload,
  StockAdjustModal,
  StockAdjustPayload,
  StockLedgerModal,
} from "@/components/admin/pharmacy/inventory-modals";
import {
  computeInventorySummary,
  getExpiryStatus,
  getMedicineWorstExpiryStatus,
} from "@/lib/pharmacy/pharmacy-inventory";
import {
  calculatePharmacyTotals,
  getPharmacyItemLineTotal,
} from "@/lib/pharmacy/pharmacy-math";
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
  costPrice: 0,
  packSize: 1,
  packLabel: "Unit",
  supplierName: "",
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

function AmountInput({
  value,
  onCommit,
  className = "",
  placeholder = "0",
  ariaLabel,
  step = "any",
  min = 0,
}: {
  value: number;
  onCommit: (next: number) => void;
  className?: string;
  placeholder?: string;
  ariaLabel?: string;
  step?: string;
  min?: number;
}) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    if (!focused) {
      setDraft(Number.isFinite(value) ? String(Number(value.toFixed(2))) : "0");
    }
  }, [value, focused]);

  return (
    <input
      type="number"
      inputMode="decimal"
      step={step}
      min={min}
      aria-label={ariaLabel}
      placeholder={placeholder}
      value={draft}
      onFocus={(e) => {
        setFocused(true);
        e.currentTarget.select();
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw === "" || raw.endsWith(".")) return;
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed >= min) {
          onCommit(parsed);
        }
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = Number(draft);
        const safe = Number.isFinite(parsed) ? Math.max(min, parsed) : min;
        setDraft(String(Number(safe.toFixed(2))));
        if (Math.abs(safe - value) > 0.001) {
          onCommit(safe);
        }
      }}
      className={className}
    />
  );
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
  const [flatDiscountAmount, setFlatDiscountAmount] = useState<number | null>(null);
  const [customGrandTotal, setCustomGrandTotal] = useState<number | null>(null);
  const [customAmountPaid, setCustomAmountPaid] = useState<number | null>(null);
  const [paymentStatusLabel, setPaymentStatusLabel] = useState<string>("PAID");
  const [billSignatureUrl, setBillSignatureUrl] = useState<string | undefined>(undefined);
  const [billSignatureLabel, setBillSignatureLabel] = useState<string | undefined>(undefined);
  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Cash");
  const [paperSize, setPaperSize] = useState<PharmacyPaperSize>("a4");
  const [printMode, setPrintMode] = useState<PharmacyPrintMode>("combined");
  const [invoiceTemplate, setInvoiceTemplate] =
    useState<PharmacyInvoiceTemplate>("modern-clinic");
  const [mobilePosPane, setMobilePosPane] = useState<"builder" | "preview">("builder");
  const [previewZoomMode, setPreviewZoomMode] = useState<"fit" | "full">("fit");
  const previewStageRef = useRef<HTMLDivElement | null>(null);
  const previewMeasureRef = useRef<HTMLDivElement | null>(null);
  const [previewStageWidth, setPreviewStageWidth] = useState<number>(800);
  const [sheetMeasuredHeight, setSheetMeasuredHeight] = useState<number>(0);
  const [isCustomizerOpen, setIsCustomizerOpen] = useState(false);
  const [activeInvoiceNumber, setActiveInvoiceNumber] = useState<string>("");

  // Medicine quick search in POS
  const [posMedSearch, setPosMedSearch] = useState("");

  // Catalog tab search, filters & inventory modals
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogFilter, setCatalogFilter] = useState<"all" | "low" | "out" | "expiring">("all");
  const [editingMedicine, setEditingMedicine] = useState<PharmacyMedicine | null>(null);
  const [isMedModalOpen, setIsMedModalOpen] = useState(false);
  const [addNewMedToBill, setAddNewMedToBill] = useState(false);
  const [medForm, setMedForm] = useState<Omit<PharmacyMedicine, "id">>(EMPTY_MEDICINE_FORM);
  const [adjustingMedicine, setAdjustingMedicine] = useState<PharmacyMedicine | null>(null);
  const [isReorderModalOpen, setIsReorderModalOpen] = useState(false);
  const [isLedgerModalOpen, setIsLedgerModalOpen] = useState(false);
  const [returningInvoice, setReturningInvoice] = useState<PharmacyInvoice | null>(null);
  const [deletingInvoice, setDeletingInvoice] = useState<PharmacyInvoice | null>(null);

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
    return store.medicines.filter((m) => {
      if (catalogFilter === "low" && m.stockQty > m.lowStockThreshold) return false;
      if (catalogFilter === "out" && m.stockQty > 0) return false;
      if (catalogFilter === "expiring") {
        const exp = getMedicineWorstExpiryStatus(m);
        if (exp.status !== "expired" && exp.status !== "expiring_30" && exp.status !== "expiring_90") {
          return false;
        }
      }
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.genericName.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.batchNumber.toLowerCase().includes(q) ||
        (m.supplierName || "").toLowerCase().includes(q)
      );
    });
  }, [store.medicines, catalogSearch, catalogFilter]);

  const inventorySummary = useMemo(
    () => computeInventorySummary(store.medicines),
    [store.medicines]
  );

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

  // Responsive scale-to-fit measurement for mobile/tablet preview viewport
  useEffect(() => {
    if (activeTab !== "pos") return;
    const measure = () => {
      if (previewStageRef.current) {
        const w = previewStageRef.current.clientWidth;
        if (w > 0) setPreviewStageWidth(w);
      }
      if (previewMeasureRef.current) {
        const h = previewMeasureRef.current.scrollHeight;
        if (h > 0) setSheetMeasuredHeight(h);
      }
    };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro) {
      if (previewStageRef.current) ro.observe(previewStageRef.current);
      if (previewMeasureRef.current) ro.observe(previewMeasureRef.current);
    }
    window.addEventListener("resize", measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [activeTab, mobilePosPane, paperSize, printMode, invoiceTemplate, items.length, settingsDraft]);

  const previewNaturalWidth =
    paperSize === "thermal_80" ? 302 : paperSize === "a5" ? 559 : 794;
  const availablePreviewWidth = Math.max(240, previewStageWidth - 20);
  const previewScale =
    previewZoomMode === "fit" && availablePreviewWidth < previewNaturalWidth
      ? Math.max(0.32, availablePreviewWidth / previewNaturalWidth)
      : 1;

  // Totals Calculation (supports custom line amounts, flat discount, custom payable & paid)
  const totals = useMemo(
    () =>
      calculatePharmacyTotals({
        items,
        discountPercent,
        flatDiscountAmount,
        customGrandTotal,
        customAmountPaid,
      }),
    [items, discountPercent, flatDiscountAmount, customGrandTotal, customAmountPaid]
  );

  const effectiveSignatureUrl =
    billSignatureUrl !== undefined ? billSignatureUrl : settingsDraft.signatureUrl || "";
  const effectiveSignatureLabel =
    billSignatureLabel !== undefined
      ? billSignatureLabel
      : settingsDraft.signatureLabel || "Authorized Signatory";

  const addMedicineToCart = (med: PharmacyMedicine, forceOutside = false) => {
    const dosesPerDay =
      (med.morn ? 1 : 0) + (med.noon ? 1 : 0) + (med.night ? 1 : 0) || 1;
    const isLiquidOrUnit =
      med.form.toLowerCase().includes("ml") ||
      med.form.toLowerCase().includes("puff") ||
      med.form.toLowerCase().includes("tube") ||
      med.form.toLowerCase().includes("bottle");
    const defaultQty = isLiquidOrUnit ? 1 : dosesPerDay * (med.durationDays || 3);
    const buyOutside = forceOutside || med.stockQty <= 0;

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
        buyOutside,
        gstRate: med.gstRate,
        batchNumber: med.batchNumber,
        hsnCode: med.hsnCode,
      },
    ]);

    const expInfo = getExpiryStatus(med.expiryDate);
    if (!buyOutside && expInfo.status === "expired") {
      showToast(
        "error",
        `Warning: ${med.name} batch expired (${med.expiryDate}). Verify stock or move to Buy Outside.`
      );
    } else if (!forceOutside && med.stockQty <= 0) {
      showToast(
        "success",
        `${med.name} is out of stock (0) — added to Buy Outside section below`
      );
    } else if (forceOutside) {
      showToast("success", `${med.name} added to Buy Outside Medical Store section`);
    }
  };

  const handleSplitShortageToOutside = (itemId: string, availableQty: number) => {
    setItems((prev) => {
      const idx = prev.findIndex((it) => it.id === itemId);
      if (idx === -1) return prev;
      const target = prev[idx];
      const requested = Math.max(1, Number(target.qty) || 1);
      const clinicQty = Math.max(0, availableQty);
      if (clinicQty <= 0) {
        return prev.map((it) =>
          it.id === itemId ? { ...it, buyOutside: true, customLineTotal: undefined } : it
        );
      }
      const outsideQty = Math.max(1, requested - clinicQty);
      const clinicUpdated: PharmacyInvoiceItem = {
        ...target,
        qty: clinicQty,
        buyOutside: false,
        customLineTotal: undefined,
      };
      const outsideSplit: PharmacyInvoiceItem = {
        ...target,
        id: `outside-split-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        qty: outsideQty,
        unitPrice: 0,
        customLineTotal: undefined,
        buyOutside: true,
      };
      return [...prev.slice(0, idx), clinicUpdated, outsideSplit, ...prev.slice(idx + 1)];
    });
    showToast("success", "Split shortage quantity into Buy Outside section");
  };

  const handleAdjustStock = async (payload: StockAdjustPayload) => {
    try {
      setSaving(true);
      const res = await fetch("/api/pharmacy/pos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ADJUST_STOCK", ...payload }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setStore(json.data);
        setAdjustingMedicine(null);
        showToast("success", json.message || "Stock updated");
      } else {
        showToast("error", json.error || "Failed to update stock");
      }
    } catch (err: any) {
      showToast("error", err.message || "Failed to adjust stock");
    } finally {
      setSaving(false);
    }
  };

  const addCustomBlankItem = (buyOutside = false, initialName = "") => {
    setItems((prev) => [
      ...prev,
      {
        id: `${buyOutside ? "outside" : "custom"}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name:
          initialName.trim() ||
          (buyOutside ? "Outside Medicine / Chemist Rx" : "Custom Medicine / Dental Item"),
        form: "1 Tab",
        instruction: "",
        morn: true,
        noon: false,
        night: true,
        food: "After food",
        durationDays: 5,
        qty: 10,
        unitPrice: buyOutside ? 0 : 10,
        buyOutside,
        gstRate: 0,
      },
    ]);
  };

  const updateCartItem = (id: string, patch: Partial<PharmacyInvoiceItem>) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const shouldClearCustomTotal =
          ("qty" in patch || "unitPrice" in patch) && !("customLineTotal" in patch);
        return {
          ...it,
          ...patch,
          ...(shouldClearCustomTotal ? { customLineTotal: undefined } : {}),
        };
      })
    );
  };

  const handleEditCartLineAmount = (id: string, nextAmount: number) => {
    const safeAmount = Math.max(0, Math.round(nextAmount * 100) / 100);
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const qty = Number(it.qty) || 0;
        const derivedUnit =
          qty > 0 ? Math.round((safeAmount / qty) * 100) / 100 : safeAmount;
        return {
          ...it,
          unitPrice: derivedUnit,
          customLineTotal: safeAmount,
        };
      })
    );
  };

  const handleInlineInvoicePatch = (patch: InvoiceInlinePatch) => {
    if (patch.invoiceNumber !== undefined) setActiveInvoiceNumber(patch.invoiceNumber);
    if (patch.patientName !== undefined) setPatientName(patch.patientName);
    if (patch.ageSex !== undefined) setAgeSex(patch.ageSex);
    if (patch.phone !== undefined) setPhone(patch.phone);
    if (patch.seenOn !== undefined) setSeenOn(patch.seenOn);
    if (patch.vitals !== undefined) setVitals(patch.vitals);
    if (patch.diagnosis !== undefined) setDiagnosis(patch.diagnosis);
    if (patch.toothNote !== undefined) setToothNote(patch.toothNote);
    if (patch.durationSummary !== undefined) setDurationSummary(patch.durationSummary);
    if (patch.paymentMethod !== undefined) setPaymentMethod(patch.paymentMethod);
    if (patch.paymentStatusLabel !== undefined) {
      setPaymentStatusLabel(patch.paymentStatusLabel);
      if (patch.paymentStatusLabel === "PAID") {
        setCustomAmountPaid(null);
      } else if (patch.paymentStatusLabel === "PENDING" && patch.customAmountPaid === undefined) {
        setCustomAmountPaid(0);
      }
    }
    if (patch.careInstructions !== undefined) setCareInstructions(patch.careInstructions);
    if (patch.discountPercent !== undefined) {
      setDiscountPercent(Math.max(0, Math.min(100, patch.discountPercent)));
      setFlatDiscountAmount(null);
      setCustomGrandTotal(null);
    }
    if (patch.flatDiscountAmount !== undefined) {
      setFlatDiscountAmount(patch.flatDiscountAmount);
      setCustomGrandTotal(null);
    }
    if (patch.customGrandTotal !== undefined) {
      setCustomGrandTotal(patch.customGrandTotal);
    }
    if (patch.customAmountPaid !== undefined) {
      setCustomAmountPaid(patch.customAmountPaid);
    }
  };

  const handleApplySignature = async (result: SignaturePadResult) => {
    setBillSignatureUrl(result.signatureUrl);
    setBillSignatureLabel(result.signatureLabel);

    if (!result.saveAsDefault) {
      setIsSignatureModalOpen(false);
      showToast("success", "E-Signature applied to this invoice");
      return;
    }

    const nextSettings: PharmacySettings = {
      ...settingsDraft,
      signatureUrl: result.signatureUrl,
      signatureLabel: result.signatureLabel,
      showDoctorSignature: true,
    };
    setSettingsDraft(nextSettings);
    setStore((prev) => ({ ...prev, settings: nextSettings }));

    try {
      setSaving(true);
      const res = await fetch("/api/pharmacy/pos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SAVE_SETTINGS", settings: nextSettings }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setStore(json.data);
        setSettingsDraft(json.data.settings);
        showToast(
          "success",
          result.signatureUrl
            ? "Default doctor E-Signature saved!"
            : "Saved E-Signature removed"
        );
      } else {
        showToast("error", json.error || "Failed to save default signature");
      }
    } catch (err: any) {
      showToast("error", err.message || "Error saving default signature");
    } finally {
      setSaving(false);
      setIsSignatureModalOpen(false);
    }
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

    const clone = cloneCleanPrintableSheet(sheetEl);
    clone.style.width = `${targetPxWidth}px`;
    clone.style.maxWidth = `${targetPxWidth}px`;
    clone.style.minHeight = targetPxMinHeight ? `${targetPxMinHeight}px` : "auto";
    clone.style.margin = "0";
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

  const handlePrintFullPaid = () => {
    flushSync(() => {
      setCustomAmountPaid(null);
      setPaymentStatusLabel("PAID");
    });
    printPharmacySheet(paperSize);
  };

  const handleGenerateAndPrintInvoice = async (shouldPrint = true) => {
    if (items.length === 0) {
      showToast("error", "Add at least one medicine before generating an invoice.");
      return;
    }
    const effectiveAmountPaid = shouldPrint ? totals.grandTotal : totals.amountPaid;
    const effectiveStatusLabel = shouldPrint ? "PAID" : paymentStatusLabel;
    if (shouldPrint) {
      flushSync(() => {
        setCustomAmountPaid(null);
        setPaymentStatusLabel("PAID");
      });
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
            discountPercent: totals.discountPercent,
            discountAmount: totals.discountAmount,
            flatDiscountAmount: flatDiscountAmount ?? undefined,
            customGrandTotal: customGrandTotal ?? undefined,
            gstAmount: totals.gstAmount,
            roundOff: totals.roundOff,
            grandTotal: totals.grandTotal,
            amountPaid: effectiveAmountPaid,
            paymentMethod,
            paymentStatusLabel: effectiveStatusLabel,
            printMode,
            careInstructions,
            signatureUrl: effectiveSignatureUrl,
            signatureLabel: effectiveSignatureLabel,
          },
        }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        if (shouldPrint) {
          printPharmacySheet(paperSize);
        }
        setStore(json.data);
        setSettingsDraft(json.data.settings);
        showToast("success", json.message || "Invoice saved!");
        setActiveInvoiceNumber(
          `${json.data.settings.invoicePrefix || "CAS-PH-"}${json.data.settings.nextInvoiceNumber}`
        );
        setFlatDiscountAmount(null);
        setCustomGrandTotal(null);
        setCustomAmountPaid(null);
        setPaymentStatusLabel("PAID");
        setBillSignatureUrl(undefined);
        setBillSignatureLabel(undefined);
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
    setFlatDiscountAmount(inv.flatDiscountAmount ?? null);
    setCustomGrandTotal(inv.customGrandTotal ?? null);
    setCustomAmountPaid(inv.amountPaid !== inv.grandTotal ? inv.amountPaid : null);
    setPaymentStatusLabel(
      inv.paymentStatusLabel ||
        (inv.amountPaid <= 0
          ? "PENDING"
          : inv.amountPaid < inv.grandTotal
          ? "PARTIAL"
          : "PAID")
    );
    setPaymentMethod(inv.paymentMethod || "Cash");
    setPrintMode(inv.printMode || "combined");
    setCareInstructions(inv.careInstructions || "");
    setBillSignatureUrl(inv.signatureUrl);
    setBillSignatureLabel(inv.signatureLabel);
    setActiveTab("pos");
    setMobilePosPane("preview");
    showToast("success", `Loaded ${inv.invoiceNumber} into POS preview`);
  };

  const handleDeleteInvoice = async (inv: PharmacyInvoice, restoreStock = false) => {
    try {
      setSaving(true);
      const res = await fetch("/api/pharmacy/pos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "DELETE_INVOICE", id: inv.id, restoreStock }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setStore(json.data);
        setDeletingInvoice(null);
        showToast("success", json.message || "Invoice deleted");
      }
    } catch {
      showToast("error", "Failed to delete invoice");
    } finally {
      setSaving(false);
    }
  };

  const handleReturnInvoiceItems = async (payload: ReturnInvoicePayload) => {
    try {
      setSaving(true);
      const res = await fetch("/api/pharmacy/pos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RETURN_INVOICE_ITEMS", ...payload }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setStore(json.data);
        setReturningInvoice(null);
        showToast("success", json.message || "Returned medicines restored to stock");
      } else {
        showToast("error", json.error || "Failed to process return");
      }
    } catch (err: any) {
      showToast("error", err.message || "Error processing return");
    } finally {
      setSaving(false);
    }
  };

  const currencyLabel = settingsDraft.dotMatrixMode ? "Rs. " : "₹";
  const lowStockCount = inventorySummary.lowStockCount;
  const expiryAlertCount = inventorySummary.expiredCount + inventorySummary.expiringSoonCount;
  const totalSalesRevenue = store.invoices.reduce(
    (acc, inv) => acc + (Number(inv.grandTotal) || 0),
    0
  );

  useEffect(() => {
    if (!deletingInvoice && !isKitModalOpen && !isMedModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (deletingInvoice) setDeletingInvoice(null);
      else if (isKitModalOpen) setIsKitModalOpen(false);
      else if (isMedModalOpen) setIsMedModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deletingInvoice, isKitModalOpen, isMedModalOpen]);

  return (
    <div className="space-y-4">
      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 xl:bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-50 flex items-center gap-2.5 rounded-[4px] border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs font-medium text-zinc-100 shadow-lg"
        >
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${
              toast.type === "success" ? "bg-emerald-400" : "bg-rose-400"
            }`}
          />
          <span>{toast.text}</span>
        </div>
      )}

      {/* Workspace Navigation & Status Rail */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-0">
        <div
          role="tablist"
          aria-label="Pharmacy sections"
          className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mb-px"
        >
          {(
            [
              { id: "pos" as const, label: "Billing & POS", icon: ShoppingCart },
              {
                id: "catalog" as const,
                label: "Inventory",
                icon: Package,
                badge: lowStockCount > 0 ? lowStockCount : undefined,
                alert: lowStockCount > 0,
              },
              {
                id: "history" as const,
                label: "Invoices",
                icon: History,
                badge: store.invoices.length,
              },
              { id: "settings" as const, label: "Settings", icon: Settings },
            ]
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`relative shrink-0 inline-flex items-center gap-2 px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "text-zinc-950 dark:text-zinc-100"
                    : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${
                      tab.alert
                        ? "bg-amber-100/80 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
                        : "bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
                    }`}
                  >
                    {tab.alert && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                    {tab.badge}
                  </span>
                )}
                {active && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-1 bottom-0 h-[2px] bg-zinc-950 dark:bg-zinc-100"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 pb-2.5 sm:pb-1.5 shrink-0">
          {(lowStockCount > 0 || expiryAlertCount > 0) && activeTab === "pos" && (
            <button
              type="button"
              onClick={() => {
                setCatalogFilter(lowStockCount > 0 ? "low" : "expiring");
                setActiveTab("catalog");
              }}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 transition-colors"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  inventorySummary.expiredCount > 0 ? "bg-rose-500" : "bg-amber-500"
                }`}
              />
              <span>
                {lowStockCount > 0
                  ? `${lowStockCount} low stock`
                  : `${expiryAlertCount} expiring`}
              </span>
            </button>
          )}
          <span className="rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-700 dark:text-zinc-300 tabular-nums">
            {activeInvoiceNumber}
          </span>
        </div>
      </div>

      {loading ? (
        <div className="rounded-[6px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121215] p-12 text-center text-xs text-zinc-500">
          Loading Pharmacy workspace...
        </div>
      ) : (
        <>
          {/* ============================================================== */}
          {/* TAB 1: POS & LIVE EDITABLE INVOICE GENERATOR                   */}
          {/* ============================================================== */}
          {activeTab === "pos" && (
            <div className="space-y-4 pb-24 xl:pb-0">
              {/* Mobile Pane Switcher (< xl) */}
              <div className="grid grid-cols-2 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-zinc-100/90 dark:bg-zinc-900 p-1 xl:hidden sticky top-2 z-20">
                <button
                  type="button"
                  onClick={() => setMobilePosPane("builder")}
                  className={`rounded-[3px] py-2 text-xs font-medium transition-colors ${
                    mobilePosPane === "builder"
                      ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-100 shadow-sm"
                      : "text-zinc-600 dark:text-zinc-400"
                  }`}
                >
                  Composer ({items.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePosPane("preview")}
                  className={`rounded-[3px] py-2 text-xs font-medium transition-colors ${
                    mobilePosPane === "preview"
                      ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-100 shadow-sm"
                      : "text-zinc-600 dark:text-zinc-400"
                  }`}
                >
                  Invoice preview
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
                <div className="rounded-[6px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121215] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Patient details
                    </h2>
                    <span className="font-mono text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      {activeInvoiceNumber}
                    </span>
                  </div>

                  {/* Quick Patient Search */}
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                    <input
                      type="text"
                      value={patientSearch}
                      onFocus={() => setShowPatientDropdown(true)}
                      onBlur={() => setTimeout(() => setShowPatientDropdown(false), 180)}
                      onChange={(e) => {
                        setPatientSearch(e.target.value);
                        setShowPatientDropdown(true);
                      }}
                      placeholder="Search patient by name or phone..."
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950 pl-8 pr-3 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-zinc-900 dark:focus:border-zinc-400 focus:bg-white focus:outline-none"
                    />
                    {showPatientDropdown && filteredPatients.length > 0 && (
                      <div className="absolute z-20 mt-1 w-full rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121215] shadow-lg max-h-48 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800">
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
                            className="w-full flex items-center justify-between px-3 py-2 text-left text-xs hover:bg-zinc-50 dark:hover:bg-zinc-900"
                          >
                            <span className="font-medium text-zinc-900 dark:text-zinc-100">
                              {p.name}
                            </span>
                            <span className="font-mono text-[11px] text-zinc-500">{p.phone}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Editable Patient Fields */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                        Patient name
                      </label>
                      <input
                        type="text"
                        value={patientName}
                        onChange={(e) => setPatientName(e.target.value)}
                        className="w-full h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 text-xs font-medium text-zinc-900 dark:text-zinc-100 focus:border-zinc-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                        Phone
                      </label>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 ..."
                        className="w-full h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:border-zinc-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                        Duration
                      </label>
                      <input
                        type="text"
                        value={durationSummary}
                        onChange={(e) => setDurationSummary(e.target.value)}
                        placeholder="Next 7 days"
                        className="w-full h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 text-xs text-zinc-900 dark:text-zinc-100 focus:border-zinc-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                        Age &amp; sex
                      </label>
                      <input
                        type="text"
                        value={ageSex}
                        onChange={(e) => setAgeSex(e.target.value)}
                        className="w-full h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 text-xs text-zinc-900 dark:text-zinc-100 focus:border-zinc-900 focus:outline-none"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                        Date &amp; time
                      </label>
                      <input
                        type="text"
                        value={seenOn}
                        onChange={(e) => setSeenOn(e.target.value)}
                        className="w-full h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 text-xs text-zinc-900 dark:text-zinc-100 focus:border-zinc-900 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Quick Kits & Medicine Picker */}
                <div className="rounded-[6px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121215] divide-y divide-zinc-200 dark:divide-zinc-800">
                  {store.rxKits.length > 0 && (
                    <div className="p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          Quick kits
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab("settings")}
                          className="text-[11px] font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
                        >
                          Manage
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {store.rxKits.map((kit) => (
                          <button
                            key={kit.id}
                            type="button"
                            onClick={() => applyDentalKit(kit)}
                            className="rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 hover:bg-white dark:hover:bg-zinc-800 transition-colors"
                          >
                            + {kit.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Medicines
                      </h2>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMedicine(null);
                            setMedForm(EMPTY_MEDICINE_FORM);
                            setAddNewMedToBill(true);
                            setIsMedModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-[4px] bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950 px-2.5 py-1 text-[11px] font-medium text-white"
                        >
                          <Plus className="h-3 w-3" />
                          <span>New med</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => addCustomBlankItem(false)}
                          className="inline-flex items-center gap-1 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-400 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Custom</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => addCustomBlankItem(true)}
                          title="Prescribe medicine for patient to buy from outside chemist"
                          className="inline-flex items-center gap-1.5 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-400 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
                          <span>Outside Rx</span>
                        </button>
                      </div>
                    </div>

                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                      <input
                        type="text"
                        value={posMedSearch}
                        onChange={(e) => setPosMedSearch(e.target.value)}
                        placeholder="Search by medicine name, salt, or category..."
                        className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950 pl-8 pr-3 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-zinc-900 dark:focus:border-zinc-400 focus:bg-white focus:outline-none"
                      />
                    </div>

                    {posMedSearch.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          addCustomBlankItem(true, posMedSearch.trim());
                          setPosMedSearch("");
                        }}
                        className="w-full flex items-center justify-between gap-2 rounded-[4px] border border-dashed border-amber-400 bg-amber-50/60 hover:bg-amber-50 px-3 py-2 text-left text-xs font-medium text-zinc-800 transition-colors"
                      >
                        <span className="truncate">
                          + Add &ldquo;{posMedSearch.trim()}&rdquo; to outside chemist list
                        </span>
                        <span className="shrink-0 rounded-[3px] bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-900">
                          Outside
                        </span>
                      </button>
                    )}

                    <div className="max-h-52 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800 rounded-[4px] border border-zinc-200 dark:border-zinc-800">
                      {filteredPosMedicines.map((med) => {
                        const outOfStock = med.stockQty <= 0;
                        const lowStock = med.stockQty <= med.lowStockThreshold;
                        const exp = getExpiryStatus(med.expiryDate);
                        return (
                          <div
                            key={med.id}
                            className="flex items-stretch justify-between bg-white dark:bg-zinc-950/30 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors"
                          >
                            <button
                              type="button"
                              onClick={() => addMedicineToCart(med, false)}
                              className="flex-1 min-w-0 flex items-center justify-between gap-2 px-3 py-2 text-left"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                                  {med.name}
                                </div>
                                <div className="text-[11px] text-zinc-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                                  <span>{med.form}</span>
                                  <span>&middot;</span>
                                  <span
                                    className={
                                      lowStock
                                        ? "text-rose-600 font-medium"
                                        : "text-zinc-500"
                                    }
                                  >
                                    {outOfStock ? "Out of stock" : `${med.stockQty} left`}
                                  </span>
                                  {(exp.status === "expired" ||
                                    exp.status === "expiring_30" ||
                                    exp.status === "expiring_90") && (
                                    <span
                                      className={`rounded-[3px] px-1.5 py-0.5 text-[11px] font-medium ${
                                        exp.status === "expired"
                                          ? "bg-rose-100 text-rose-800"
                                          : "bg-amber-100 text-amber-900"
                                      }`}
                                    >
                                      {exp.label}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="shrink-0 text-right font-mono text-xs font-medium text-zinc-900 dark:text-zinc-100 tabular-nums">
                                {currencyLabel}
                                {med.unitPrice.toFixed(2)}
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => addMedicineToCart(med, true)}
                              title="Add to outside chemist list (not billed)"
                              className="shrink-0 border-l border-zinc-200 dark:border-zinc-800 px-2.5 text-[11px] font-medium text-zinc-500 hover:bg-amber-50/70 hover:text-amber-900 dark:hover:bg-zinc-800 flex items-center transition-colors"
                            >
                              Outside
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Editable Cart Items */}
                <div className="rounded-[6px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121215] p-4 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Prescription &amp; bill items ({items.length})
                    </h2>
                    {items.some((i) => i.buyOutside) && (
                      <span className="rounded-[3px] border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-2 py-0.5 text-[10.5px] font-medium text-zinc-600 dark:text-zinc-300">
                        {items.filter((i) => !i.buyOutside).length} clinic &middot;{" "}
                        {items.filter((i) => i.buyOutside).length} outside
                      </span>
                    )}
                  </div>

                  {items.length === 0 ? (
                    <div className="rounded-[4px] border border-dashed border-zinc-200 dark:border-zinc-800 py-6 text-center text-xs text-zinc-400">
                      Select a medicine or quick kit above to start building the bill.
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-0.5">
                      {items.map((item) => {
                        const lineAmount = getPharmacyItemLineTotal(item);
                        const isOutside = Boolean(item.buyOutside);
                        const linkedMed = item.medicineId
                          ? store.medicines.find((m) => m.id === item.medicineId)
                          : undefined;
                        const requestedQty = Number(item.qty) || 0;
                        const availableQty = linkedMed ? Math.max(0, linkedMed.stockQty) : null;
                        const hasShortage =
                          !isOutside &&
                          linkedMed !== undefined &&
                          availableQty !== null &&
                          requestedQty > availableQty;
                        const itemExp = linkedMed ? getExpiryStatus(linkedMed.expiryDate) : null;
                        return (
                          <div
                            key={item.id}
                            className={`rounded-[4px] border p-3 space-y-2.5 ${
                              isOutside
                                ? "border-amber-300/70 bg-amber-50/25 dark:border-amber-800/60 dark:bg-amber-950/15"
                                : hasShortage || itemExp?.status === "expired"
                                ? "border-rose-300 bg-rose-50/30 dark:border-rose-900/70 dark:bg-rose-950/15"
                                : "border-zinc-200 dark:border-zinc-800 bg-zinc-50/45 dark:bg-zinc-950/40"
                            }`}
                          >
                            {(hasShortage || (!isOutside && itemExp?.status === "expired")) && (
                              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 px-2.5 py-1.5 text-[11px]">
                                <span className="font-medium text-rose-800 dark:text-rose-200">
                                  {itemExp?.status === "expired"
                                    ? `Expired batch (${linkedMed?.expiryDate})`
                                    : availableQty === 0
                                    ? "Out of clinic stock"
                                    : `Only ${availableQty} on hand (short ${
                                        requestedQty - (availableQty || 0)
                                      })`}
                                </span>
                                {hasShortage && availableQty !== null && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSplitShortageToOutside(item.id, availableQty)
                                    }
                                    className="rounded-[3px] bg-zinc-900 hover:bg-zinc-800 px-2 py-0.5 text-[10.5px] font-medium text-white"
                                  >
                                    {availableQty > 0
                                      ? `Split ${availableQty} + ${requestedQty - availableQty} outside`
                                      : "Move to outside"}
                                  </button>
                                )}
                              </div>
                            )}
                            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                              <input
                                type="text"
                                value={item.name}
                                placeholder="Medicine / item name"
                                onChange={(e) => updateCartItem(item.id, { name: e.target.value })}
                                className="w-full sm:flex-1 min-w-0 h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 text-xs font-medium text-zinc-900 dark:text-zinc-100 focus:border-zinc-900 focus:outline-none"
                              />
                              <div className="flex items-center justify-between w-full sm:w-auto gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCartItem(item.id, {
                                      buyOutside: !isOutside,
                                      customLineTotal: undefined,
                                    })
                                  }
                                  title={
                                    isOutside
                                      ? "Click to include in clinic bill"
                                      : "Move to outside chemist prescription"
                                  }
                                  className={`inline-flex items-center gap-1 rounded-[4px] border px-2 py-1 text-[10.5px] font-medium transition-colors ${
                                    isOutside
                                      ? "border-amber-300 bg-amber-100/70 text-amber-950"
                                      : "border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:border-zinc-400"
                                  }`}
                                >
                                  {isOutside && (
                                    <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                                  )}
                                  {isOutside ? "Outside" : "Clinic"}
                                </button>

                                {isOutside ? (
                                  <span className="font-mono text-[11px] font-medium text-amber-800 px-1.5">
                                    Unbilled
                                  </span>
                                ) : (
                                  <div className="flex items-center h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#18181b] px-2 focus-within:border-zinc-900">
                                    <span className="text-[11px] font-medium text-zinc-500 mr-0.5">
                                      {currencyLabel}
                                    </span>
                                    <AmountInput
                                      value={lineAmount}
                                      ariaLabel={`Amount for ${item.name || "item"}`}
                                      onCommit={(val) => handleEditCartLineAmount(item.id, val)}
                                      className="w-16 bg-transparent text-right font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none"
                                    />
                                  </div>
                                )}

                                <button
                                  type="button"
                                  onClick={() => removeCartItem(item.id)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30 shrink-0"
                                  title="Remove item"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                              <div>
                                <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-0.5">
                                  Form
                                </label>
                                <input
                                  type="text"
                                  value={item.form}
                                  onChange={(e) => updateCartItem(item.id, { form: e.target.value })}
                                  className="w-full h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2 text-xs text-zinc-800 dark:text-zinc-200"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-0.5">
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
                                  className="w-full h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2 text-xs tabular-nums"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-0.5">
                                  Qty
                                </label>
                                <div className="flex items-center h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden divide-x divide-zinc-200 dark:divide-zinc-800">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateCartItem(item.id, {
                                        qty: Math.max(1, (Number(item.qty) || 1) - 1),
                                      })
                                    }
                                    className="px-2 h-full text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:hover:bg-zinc-800"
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
                                    className="w-full text-center text-xs font-medium bg-transparent focus:outline-none tabular-nums"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateCartItem(item.id, {
                                        qty: (Number(item.qty) || 1) + 1,
                                      })
                                    }
                                    className="px-2 h-full text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                              {!isOutside ? (
                                <>
                                  <div>
                                    <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-0.5">
                                      Rate
                                    </label>
                                    <AmountInput
                                      value={Number(item.unitPrice) || 0}
                                      ariaLabel={`Unit price for ${item.name || "item"}`}
                                      onCommit={(val) =>
                                        updateCartItem(item.id, { unitPrice: val })
                                      }
                                      className="w-full h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2 text-xs font-mono font-medium tabular-nums"
                                    />
                                  </div>
                                  <div className="col-span-2 sm:col-span-1">
                                    <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-0.5">
                                      Line ({currencyLabel.trim()})
                                    </label>
                                    <AmountInput
                                      value={lineAmount}
                                      ariaLabel={`Line total amount for ${item.name || "item"}`}
                                      onCommit={(val) => handleEditCartLineAmount(item.id, val)}
                                      className="w-full h-8 rounded-[4px] border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 text-xs font-mono font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums"
                                    />
                                  </div>
                                </>
                              ) : (
                                <div className="col-span-2 flex items-end">
                                  <div className="w-full h-8 flex items-center rounded-[4px] border border-amber-200/80 bg-amber-50/70 px-2.5 text-[11px] font-medium text-amber-900 truncate">
                                    Shown under outside store table
                                  </div>
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="inline-flex items-center rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 divide-x divide-zinc-200 dark:divide-zinc-800 overflow-hidden">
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
                                      className={`px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                        active
                                          ? "bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                                          : "text-zinc-500 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900"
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
                                className="h-7 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2 text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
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
                              placeholder="Optional dosage note..."
                              className="w-full h-7 rounded-[4px] border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 text-[11px] text-zinc-600 dark:text-zinc-300 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Discount, Payment & Settlement Ledger */}
                  <div className="border-t border-zinc-200 dark:border-zinc-800 pt-3.5 space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                          Discount (%)
                        </label>
                        <AmountInput
                          value={totals.discountPercent}
                          ariaLabel="Discount percentage"
                          onCommit={(val) => {
                            setDiscountPercent(Math.min(100, val));
                            setFlatDiscountAmount(null);
                            setCustomGrandTotal(null);
                          }}
                          className="w-full h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 text-xs font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                          Discount ({currencyLabel.trim()})
                        </label>
                        <AmountInput
                          value={totals.discountAmount}
                          ariaLabel="Flat discount amount"
                          onCommit={(val) => {
                            setFlatDiscountAmount(val);
                            setCustomGrandTotal(null);
                          }}
                          className="w-full h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 text-xs font-mono tabular-nums"
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1">
                        <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                          Status
                        </label>
                        <select
                          value={paymentStatusLabel}
                          onChange={(e) => {
                            const nextStatus = e.target.value;
                            setPaymentStatusLabel(nextStatus);
                            if (nextStatus === "PAID") {
                              setCustomAmountPaid(null);
                            } else if (nextStatus === "PENDING") {
                              setCustomAmountPaid(0);
                            }
                          }}
                          className="w-full h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                        >
                          <option value="PAID">Paid</option>
                          <option value="PARTIAL">Partial</option>
                          <option value="PENDING">Pending</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                        Payment method
                      </label>
                      <div className="grid grid-cols-4 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 divide-x divide-zinc-200 dark:divide-zinc-800 overflow-hidden">
                        {(["Cash", "UPI", "Card", "Split"] as PaymentMethod[]).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setPaymentMethod(mode)}
                            className={`py-1.5 text-xs font-medium transition-colors ${
                              paymentMethod === mode
                                ? "bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                                : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900"
                            }`}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Crisp Neutral Ledger Totals */}
                    <div className="rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900/50 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                            <span>Net payable</span>
                            {customGrandTotal !== null && (
                              <button
                                type="button"
                                onClick={() => setCustomGrandTotal(null)}
                                className="text-[11px] font-medium text-zinc-500 underline hover:text-zinc-900"
                              >
                                Reset
                              </button>
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            Editable final bill total
                          </div>
                        </div>
                        <div className="flex items-center h-9 rounded-[4px] border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#18181b] px-2.5 focus-within:border-zinc-900">
                          <span className="font-mono text-xs font-medium text-zinc-500 mr-1">
                            {currencyLabel}
                          </span>
                          <AmountInput
                            value={totals.grandTotal}
                            ariaLabel="Net Payable final amount"
                            onCommit={(val) => setCustomGrandTotal(val)}
                            className="w-24 bg-transparent text-right font-mono text-base font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-zinc-200 dark:border-zinc-800 pt-2.5">
                        <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                          Amount paid
                          {totals.balanceDue > 0.009 && (
                            <span className="ml-2 text-amber-700 dark:text-amber-400 font-mono text-[11px]">
                              (Due {currencyLabel}
                              {totals.balanceDue.toFixed(2)})
                            </span>
                          )}
                        </span>
                        <div className="flex items-center h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 focus-within:border-zinc-900">
                          <span className="font-mono text-xs text-zinc-400 mr-1">
                            {currencyLabel}
                          </span>
                          <AmountInput
                            value={totals.amountPaid}
                            ariaLabel="Amount Paid"
                            onCommit={(val) => {
                              setCustomAmountPaid(val);
                              setPaymentStatusLabel(
                                val <= 0
                                  ? "PENDING"
                                  : val < totals.grandTotal
                                  ? "PARTIAL"
                                  : "PAID"
                              );
                            }}
                            className="w-20 bg-transparent text-right font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Doctor E-Signature Row */}
                    <div className="flex items-center justify-between gap-2 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950/30 px-3 py-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PenTool className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                            Doctor signature
                          </div>
                          <div className="text-[11px] text-zinc-500 truncate">
                            {effectiveSignatureUrl
                              ? effectiveSignatureLabel
                              : "Handwritten, typed, or stamp"}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsSignatureModalOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:border-zinc-400 shrink-0"
                      >
                        <span>{effectiveSignatureUrl ? "Edit" : "Add sign"}</span>
                      </button>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-medium text-zinc-500">
                          Post-op instructions
                        </label>
                        {careInstructions && (
                          <button
                            type="button"
                            onClick={() => setCareInstructions("")}
                            className="text-[11px] text-zinc-500 hover:text-rose-600"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <textarea
                        rows={2}
                        value={careInstructions}
                        onChange={(e) => setCareInstructions(e.target.value)}
                        placeholder="Optional care notes (auto-populated by kits)..."
                        className="w-full rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 py-2 text-xs text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <button
                        type="button"
                        disabled={saving || items.length === 0}
                        onClick={() => handleGenerateAndPrintInvoice(false)}
                        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-400 px-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 disabled:opacity-45"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        disabled={exportingPdf || items.length === 0}
                        onClick={handleSendWhatsAppPdf}
                        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[4px] border border-emerald-600/30 bg-emerald-50/70 hover:bg-emerald-100/70 dark:border-emerald-800 dark:bg-emerald-950/30 px-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 disabled:opacity-45"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                        <span>{exportingPdf ? "Exporting..." : "WhatsApp"}</span>
                      </button>
                      <button
                        type="button"
                        disabled={saving || items.length === 0}
                        onClick={() => handleGenerateAndPrintInvoice(true)}
                        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[4px] bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950 px-2.5 text-xs font-medium text-white disabled:opacity-45"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>{saving ? "Saving..." : "Print & Save"}</span>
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
                <div className="rounded-[6px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121215] p-2.5 sm:px-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                  {/* Design Template, Paper Size & Print Mode */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex lg:flex-wrap items-center gap-2 w-full lg:w-auto">
                    <select
                      value={invoiceTemplate}
                      onChange={(e) =>
                        setInvoiceTemplate(e.target.value as PharmacyInvoiceTemplate)
                      }
                      aria-label="Invoice Design Template"
                      className="h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900 px-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-200"
                    >
                      <option value="modern-clinic">Modern Clinic</option>
                      <option value="classic-minimal">Classic Minimal</option>
                      <option value="structured-receipt">Structured Receipt</option>
                    </select>

                    <select
                      value={paperSize}
                      onChange={(e) => setPaperSize(e.target.value as PharmacyPaperSize)}
                      aria-label="Paper Size"
                      className="h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900 px-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-200"
                    >
                      <option value="a4">A4 Document</option>
                      <option value="a5">A5 Dental Pad</option>
                      <option value="thermal_80">80mm Thermal</option>
                    </select>

                    <select
                      value={printMode}
                      onChange={(e) => setPrintMode(e.target.value as PharmacyPrintMode)}
                      aria-label="Print Content Mode"
                      className="h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900 px-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-200"
                    >
                      <option value="combined">Rx + Bill</option>
                      <option value="invoice">Invoice Only</option>
                      <option value="rx">Rx Only</option>
                    </select>
                  </div>

                  {/* Studio Toolbar Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 w-full lg:w-auto lg:justify-end">
                    <button
                      type="button"
                      onClick={() => setIsSignatureModalOpen(true)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-400 px-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-200"
                    >
                      <PenTool className="h-3.5 w-3.5 text-zinc-500" />
                      <span>E-Sign</span>
                      {effectiveSignatureUrl && (
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsCustomizerOpen(true)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-400 px-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-200"
                      title="Add, remove, or restyle invoice sections"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-500" />
                      <span>Customize</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleDotMatrixQuick}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-[4px] border px-2.5 text-xs font-medium transition-colors ${
                        settingsDraft.dotMatrixMode
                          ? "border-zinc-950 bg-zinc-950 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950"
                          : "border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:border-zinc-400"
                      }`}
                      title="Monospace Rs. mode for 9-pin/24-pin dot-matrix printers"
                    >
                      <span>Dot-Matrix</span>
                      <span
                        className={`text-[11px] font-mono ${
                          settingsDraft.dotMatrixMode ? "opacity-90" : "text-zinc-500 dark:text-zinc-400"
                        }`}
                      >
                        {settingsDraft.dotMatrixMode ? "ON" : "OFF"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={saving || items.length === 0}
                      onClick={() => handleGenerateAndPrintInvoice(false)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-400 px-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 disabled:opacity-45"
                      title="Save invoice and deduct stock"
                    >
                      <Save className="h-3.5 w-3.5 text-zinc-500" />
                      <span>Save</span>
                    </button>

                    <button
                      type="button"
                      disabled={exportingPdf || items.length === 0}
                      onClick={handleDownloadPdf}
                      className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-400 px-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 disabled:opacity-45"
                      title="Download PDF"
                    >
                      <Download className="h-3.5 w-3.5 text-zinc-500" />
                      <span>PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={handlePrintFullPaid}
                      className="inline-flex h-8 items-center gap-1.5 rounded-[4px] bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950 px-3 text-xs font-medium text-white"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Print</span>
                    </button>
                  </div>
                </div>

                {/* Live Paper Desk Canvas */}
                <div
                  ref={previewStageRef}
                  className={`rounded-[6px] border border-zinc-200/90 dark:border-zinc-800 bg-[#EAECEF] dark:bg-[#0D0D10] p-3 sm:p-5 ${
                    previewScale < 1 ? "overflow-hidden" : "overflow-x-auto"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3 text-[11px] text-zinc-500 dark:text-zinc-400">
                    <span>Click any text, amount, or signature on the sheet to edit directly.</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewZoomMode((m) => (m === "fit" ? "full" : "fit"))
                      }
                      className="inline-flex items-center gap-1 rounded-[4px] border border-zinc-300/80 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 hover:border-zinc-500 shrink-0"
                    >
                      {previewZoomMode === "fit" ? (
                        <>
                          <Maximize2 className="h-3 w-3" />
                          <span>100%</span>
                        </>
                      ) : (
                        <>
                          <Minimize2 className="h-3 w-3" />
                          <span>Fit</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div
                    className="shadow-[0_1px_3px_rgba(0,0,0,0.08),0_12px_28px_-8px_rgba(0,0,0,0.12)]"
                    style={
                      previewScale < 1
                        ? {
                            width: Math.round(previewNaturalWidth * previewScale),
                            height:
                              sheetMeasuredHeight > 0
                                ? Math.ceil(sheetMeasuredHeight * previewScale)
                                : "auto",
                            margin: "0 auto",
                            overflow: "hidden",
                          }
                        : {
                            width: "fit-content",
                            margin: "0 auto",
                          }
                    }
                  >
                    <div
                      ref={previewMeasureRef}
                      style={
                        previewScale < 1
                          ? {
                              width: previewNaturalWidth,
                              transform: `scale(${previewScale})`,
                              transformOrigin: "top left",
                            }
                          : undefined
                      }
                    >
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
                        discountPercent={totals.discountPercent}
                        discountAmount={totals.discountAmount}
                        roundOff={totals.roundOff}
                        grandTotal={totals.grandTotal}
                        amountPaid={totals.amountPaid}
                        paymentMethod={paymentMethod}
                        paymentStatusLabel={paymentStatusLabel}
                        signatureUrl={effectiveSignatureUrl}
                        signatureLabel={effectiveSignatureLabel}
                        careInstructions={careInstructions}
                        editable={true}
                        onUpdateSettings={(patch) =>
                          setSettingsDraft((prev) => ({ ...prev, ...patch }))
                        }
                        onUpdateInvoiceFields={handleInlineInvoicePatch}
                        onUpdateItem={updateCartItem}
                        onAddItem={() => addCustomBlankItem(false)}
                        onAddOutsideItem={() => addCustomBlankItem(true)}
                        onRemoveItem={removeCartItem}
                        onOpenSignatureModal={() => setIsSignatureModalOpen(true)}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Mobile Sticky Checkout Bar (< xl) */}
            <div className="fixed bottom-0 inset-x-0 z-30 border-t border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-[#121215]/95 backdrop-blur-md px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-2 xl:hidden">
              <div className="min-w-0">
                <div className="text-[10.5px] text-zinc-500">
                  Net payable{" "}
                  {totals.balanceDue > 0.009
                    ? `• Due ${currencyLabel}${totals.balanceDue.toFixed(0)}`
                    : ""}
                </div>
                <div className="font-mono text-sm font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
                  {currencyLabel}
                  {totals.grandTotal.toFixed(2)}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setMobilePosPane((p) => (p === "builder" ? "preview" : "builder"))
                  }
                  className="inline-flex h-9 items-center rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                >
                  {mobilePosPane === "builder" ? "Preview" : "Edit"}
                </button>
                <button
                  type="button"
                  disabled={exportingPdf || items.length === 0}
                  onClick={handleDownloadPdf}
                  className="inline-flex h-9 items-center gap-1 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 disabled:opacity-45"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  disabled={exportingPdf || items.length === 0}
                  onClick={handleSendWhatsAppPdf}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-emerald-600/30 bg-emerald-50 text-emerald-700 disabled:opacity-45"
                  aria-label="Send PDF on WhatsApp"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={items.length === 0 || saving}
                  onClick={() =>
                    mobilePosPane === "preview"
                      ? handlePrintFullPaid()
                      : handleGenerateAndPrintInvoice(true)
                  }
                  className="inline-flex h-9 items-center gap-1 rounded-[4px] bg-zinc-950 dark:bg-zinc-100 px-3 text-xs font-medium text-white dark:text-zinc-950 disabled:opacity-45"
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
            <div className="space-y-4">
              {/* Unified 4-Cell Metric Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200 dark:divide-zinc-800 rounded-[6px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121215] overflow-hidden">
                <div className="p-4">
                  <div className="text-[11px] font-medium text-zinc-500">Catalog SKUs</div>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="text-xl font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
                      {inventorySummary.totalSkus}
                    </span>
                    <span className="text-xs text-zinc-500 tabular-nums">
                      {inventorySummary.totalUnits} units
                    </span>
                  </div>
                </div>
                <div className="p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
                    {inventorySummary.lowStockCount > 0 && (
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                    )}
                    <span>Low / out of stock</span>
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="text-xl font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
                      {inventorySummary.lowStockCount}
                    </span>
                    <span className="text-xs text-zinc-500 tabular-nums">
                      {inventorySummary.outOfStockCount} out
                    </span>
                  </div>
                </div>
                <div className="p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
                    {(inventorySummary.expiredCount > 0 ||
                      inventorySummary.expiringSoonCount > 0) && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          inventorySummary.expiredCount > 0 ? "bg-rose-500" : "bg-amber-500"
                        }`}
                      />
                    )}
                    <span>Expiry alerts (&le;90d)</span>
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="text-xl font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
                      {inventorySummary.expiredCount + inventorySummary.expiringSoonCount}
                    </span>
                    <span className="text-xs text-zinc-500 tabular-nums">
                      {inventorySummary.expiredCount} expired
                    </span>
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] font-medium text-zinc-500">Stock valuation</div>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="font-mono text-xl font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
                      {currencyLabel}
                      {inventorySummary.totalRetailValue.toFixed(0)}
                    </span>
                    {inventorySummary.totalCostValue > 0 && (
                      <span className="font-mono text-xs text-zinc-500 tabular-nums">
                        Cost {currencyLabel}
                        {inventorySummary.totalCostValue.toFixed(0)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-[6px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121215] overflow-hidden">
                <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                      Medicine catalog ({filteredCatalog.length})
                    </h2>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      FEFO batch tracking, strip/box restocks, expiry monitor &amp; audit ledger
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 sm:flex-initial">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                      <input
                        type="text"
                        value={catalogSearch}
                        onChange={(e) => setCatalogSearch(e.target.value)}
                        placeholder="Filter catalog or supplier..."
                        className="w-full sm:w-52 h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950 pl-8 pr-3 text-xs text-zinc-900 dark:text-zinc-100 focus:border-zinc-900 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsReorderModalOpen(true)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-400 px-3 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      <PackageCheck className="h-3.5 w-3.5 text-zinc-500" />
                      <span>Reorder ({inventorySummary.lowStockCount})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsLedgerModalOpen(true)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-400 px-3 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      <History className="h-3.5 w-3.5 text-zinc-500" />
                      <span>Ledger</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMedicine(null);
                        setMedForm(EMPTY_MEDICINE_FORM);
                        setIsMedModalOpen(true);
                      }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-[4px] bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950 px-3 text-xs font-medium text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add medicine</span>
                    </button>
                  </div>
                </div>

                {/* Filter Bar */}
                <div className="px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "all", label: `All (${store.medicines.length})` },
                      { id: "low", label: `Low stock (${inventorySummary.lowStockCount})` },
                      { id: "out", label: `Out of stock (${inventorySummary.outOfStockCount})` },
                      {
                        id: "expiring",
                        label: `Expiring / expired (${
                          inventorySummary.expiredCount + inventorySummary.expiringSoonCount
                        })`,
                      },
                    ] as const
                  ).map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setCatalogFilter(chip.id)}
                      className={`rounded-[4px] border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        catalogFilter === chip.id
                          ? "bg-zinc-950 text-white border-zinc-950 dark:bg-zinc-100 dark:text-zinc-950"
                          : "bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800 hover:border-zinc-400"
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                {/* Mobile Card View (< md) */}
                <div className="md:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
                  {filteredCatalog.map((med) => {
                    const lowStock = med.stockQty <= med.lowStockThreshold;
                    const exp = getMedicineWorstExpiryStatus(med);
                    const activeBatchCount = (med.batches || []).filter((b) => b.qty > 0).length;
                    return (
                      <div key={med.id} className="p-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-100">
                              {med.name}
                            </div>
                            <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                              {med.genericName || med.category}
                              {med.supplierName ? ` • ${med.supplierName}` : ""}
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span
                              className={`inline-flex items-center gap-1 rounded-[3px] px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                                lowStock
                                  ? "bg-rose-50 text-rose-700 border border-rose-200"
                                  : "bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200"
                              }`}
                            >
                              {lowStock && <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />}
                              {med.stockQty} left
                            </span>
                            {exp.status !== "none" && (
                              <span
                                className={`rounded-[3px] px-1.5 py-0.5 text-[11px] font-medium ${
                                  exp.status === "expired"
                                    ? "bg-rose-100 text-rose-800"
                                    : exp.status === "expiring_30" || exp.status === "expiring_90"
                                    ? "bg-amber-100 text-amber-900"
                                    : "text-zinc-500"
                                }`}
                              >
                                {exp.label}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                          <div>
                            <span className="font-medium text-zinc-800 dark:text-zinc-200">
                              {med.form}
                            </span>{" "}
                            &middot;{" "}
                            <span className="font-mono text-[11px]">
                              {med.batchNumber || "No batch"}
                              {activeBatchCount > 1 ? ` (+${activeBatchCount - 1})` : ""}
                            </span>
                          </div>
                          <div className="font-mono font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
                            {currencyLabel}
                            {med.unitPrice.toFixed(2)}
                            {Number(med.costPrice) > 0 && (
                              <span className="ml-1.5 text-[10.5px] font-normal text-zinc-500">
                                (Cost {currencyLabel}
                                {Number(med.costPrice).toFixed(2)})
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setAdjustingMedicine(med)}
                            className="inline-flex h-8 items-center gap-1 rounded-[4px] border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-xs font-medium text-zinc-900 dark:text-zinc-100"
                          >
                            <PackagePlus className="h-3.5 w-3.5" />
                            <span>Adjust</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMedicine(med);
                              setMedForm({ ...EMPTY_MEDICINE_FORM, ...med });
                              setIsMedModalOpen(true);
                            }}
                            className="inline-flex h-8 items-center gap-1 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMedicine(med.id)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-zinc-200 dark:border-zinc-700 text-zinc-400 hover:text-rose-600"
                            aria-label="Delete medicine"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Data Table */}
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Medicine inventory catalog"
                  className="hidden md:block overflow-x-auto"
                >
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-zinc-50/80 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                      <tr>
                        <th className="py-2.5 px-4">Medicine</th>
                        <th className="py-2.5 px-3">Schedule</th>
                        <th className="py-2.5 px-3">Batch &amp; expiry</th>
                        <th className="py-2.5 px-3 text-right">MRP / cost</th>
                        <th className="py-2.5 px-3 text-right">Rate</th>
                        <th className="py-2.5 px-3 text-right">On hand</th>
                        <th className="py-2.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {filteredCatalog.map((med) => {
                        const lowStock = med.stockQty <= med.lowStockThreshold;
                        const exp = getMedicineWorstExpiryStatus(med);
                        const activeBatchCount = (med.batches || []).filter((b) => b.qty > 0).length;
                        return (
                          <tr
                            key={med.id}
                            className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 transition-colors"
                          >
                            <td className="py-3 px-4">
                              <div className="font-medium text-zinc-950 dark:text-zinc-100">
                                {med.name}
                              </div>
                              <div className="text-[11px] text-zinc-500">
                                {med.genericName || med.category}
                                {med.supplierName ? ` • ${med.supplierName}` : ""}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-medium text-zinc-800 dark:text-zinc-200">
                                {med.form}
                              </div>
                              <div className="text-[11px] text-zinc-500">
                                {med.morn ? "1" : "0"}-{med.noon ? "1" : "0"}-{med.night ? "1" : "0"}{" "}
                                &middot; {med.food} &middot; {med.durationDays}d
                              </div>
                            </td>
                            <td className="py-3 px-3 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                              <div className="flex items-center gap-1.5">
                                <span>{med.batchNumber || "—"}</span>
                                {activeBatchCount > 1 && (
                                  <span className="rounded-[3px] bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
                                    {activeBatchCount} batches
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5">
                                {exp.status === "expired" ? (
                                  <span className="inline-flex items-center gap-1 rounded-[3px] bg-rose-50 border border-rose-200 px-1.5 py-0.5 text-[11px] font-medium text-rose-800">
                                    Expired {med.expiryDate}
                                  </span>
                                ) : exp.status === "expiring_30" || exp.status === "expiring_90" ? (
                                  <span className="inline-flex items-center gap-1 rounded-[3px] bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[11px] font-medium text-amber-900">
                                    {exp.label} ({med.expiryDate})
                                  </span>
                                ) : (
                                  <span className="text-zinc-400">{med.expiryDate || "—"}</span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right font-mono text-zinc-500 tabular-nums">
                              <div>
                                {currencyLabel}
                                {med.mrp.toFixed(2)}
                              </div>
                              {Number(med.costPrice) > 0 && (
                                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                  Cost {currencyLabel}
                                  {Number(med.costPrice).toFixed(2)}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
                              {currencyLabel}
                              {med.unitPrice.toFixed(2)}
                            </td>
                            <td className="py-3 px-3 text-right">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-[3px] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums ${
                                  lowStock
                                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                                    : "bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200"
                                }`}
                              >
                                {lowStock && <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />}
                                {med.stockQty}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setAdjustingMedicine(med)}
                                  className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-900 px-2.5 text-[11px] font-medium text-zinc-800 dark:text-zinc-200 transition-colors"
                                  title="Restock, write-off, or count stock"
                                >
                                  <PackagePlus className="h-3 w-3 text-zinc-500" />
                                  <span>Adjust</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingMedicine(med);
                                    setMedForm({ ...EMPTY_MEDICINE_FORM, ...med });
                                    setIsMedModalOpen(true);
                                  }}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                                  title="Edit Medicine & Price"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMedicine(med.id)}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                  title="Delete Medicine"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: INVOICE HISTORY                                         */}
          {/* ============================================================== */}
          {activeTab === "history" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 dark:divide-zinc-800 rounded-[6px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121215] overflow-hidden">
                <div className="p-4">
                  <div className="text-[11px] font-medium text-zinc-500">Invoices issued</div>
                  <div className="mt-1.5 text-xl font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
                    {store.invoices.length}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] font-medium text-zinc-500">Total pharmacy revenue</div>
                  <div className="mt-1.5 text-xl font-semibold font-mono text-zinc-950 dark:text-zinc-100 tabular-nums">
                    {currencyLabel}
                    {totalSalesRevenue.toFixed(2)}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] font-medium text-zinc-500">Low stock alerts</div>
                  <div className="mt-1.5 flex items-center gap-2 text-xl font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
                    {lowStockCount > 0 && (
                      <span className="h-2 w-2 rounded-full bg-amber-500" />
                    )}
                    <span>{lowStockCount}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-[6px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121215] overflow-hidden">
                <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                    Saved invoices
                  </h2>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                    <input
                      type="text"
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      placeholder="Search invoice # or patient..."
                      className="h-8 w-56 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950 pl-8 pr-3 text-xs text-zinc-900 dark:text-zinc-100 focus:border-zinc-900 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {filteredInvoices.length === 0 ? (
                  <div className="py-12 text-center text-xs text-zinc-400">
                    No invoices generated yet. Create one in Billing &amp; POS.
                  </div>
                ) : (
                  <>
                    {/* Mobile Invoice Cards (< md) */}
                    <div className="md:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
                      {filteredInvoices.map((inv) => (
                        <div key={inv.id} className="p-3.5 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-mono text-xs font-semibold text-zinc-950 dark:text-zinc-100">
                                {inv.invoiceNumber}
                              </div>
                              <div className="text-xs font-medium text-zinc-800 dark:text-zinc-200 mt-0.5">
                                {inv.patientName}
                              </div>
                              <div className="text-[11px] text-zinc-500">
                                {inv.phone || "No phone"} &middot; {inv.seenOn}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-mono text-xs font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
                                {currencyLabel}
                                {Number(inv.grandTotal).toFixed(2)}
                              </div>
                              <div className="flex items-center justify-end gap-1 mt-1">
                                {Number(inv.returnedAmount) > 0 && (
                                  <span className="rounded-[3px] bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[11px] font-medium text-sky-800">
                                    Ret {currencyLabel}
                                    {Number(inv.returnedAmount).toFixed(0)}
                                  </span>
                                )}
                                <span className="rounded-[3px] border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-1.5 py-0.5 text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                                  {inv.paymentMethod}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span className="text-[11px] text-zinc-500">
                              {inv.items.length} items
                            </span>
                            <div className="flex items-center gap-1.5">
                              {inv.items.some(
                                (it) => !it.buyOutside && (it.qty || 0) > (it.returnedQty || 0)
                              ) && (
                                <button
                                  type="button"
                                  onClick={() => setReturningInvoice(inv)}
                                  className="inline-flex h-8 items-center gap-1 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  <span>Return</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleLoadInvoiceForReprint(inv)}
                                className="inline-flex h-8 items-center gap-1 rounded-[4px] bg-zinc-950 dark:bg-zinc-100 px-3 text-xs font-medium text-white dark:text-zinc-950"
                              >
                                <Printer className="h-3.5 w-3.5" />
                                <span>Load</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingInvoice(inv)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-zinc-200 dark:border-zinc-700 text-zinc-400 hover:text-rose-600"
                                title="Delete Invoice"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div
                      tabIndex={0}
                      role="region"
                      aria-label="Saved invoices history"
                      className="hidden md:block overflow-x-auto"
                    >
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-zinc-50/80 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                          <tr>
                            <th className="py-2.5 px-4">Invoice #</th>
                            <th className="py-2.5 px-3">Patient</th>
                            <th className="py-2.5 px-3">Date</th>
                            <th className="py-2.5 px-3">Items</th>
                            <th className="py-2.5 px-3">Payment</th>
                            <th className="py-2.5 px-3 text-right">Net total</th>
                            <th className="py-2.5 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                          {filteredInvoices.map((inv) => (
                            <tr
                              key={inv.id}
                              className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 transition-colors"
                            >
                              <td className="py-3 px-4 font-mono font-semibold text-zinc-950 dark:text-zinc-100">
                                {inv.invoiceNumber}
                              </td>
                              <td className="py-3 px-3">
                                <div className="font-medium text-zinc-900 dark:text-zinc-100">
                                  {inv.patientName}
                                </div>
                                <div className="text-[11px] text-zinc-500">{inv.phone}</div>
                              </td>
                              <td className="py-3 px-3 text-zinc-600 dark:text-zinc-400">
                                {inv.seenOn}
                              </td>
                              <td className="py-3 px-3 text-zinc-600 dark:text-zinc-400">
                                {inv.items.length} items
                              </td>
                              <td className="py-3 px-3">
                                <span className="rounded-[3px] border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                                  {inv.paymentMethod}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-right font-mono font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
                                <div>
                                  {currencyLabel}
                                  {Number(inv.grandTotal).toFixed(2)}
                                </div>
                                {Number(inv.returnedAmount) > 0 && (
                                  <div className="text-[10.5px] font-medium text-sky-700">
                                    Returned {currencyLabel}
                                    {Number(inv.returnedAmount).toFixed(2)}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  {inv.items.some(
                                    (it) => !it.buyOutside && (it.qty || 0) > (it.returnedQty || 0)
                                  ) && (
                                    <button
                                      type="button"
                                      onClick={() => setReturningInvoice(inv)}
                                      className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-900 px-2 text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
                                      title="Return medicines & restore batch stock"
                                    >
                                      <RotateCcw className="h-3 w-3 text-zinc-500" />
                                      <span>Return</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleLoadInvoiceForReprint(inv)}
                                    className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-zinc-50 hover:border-zinc-900 dark:bg-zinc-900 px-2.5 text-[11px] font-medium text-zinc-800 dark:text-zinc-200"
                                  >
                                    <Printer className="h-3 w-3 text-zinc-500" />
                                    <span>Load / Print</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeletingInvoice(inv)}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                    title="Delete Invoice"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 4: PHARMACY SETTINGS (ALL EDITABLE + DOT-MATRIX MODE)      */}
          {/* ============================================================== */}
          {activeTab === "settings" && (
            <form onSubmit={handleSaveSettings} className="space-y-4">
              {/* Settings Header Bar */}
              <div className="rounded-[6px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121215] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                    Pharmacy &amp; letterhead settings
                  </h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Configure clinic details, printer format, default signature, and 1-click Rx kits
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[4px] bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950 px-4 text-xs font-medium text-white disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? "Saving..." : "Save settings"}</span>
                </button>
              </div>

              {/* 1. Printer & Output Defaults */}
              <div className="rounded-[6px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121215] p-4 sm:p-5 space-y-4">
                <label className="flex items-center justify-between gap-4 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 px-3.5 py-3 cursor-pointer">
                  <div>
                    <span className="text-xs font-semibold text-zinc-950 dark:text-zinc-100 block">
                      Dot-Matrix / Impact printer mode
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      Monospace layout, ₹ &rarr; Rs. currency, disables images for Epson/TVS impact printers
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
                    className="h-4 w-4 accent-zinc-900 cursor-pointer"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Invoice template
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
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-medium"
                    >
                      <option value="modern-clinic">Modern Clinic</option>
                      <option value="classic-minimal">Classic Minimal</option>
                      <option value="structured-receipt">Structured Receipt</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Default paper size
                    </label>
                    <select
                      value={settingsDraft.defaultPaperSize}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          defaultPaperSize: e.target.value as PharmacyPaperSize,
                        }))
                      }
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-medium"
                    >
                      <option value="a4">A4 Document</option>
                      <option value="a5">A5 Dental Pad</option>
                      <option value="thermal_80">80mm Thermal</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Default print mode
                    </label>
                    <select
                      value={settingsDraft.defaultPrintMode}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          defaultPrintMode: e.target.value as PharmacyPrintMode,
                        }))
                      }
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-medium"
                    >
                      <option value="combined">Rx + Pharmacy Bill</option>
                      <option value="invoice">Pharmacy Invoice Only</option>
                      <option value="rx">Prescription Only</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Invoice prefix
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.invoicePrefix}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, invoicePrefix: e.target.value }))
                      }
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Next invoice no.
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
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-mono tabular-nums"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Doctor & Clinic Identity */}
              <div className="rounded-[6px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121215] p-4 sm:p-5 space-y-4">
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Doctor &amp; clinic identity
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Doctor name
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.doctorName}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, doctorName: e.target.value }))
                      }
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Qualification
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
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Specialty
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.doctorSpecialty}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, doctorSpecialty: e.target.value }))
                      }
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Registration no.
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.doctorRegNo}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, doctorRegNo: e.target.value }))
                      }
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Clinic name
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.clinicName}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, clinicName: e.target.value }))
                      }
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Phone / WhatsApp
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
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-mono"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Clinic address
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.clinicAddress}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, clinicAddress: e.target.value }))
                      }
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Drug license no. (optional)
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.drugLicenseNo}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, drugLicenseNo: e.target.value }))
                      }
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      GSTIN (optional)
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.gstin}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, gstin: e.target.value }))
                      }
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Footer heading
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.footerHeading}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, footerHeading: e.target.value }))
                      }
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Footer CTA text
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.footerCta}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, footerCta: e.target.value }))
                      }
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      WhatsApp QR number
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.whatsappNumber}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, whatsappNumber: e.target.value }))
                      }
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      QR prefix label
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.footerQrPrefix || "Send Hi to"}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, footerQrPrefix: e.target.value }))
                      }
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Footer subtext
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.footerSubtext}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, footerSubtext: e.target.value }))
                      }
                      className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-4">
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                        Header bg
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
                        className="h-9 w-16 rounded-[4px] border border-zinc-200 dark:border-zinc-800 p-0.5 cursor-pointer bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                        Header text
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
                        className="h-9 w-16 rounded-[4px] border border-zinc-200 dark:border-zinc-800 p-0.5 cursor-pointer bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                        Footer bg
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
                        className="h-9 w-16 rounded-[4px] border border-zinc-200 dark:border-zinc-800 p-0.5 cursor-pointer bg-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                      Logo URL or upload
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={settingsDraft.logoUrl}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({ ...prev, logoUrl: e.target.value }))
                        }
                        className="flex-1 h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs"
                      />
                      <label className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-400 px-3 text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer shrink-0">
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

                  {/* Default E-Signature */}
                  <div className="md:col-span-2 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Default doctor E-Signature
                      </div>
                      <p className="text-[11px] text-zinc-500">
                        Draw handwritten signature, type script, or upload transparent PNG/photo
                      </p>
                      <input
                        type="text"
                        value={settingsDraft.signatureLabel || "Authorized Signatory"}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            signatureLabel: e.target.value,
                          }))
                        }
                        placeholder="Authorized Signatory"
                        className="mt-1 w-full max-w-xs h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 text-xs font-medium"
                      />
                    </div>
                    <div className="flex items-center gap-3">
                      {settingsDraft.signatureUrl && (
                        <div className="rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white p-1.5 print-paper-exempt">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={settingsDraft.signatureUrl}
                            alt="Saved doctor signature"
                            className="h-11 max-w-[140px] object-contain"
                          />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsSignatureModalOpen(true)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-900 px-3 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                      >
                        <PenTool className="h-3.5 w-3.5" />
                        <span>
                          {settingsDraft.signatureUrl ? "Change signature" : "Add E-Signature"}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Display Toggles */}
              <div className="rounded-[6px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121215] p-4 sm:p-5 space-y-3">
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Visible bill sections
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {[
                    { key: "showHeader", label: "Header banner" },
                    { key: "showFooter", label: "Footer banner" },
                    { key: "showLogo", label: "Clinic logo" },
                    { key: "showPricesOnRx", label: "Amounts on prescription" },
                    { key: "showRateColumn", label: "Unit rate column" },
                    { key: "showWhatsappQr", label: "WhatsApp QR footer" },
                    { key: "showDoctorSignature", label: "Doctor signature line" },
                    { key: "showToothDiagram", label: "Dental tooth badge" },
                    { key: "showChiefComplaint", label: "Diagnosis / notes block" },
                    { key: "showOutsideMedicines", label: "Buy outside chemist section" },
                    { key: "showCareInstructions", label: "Post-op care note" },
                  ].map((toggle) => (
                    <label
                      key={toggle.key}
                      className="flex items-center justify-between rounded-[4px] border border-zinc-200 dark:border-zinc-800 px-3 py-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 cursor-pointer"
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
                        className="h-4 w-4 accent-zinc-900"
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* 4. 1-Click Dental Rx Kits Plan Generator Manager */}
              <div className="rounded-[6px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121215] p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-zinc-950 dark:text-zinc-100">
                      1-Click Dental Rx kits
                    </h3>
                    <p className="text-[11px] text-zinc-500">
                      Procedure templates that pre-fill medicines and post-op care in one click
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
                    className="inline-flex h-8 items-center gap-1.5 rounded-[4px] bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950 px-3 text-xs font-medium text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New kit</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {store.rxKits.map((kit) => (
                    <div
                      key={kit.id}
                      className="flex items-center justify-between gap-3 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/30 p-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                          {kit.label}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {kit.durationSummary} &middot; {kit.medicineIds.length} medicines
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
                          className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          title="Edit Plan"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRxKit(kit.id)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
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
        onOpenSignatureModal={() => setIsSignatureModalOpen(true)}
        effectiveSignatureUrl={effectiveSignatureUrl}
      />

      <SignaturePadModal
        open={isSignatureModalOpen}
        doctorName={settingsDraft.doctorName}
        initialSignatureUrl={effectiveSignatureUrl}
        initialSignatureLabel={effectiveSignatureLabel}
        onClose={() => setIsSignatureModalOpen(false)}
        onApply={handleApplySignature}
        savingDefault={saving}
      />

      <StockAdjustModal
        medicine={adjustingMedicine}
        currencyLabel={currencyLabel}
        saving={saving}
        onClose={() => setAdjustingMedicine(null)}
        onSubmit={handleAdjustStock}
      />

      <ReorderListModal
        open={isReorderModalOpen}
        clinicName={settingsDraft.clinicName}
        medicines={store.medicines}
        currencyLabel={currencyLabel}
        onClose={() => setIsReorderModalOpen(false)}
      />

      <StockLedgerModal
        open={isLedgerModalOpen}
        movements={store.stockMovements || []}
        onClose={() => setIsLedgerModalOpen(false)}
      />

      <ReturnInvoiceModal
        invoice={returningInvoice}
        currencyLabel={currencyLabel}
        saving={saving}
        onClose={() => setReturningInvoice(null)}
        onSubmit={handleReturnInvoiceItems}
      />

      {deletingInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-zinc-950/50 p-0 sm:p-4 overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-invoice-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDeletingInvoice(null);
          }}
        >
          <div className="w-full sm:max-w-md rounded-t-[8px] sm:rounded-[6px] bg-white dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800 shadow-xl p-5 space-y-3">
            <h3
              id="delete-invoice-title"
              className="text-sm font-semibold text-zinc-950 dark:text-zinc-100"
            >
              Delete invoice {deletingInvoice.invoiceNumber}?
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Choose whether to restore dispensed clinic medicines back into inventory stock before deleting.
            </p>
            <div className="flex flex-col sm:flex-row justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                disabled={saving}
                onClick={() => setDeletingInvoice(null)}
                className="rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleDeleteInvoice(deletingInvoice, false)}
                className="rounded-[4px] border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
              >
                Delete only
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleDeleteInvoice(deletingInvoice, true)}
                className="rounded-[4px] bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950 px-3.5 py-2 text-xs font-medium text-white"
              >
                Delete &amp; restore stock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL: ADD / EDIT 1-CLICK RX KIT                                   */}
      {/* ================================================================== */}
      {isKitModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-zinc-950/50 p-0 sm:p-4 overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rx-kit-modal-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setIsKitModalOpen(false);
          }}
        >
          <form
            onSubmit={handleUpsertRxKit}
            className="w-full sm:max-w-lg rounded-t-[8px] sm:rounded-[6px] bg-white dark:bg-[#121215] shadow-xl border border-zinc-200 dark:border-zinc-800 max-h-[90dvh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 px-4 py-3 shrink-0">
              <h3
                id="rx-kit-modal-title"
                className="text-sm font-semibold text-zinc-950 dark:text-zinc-100"
              >
                {editingKit ? "Edit Rx kit" : "Create 1-click Rx kit"}
              </h3>
              <button
                type="button"
                onClick={() => setIsKitModalOpen(false)}
                aria-label="Close Rx kit modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-500 hover:text-zinc-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto overscroll-contain">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    Kit name *
                  </label>
                  <input
                    type="text"
                    required
                    value={kitLabel}
                    onChange={(e) => setKitLabel(e.target.value)}
                    placeholder="e.g., Implant Surgery Kit"
                    className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    Duration label
                  </label>
                  <input
                    type="text"
                    value={kitDuration}
                    onChange={(e) => setKitDuration(e.target.value)}
                    placeholder="Next 5 days"
                    className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-500 mb-1.5">
                  Medicines included ({kitMedicineIds.length})
                </label>
                <div className="max-h-56 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800 rounded-[4px] border border-zinc-200 dark:border-zinc-800">
                  {store.medicines.map((med) => {
                    const checked = kitMedicineIds.includes(med.id);
                    return (
                      <label
                        key={med.id}
                        className={`flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer ${
                          checked
                            ? "bg-zinc-100 dark:bg-zinc-800 font-medium text-zinc-950 dark:text-zinc-100"
                            : "hover:bg-zinc-50 dark:hover:bg-zinc-900/40 text-zinc-700 dark:text-zinc-300"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            className="accent-zinc-900"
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
                        <span className="font-mono text-[11px] tabular-nums shrink-0 text-zinc-500">
                          {currencyLabel}
                          {med.unitPrice.toFixed(2)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                  Post-op care instructions
                </label>
                <textarea
                  rows={3}
                  value={kitCareInstructions}
                  onChange={(e) => setKitCareInstructions(e.target.value)}
                  placeholder="e.g., Bite on gauze for 30 mins, avoid hot food for 24 hours..."
                  className="w-full rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-800 dark:text-zinc-200"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 px-4 py-3 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 shrink-0">
              <button
                type="button"
                onClick={() => setIsKitModalOpen(false)}
                className="rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-[4px] bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950 px-4 py-2 text-xs font-medium text-white"
              >
                {saving ? "Saving..." : "Save kit"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL: ADD / EDIT MEDICINE & PRICE                                 */}
      {/* ================================================================== */}
      {isMedModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-zinc-950/50 p-0 sm:p-4 overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-labelledby="med-modal-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setIsMedModalOpen(false);
          }}
        >
          <form
            onSubmit={handleUpsertMedicine}
            className="w-full sm:max-w-2xl rounded-t-[8px] sm:rounded-[6px] bg-white dark:bg-[#121215] shadow-xl border border-zinc-200 dark:border-zinc-800 max-h-[92dvh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 px-4 py-3 shrink-0">
              <h3
                id="med-modal-title"
                className="text-sm font-semibold text-zinc-950 dark:text-zinc-100"
              >
                {editingMedicine ? "Edit medicine & pricing" : "Add new medicine"}
              </h3>
              <button
                type="button"
                onClick={() => setIsMedModalOpen(false)}
                aria-label="Close medicine modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-500 hover:text-zinc-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    Medicine name *
                  </label>
                  <input
                    type="text"
                    required
                    value={medForm.name}
                    onChange={(e) => setMedForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g., Amoxicillin 500 mg + Clavulanic Acid"
                    className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-medium"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    Generic / composition
                  </label>
                  <input
                    type="text"
                    value={medForm.genericName}
                    onChange={(e) => setMedForm((p) => ({ ...p, genericName: e.target.value }))}
                    className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    Dosage form
                  </label>
                  <input
                    type="text"
                    value={medForm.form}
                    onChange={(e) => setMedForm((p) => ({ ...p, form: e.target.value }))}
                    placeholder="1 Tab, 10 ml, 2 puffs"
                    className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    Selling price / unit ({currencyLabel.trim()}) *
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
                    className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-mono font-semibold tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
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
                    className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    Stock quantity
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={medForm.stockQty}
                    onChange={(e) =>
                      setMedForm((p) => ({ ...p, stockQty: Number(e.target.value) || 0 }))
                    }
                    className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    Batch number
                  </label>
                  <input
                    type="text"
                    value={medForm.batchNumber}
                    onChange={(e) => setMedForm((p) => ({ ...p, batchNumber: e.target.value }))}
                    className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    Expiry (YYYY-MM)
                  </label>
                  <input
                    type="text"
                    value={medForm.expiryDate}
                    onChange={(e) => setMedForm((p) => ({ ...p, expiryDate: e.target.value }))}
                    placeholder="2027-12"
                    className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    Purchase cost / unit ({currencyLabel.trim()})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={medForm.costPrice ?? 0}
                    onChange={(e) =>
                      setMedForm((p) => ({ ...p, costPrice: Number(e.target.value) || 0 }))
                    }
                    className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    Supplier / distributor
                  </label>
                  <input
                    type="text"
                    value={medForm.supplierName || ""}
                    onChange={(e) => setMedForm((p) => ({ ...p, supplierName: e.target.value }))}
                    placeholder="e.g. MedPlus Wholesale"
                    className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    Units per pack / strip
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={medForm.packSize ?? 1}
                    onChange={(e) =>
                      setMedForm((p) => ({
                        ...p,
                        packSize: Math.max(1, Math.round(Number(e.target.value) || 1)),
                      }))
                    }
                    placeholder="10"
                    className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    Pack name
                  </label>
                  <input
                    type="text"
                    value={medForm.packLabel || "Unit"}
                    onChange={(e) => setMedForm((p) => ({ ...p, packLabel: e.target.value }))}
                    placeholder="Strip, Box, Bottle"
                    className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs"
                  />
                </div>

                <div className="sm:col-span-2 flex flex-wrap items-center gap-4 pt-1">
                  <span className="text-[11px] font-medium text-zinc-500">Default timing:</span>
                  <label className="flex items-center gap-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      className="accent-zinc-900"
                      checked={medForm.morn}
                      onChange={(e) => setMedForm((p) => ({ ...p, morn: e.target.checked }))}
                    />
                    <span>Morn</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      className="accent-zinc-900"
                      checked={medForm.noon}
                      onChange={(e) => setMedForm((p) => ({ ...p, noon: e.target.checked }))}
                    />
                    <span>Noon</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      className="accent-zinc-900"
                      checked={medForm.night}
                      onChange={(e) => setMedForm((p) => ({ ...p, night: e.target.checked }))}
                    />
                    <span>Night</span>
                  </label>
                  <select
                    value={medForm.food}
                    onChange={(e) => setMedForm((p) => ({ ...p, food: e.target.value }))}
                    className="h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 text-xs"
                  >
                    {FOOD_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-zinc-500">Days:</span>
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
                      className="w-16 h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2 text-xs tabular-nums"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-zinc-500 mb-1">
                    Default instruction
                  </label>
                  <input
                    type="text"
                    value={medForm.instruction}
                    onChange={(e) => setMedForm((p) => ({ ...p, instruction: e.target.value }))}
                    className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 px-4 py-3 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 shrink-0">
              <button
                type="button"
                onClick={() => setIsMedModalOpen(false)}
                className="rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-[4px] bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950 px-4 py-2 text-xs font-medium text-white"
              >
                {saving ? "Saving..." : "Save medicine"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
