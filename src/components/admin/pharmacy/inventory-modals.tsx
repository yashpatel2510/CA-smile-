"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ClipboardCopy,
  History,
  MessageCircle,
  PackageCheck,
  PackageMinus,
  PackagePlus,
  RotateCcw,
  Search,
  Sliders,
  X,
} from "lucide-react";
import type {
  PharmacyInvoice,
  PharmacyMedicine,
  PharmacyStockMovement,
  PharmacyStockMovementType,
} from "@/types/pharmacy";
import {
  buildReorderItems,
  formatReorderWhatsAppMessage,
  getExpiryStatus,
  normalizeMedicineBatches,
  ReorderSuggestionItem,
  sortBatchesFefo,
} from "@/lib/pharmacy/pharmacy-inventory";
import { getPharmacyItemLineTotal } from "@/lib/pharmacy/pharmacy-math";

/* ============================================================================
   1. QUICK RESTOCK / WRITE-OFF / STOCK COUNT MODAL
============================================================================ */

export interface StockAdjustPayload {
  medicineId: string;
  type: PharmacyStockMovementType;
  adjustmentMode: "delta" | "set";
  units: number;
  batchId?: string;
  newBatchNumber?: string;
  newExpiryDate?: string;
  unitCost?: number;
  supplierName?: string;
  note?: string;
}

interface StockAdjustModalProps {
  medicine: PharmacyMedicine | null;
  currencyLabel: string;
  saving: boolean;
  onClose: () => void;
  onSubmit: (payload: StockAdjustPayload) => void;
}

export function StockAdjustModal({
  medicine,
  currencyLabel,
  saving,
  onClose,
  onSubmit,
}: StockAdjustModalProps) {
  const [actionTab, setActionTab] = useState<"PURCHASE" | "DAMAGE" | "SET">("PURCHASE");
  const [inputMode, setInputMode] = useState<"packs" | "units">("units");
  const [qtyValue, setQtyValue] = useState<string>("10");
  const [batchNumber, setBatchNumber] = useState<string>("");
  const [expiryDate, setExpiryDate] = useState<string>("");
  const [unitCost, setUnitCost] = useState<string>("");
  const [supplierName, setSupplierName] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [selectedBatchId, setSelectedBatchId] = useState<string>("");

  const packSize = Math.max(1, Number(medicine?.packSize) || 1);
  const packLabel = medicine?.packLabel?.trim() || "Pack";

  const fefoBatches = useMemo(
    () => (medicine ? sortBatchesFefo(normalizeMedicineBatches(medicine)) : []),
    [medicine]
  );

  useEffect(() => {
    if (!medicine) return;
    setActionTab("PURCHASE");
    setInputMode(packSize > 1 ? "packs" : "units");
    setQtyValue(packSize > 1 ? "5" : String(Math.max(10, medicine.lowStockThreshold || 20)));
    setBatchNumber("");
    setExpiryDate("");
    setUnitCost(medicine.costPrice ? String(medicine.costPrice) : "");
    setSupplierName(medicine.supplierName || "");
    setNote("");
    setSelectedBatchId("");
  }, [medicine, packSize]);

  if (!medicine) return null;

  const rawNum = Math.max(0, Math.round(Number(qtyValue) || 0));
  const multiplier = actionTab !== "SET" && inputMode === "packs" ? packSize : 1;
  const computedUnits = rawNum * multiplier;
  const currentStock = Math.max(0, Number(medicine.stockQty) || 0);

  const selectedBatch = fefoBatches.find((b) => b.id === selectedBatchId);
  const targetScopeQty =
    actionTab !== "PURCHASE" && selectedBatch ? selectedBatch.qty : currentStock;

  const previewStock =
    actionTab === "SET"
      ? selectedBatch
        ? currentStock - selectedBatch.qty + computedUnits
        : computedUnits
      : actionTab === "DAMAGE"
      ? Math.max(0, currentStock - Math.min(targetScopeQty, computedUnits))
      : currentStock + computedUnits;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      medicineId: medicine.id,
      type: actionTab === "SET" ? "ADJUSTMENT" : actionTab,
      adjustmentMode: actionTab === "SET" ? "set" : "delta",
      units: computedUnits,
      batchId: actionTab !== "PURCHASE" && selectedBatchId ? selectedBatchId : undefined,
      newBatchNumber: actionTab === "PURCHASE" ? batchNumber.trim() : undefined,
      newExpiryDate: actionTab === "PURCHASE" ? expiryDate.trim() : undefined,
      unitCost: actionTab === "PURCHASE" && Number(unitCost) > 0 ? Number(unitCost) : undefined,
      supplierName: actionTab === "PURCHASE" ? supplierName.trim() : undefined,
      note: note.trim() || undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 p-0 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-lg rounded-t-[8px] sm:rounded-[6px] bg-white border border-slate-300 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 truncate">
              Manage Stock: {medicine.name}
            </h3>
            <p className="text-[11px] text-slate-500">
              Current Stock:{" "}
              <span className="font-mono font-bold text-slate-900">{currentStock}</span>{" "}
              ({medicine.form})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[4px] border border-slate-200 bg-white text-slate-500 hover:text-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 overflow-y-auto">
          {/* Action Type Selector */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => setActionTab("PURCHASE")}
              className={`flex items-center justify-center gap-1 rounded-[4px] border py-2 px-2 text-xs font-bold ${
                actionTab === "PURCHASE"
                  ? "bg-emerald-700 text-white border-emerald-700"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <PackagePlus className="h-3.5 w-3.5" />
              <span>Restock (+)</span>
            </button>
            <button
              type="button"
              onClick={() => setActionTab("DAMAGE")}
              className={`flex items-center justify-center gap-1 rounded-[4px] border py-2 px-2 text-xs font-bold ${
                actionTab === "DAMAGE"
                  ? "bg-rose-700 text-white border-rose-700"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <PackageMinus className="h-3.5 w-3.5" />
              <span>Write-Off (-)</span>
            </button>
            <button
              type="button"
              onClick={() => setActionTab("SET")}
              className={`flex items-center justify-center gap-1 rounded-[4px] border py-2 px-2 text-xs font-bold ${
                actionTab === "SET"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>Set Exact</span>
            </button>
          </div>

          {/* Active Batches (FEFO Order) */}
          {fefoBatches.length > 0 && (
            <div className="rounded-[4px] border border-slate-200 bg-white p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                <span>Batches — FEFO Dispatch Order ({fefoBatches.length})</span>
                {actionTab !== "PURCHASE" && (
                  <span className="text-[10px] font-semibold normal-case text-teal-700">
                    Tap batch to target or leave Auto FEFO
                  </span>
                )}
              </div>
              <div className="max-h-28 overflow-y-auto space-y-1">
                {fefoBatches.map((b, idx) => {
                  const exp = getExpiryStatus(b.expiryDate);
                  const isSelected = selectedBatchId === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      disabled={actionTab === "PURCHASE"}
                      onClick={() =>
                        setSelectedBatchId((prev) => (prev === b.id ? "" : b.id))
                      }
                      className={`w-full flex items-center justify-between gap-2 rounded-[3px] border px-2 py-1 text-left text-[11px] transition ${
                        actionTab !== "PURCHASE" && isSelected
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-100 bg-slate-50 text-slate-800"
                      }`}
                    >
                      <span className="font-mono font-bold truncate">
                        {idx === 0 && b.qty > 0 ? "FEFO #1 " : ""}
                        {b.batchNumber}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`rounded-[2px] px-1 py-0.2 text-[9.5px] font-bold ${
                            exp.status === "expired"
                              ? "bg-rose-600 text-white"
                              : exp.status === "expiring_30" || exp.status === "expiring_90"
                              ? "bg-amber-200 text-amber-950"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {b.expiryDate || "No Exp"}
                        </span>
                        <span className="font-mono font-extrabold">Qty: {b.qty}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity & Strip Converter */}
          <div className="rounded-[6px] border border-slate-200 bg-slate-50 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-800">
                {actionTab === "SET"
                  ? "Counted Physical Stock (Units)"
                  : actionTab === "DAMAGE"
                  ? "Expired / Damaged Qty"
                  : "Received Quantity"}
              </label>

              {actionTab !== "SET" && packSize > 1 && (
                <div className="inline-flex rounded-[4px] border border-slate-300 bg-white p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setInputMode("packs")}
                    className={`rounded-[3px] px-2 py-0.5 ${
                      inputMode === "packs" ? "bg-slate-900 text-white" : "text-slate-600"
                    }`}
                  >
                    {packLabel}s (&times;{packSize})
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode("units")}
                    className={`rounded-[3px] px-2 py-0.5 ${
                      inputMode === "units" ? "bg-slate-900 text-white" : "text-slate-600"
                    }`}
                  >
                    Loose Units
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              <input
                type="number"
                min={0}
                required
                value={qtyValue}
                onChange={(e) => setQtyValue(e.target.value)}
                className="w-28 rounded-[4px] border border-slate-300 bg-white px-3 py-2 text-sm font-mono font-bold text-slate-900"
              />
              <div className="text-xs text-slate-600">
                {actionTab !== "SET" && inputMode === "packs" && packSize > 1 && (
                  <div className="font-mono text-[11px] text-slate-500">
                    {rawNum} {packLabel}(s) = {computedUnits} units
                  </div>
                )}
                <div>
                  New Stock:{" "}
                  <span className="font-mono font-extrabold text-slate-900 text-sm">
                    {previewStock}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Batch, Expiry, Cost, Supplier on Restock */}
          {actionTab === "PURCHASE" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                  New Batch Number (Blank = active batch)
                </label>
                <input
                  type="text"
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  placeholder={medicine.batchNumber || "e.g. BATCH-26A"}
                  className="w-full rounded-[4px] border border-slate-200 px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                  Expiry (YYYY-MM)
                </label>
                <input
                  type="text"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  placeholder="2028-06"
                  className="w-full rounded-[4px] border border-slate-200 px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                  Purchase Cost / Unit ({currencyLabel.trim()})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={unitCost}
                  onChange={(e) => setUnitCost(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-[4px] border border-slate-200 px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                  Supplier / Distributor
                </label>
                <input
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="e.g. Apollo Wholesale"
                  className="w-full rounded-[4px] border border-slate-200 px-2.5 py-2 text-xs"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
              Reason / Bill Reference Note
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                actionTab === "DAMAGE"
                  ? "e.g. Expired batch write-off / Damaged bottle"
                  : actionTab === "SET"
                  ? "e.g. Monthly physical stock audit"
                  : "e.g. Vendor Bill #INV-882"
              }
              className="w-full rounded-[4px] border border-slate-200 px-2.5 py-2 text-xs"
            />
          </div>
        </div>

        <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || (actionTab !== "SET" && computedUnits <= 0)}
            className="rounded-[4px] bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-bold text-white disabled:opacity-45"
          >
            {saving ? "Saving..." : "Update Stock"}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
   2. LOW-STOCK REORDER LIST MODAL
============================================================================ */

interface ReorderListModalProps {
  open: boolean;
  clinicName: string;
  medicines: PharmacyMedicine[];
  currencyLabel: string;
  onClose: () => void;
}

export function ReorderListModal({
  open,
  clinicName,
  medicines,
  currencyLabel,
  onClose,
}: ReorderListModalProps) {
  const [orderMap, setOrderMap] = useState<Record<string, number>>({});
  const [copied, setCopied] = useState(false);

  const suggestions: ReorderSuggestionItem[] = useMemo(
    () => buildReorderItems(medicines),
    [medicines]
  );

  useEffect(() => {
    if (!open) return;
    const nextMap: Record<string, number> = {};
    for (const s of suggestions) {
      nextMap[s.medicineId] = s.suggestedOrderUnits;
    }
    setOrderMap(nextMap);
    setCopied(false);
  }, [open, suggestions]);

  if (!open) return null;

  const activeItems = suggestions
    .map((s) => ({
      ...s,
      orderQty: orderMap[s.medicineId] ?? s.suggestedOrderUnits,
    }))
    .filter((it) => it.orderQty > 0);

  const estTotal = activeItems.reduce((sum, item) => {
    const med = medicines.find((m) => m.id === item.medicineId);
    const unitCost = Number(med?.costPrice) || 0;
    return sum + unitCost * item.orderQty;
  }, 0);

  const waText = formatReorderWhatsAppMessage(clinicName, activeItems);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(waText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  const handleSendWhatsApp = () => {
    window.open(
      `https://wa.me/?text=${encodeURIComponent(waText)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 p-0 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-2xl rounded-t-[8px] sm:rounded-[6px] bg-white border border-slate-300 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <PackageCheck className="h-4 w-4 text-amber-700 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                Low-Stock Reorder Purchase List ({suggestions.length})
              </h3>
              <p className="text-[11px] text-slate-500">
                Adjust quantities &amp; send directly to your distributor via WhatsApp
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[4px] border border-slate-200 bg-white text-slate-500"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto">
          {suggestions.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              All medicines are currently above their low-stock alert threshold.
            </div>
          ) : (
            <div className="space-y-2">
              {suggestions.map((item) => {
                const orderQty = orderMap[item.medicineId] ?? item.suggestedOrderUnits;
                return (
                  <div
                    key={item.medicineId}
                    className="rounded-[4px] border border-slate-200 bg-slate-50/70 p-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {item.name}{" "}
                        <span className="font-normal text-slate-500">({item.form})</span>
                      </div>
                      <div className="text-[10.5px] text-slate-500 flex flex-wrap gap-2">
                        <span className="text-rose-700 font-bold">
                          Stock: {item.stockQty} / Min {item.lowStockThreshold}
                        </span>
                        {item.supplierName && <span>Supplier: {item.supplierName}</span>}
                        {item.packSize > 1 && (
                          <span>
                            1 {item.packLabel} = {item.packSize} units
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10.5px] font-semibold text-slate-500">Order Qty:</span>
                      <input
                        type="number"
                        min={0}
                        value={orderQty}
                        onChange={(e) =>
                          setOrderMap((prev) => ({
                            ...prev,
                            [item.medicineId]: Math.max(0, Math.round(Number(e.target.value) || 0)),
                          }))
                        }
                        className="w-20 rounded-[4px] border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs font-bold"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-slate-600">
            {estTotal > 0 ? (
              <span>
                Est. Cost:{" "}
                <strong className="font-mono text-slate-900">
                  {currencyLabel}
                  {estTotal.toFixed(2)}
                </strong>
              </span>
            ) : (
              <span>{activeItems.length} item(s) selected</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={activeItems.length === 0}
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 disabled:opacity-45"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
              <span>{copied ? "Copied!" : "Copy List"}</span>
            </button>
            <button
              type="button"
              disabled={activeItems.length === 0}
              onClick={handleSendWhatsApp}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-45"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp Distributor</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   3. STOCK MOVEMENT LEDGER MODAL (AUDIT LOG)
============================================================================ */

interface StockLedgerModalProps {
  open: boolean;
  movements: PharmacyStockMovement[];
  onClose: () => void;
}

const MOVEMENT_BADGES: Record<PharmacyStockMovementType, string> = {
  PURCHASE: "bg-emerald-100 text-emerald-800",
  RETURN: "bg-sky-100 text-sky-800",
  SALE: "bg-slate-100 text-slate-700",
  DAMAGE: "bg-rose-100 text-rose-700",
  ADJUSTMENT: "bg-amber-100 text-amber-800",
};

export function StockLedgerModal({ open, movements, onClose }: StockLedgerModalProps) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | PharmacyStockMovementType>("ALL");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movements.filter((m) => {
      if (typeFilter !== "ALL" && m.type !== typeFilter) return false;
      if (!q) return true;
      return (
        m.medicineName.toLowerCase().includes(q) ||
        (m.reference || "").toLowerCase().includes(q) ||
        (m.supplierName || "").toLowerCase().includes(q) ||
        (m.note || "").toLowerCase().includes(q)
      );
    });
  }, [movements, search, typeFilter]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 p-0 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-3xl rounded-t-[8px] sm:rounded-[6px] bg-white border border-slate-300 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <History className="h-4 w-4 text-slate-800 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                Stock Movement Ledger ({movements.length})
              </h3>
              <p className="text-[11px] text-slate-500">
                Full audit trail of restocks, dispensed bills, write-offs &amp; returns
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[4px] border border-slate-200 bg-white text-slate-500"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-100 space-y-2.5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search medicine, invoice #, supplier, or note..."
              className="w-full rounded-[4px] border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(["ALL", "PURCHASE", "SALE", "RETURN", "DAMAGE", "ADJUSTMENT"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`rounded-[4px] px-2.5 py-1 text-[10.5px] font-bold border ${
                  typeFilter === t
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 overflow-y-auto space-y-2">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No stock movement entries found yet. Restock or dispense a bill to begin tracking.
            </div>
          ) : (
            <>
              {/* Mobile cards */}
              <div className="md:hidden space-y-2">
                {filtered.slice(0, 120).map((mov) => (
                  <div
                    key={mov.id}
                    className="rounded-[4px] border border-slate-200 bg-slate-50/60 p-2.5 space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-bold text-slate-900">{mov.medicineName}</div>
                      <span
                        className={`font-mono text-xs font-extrabold ${
                          mov.deltaQty >= 0 ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {mov.deltaQty >= 0 ? `+${mov.deltaQty}` : mov.deltaQty}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[10.5px] text-slate-500">
                      <span
                        className={`rounded-[3px] px-1.5 py-0.5 text-[9.5px] font-bold ${
                          MOVEMENT_BADGES[mov.type]
                        }`}
                      >
                        {mov.type}
                      </span>
                      <span>Bal: {mov.balanceAfter}</span>
                      <span>{new Date(mov.createdAt).toLocaleDateString("en-GB")}</span>
                    </div>
                    {(mov.reference || mov.note || mov.supplierName) && (
                      <div className="text-[10px] text-slate-600 truncate">
                        {[mov.reference, mov.supplierName, mov.note].filter(Boolean).join(" • ")}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <table className="hidden md:table w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[10.5px] font-bold uppercase text-slate-500">
                    <th className="py-2 pr-2">Date</th>
                    <th className="py-2 pr-2">Medicine</th>
                    <th className="py-2 pr-2">Type</th>
                    <th className="py-2 pr-2 text-right">Change</th>
                    <th className="py-2 pr-2 text-right">After</th>
                    <th className="py-2">Reference / Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.slice(0, 150).map((mov) => (
                    <tr key={mov.id}>
                      <td className="py-2 pr-2 font-mono text-[10.5px] text-slate-500 whitespace-nowrap">
                        {new Date(mov.createdAt).toLocaleString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="py-2 pr-2 font-semibold text-slate-900">
                        {mov.medicineName}
                        {mov.batchNumber && (
                          <span className="ml-1 font-mono text-[10px] text-slate-400">
                            ({mov.batchNumber})
                          </span>
                        )}
                      </td>
                      <td className="py-2 pr-2">
                        <span
                          className={`inline-flex items-center gap-0.5 rounded-[3px] px-1.5 py-0.5 text-[10px] font-bold ${
                            MOVEMENT_BADGES[mov.type]
                          }`}
                        >
                          {mov.deltaQty >= 0 ? (
                            <ArrowDownLeft className="h-3 w-3" />
                          ) : (
                            <ArrowUpRight className="h-3 w-3" />
                          )}
                          {mov.type}
                        </span>
                      </td>
                      <td
                        className={`py-2 pr-2 text-right font-mono font-extrabold ${
                          mov.deltaQty >= 0 ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {mov.deltaQty >= 0 ? `+${mov.deltaQty}` : mov.deltaQty}
                      </td>
                      <td className="py-2 pr-2 text-right font-mono font-bold text-slate-700">
                        {mov.balanceAfter}
                      </td>
                      <td className="py-2 text-[11px] text-slate-600 max-w-xs truncate">
                        {[mov.reference, mov.supplierName, mov.note].filter(Boolean).join(" • ") ||
                          "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   4. PATIENT INVOICE RETURN MODAL (PARTIAL OR FULL RETURN TO BATCH)
============================================================================ */

export interface ReturnInvoicePayload {
  invoiceId: string;
  returns: Array<{ itemId: string; qty: number }>;
  reason?: string;
}

interface ReturnInvoiceModalProps {
  invoice: PharmacyInvoice | null;
  currencyLabel: string;
  saving: boolean;
  onClose: () => void;
  onSubmit: (payload: ReturnInvoicePayload) => void;
}

export function ReturnInvoiceModal({
  invoice,
  currencyLabel,
  saving,
  onClose,
  onSubmit,
}: ReturnInvoiceModalProps) {
  const [returnMap, setReturnMap] = useState<Record<string, number>>({});
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (!invoice) return;
    setReturnMap({});
    setReason("");
  }, [invoice]);

  if (!invoice) return null;

  const clinicItems = invoice.items.filter((it) => !it.buyOutside);
  const discountRatio =
    invoice.subtotal > 0
      ? Math.max(0, 1 - (invoice.discountAmount || 0) / invoice.subtotal)
      : 1;

  let selectedUnits = 0;
  let estimatedRefund = 0;
  for (const item of clinicItems) {
    const qty = Math.max(0, Number(returnMap[item.id]) || 0);
    if (qty <= 0) continue;
    selectedUnits += qty;
    const lineTotal = getPharmacyItemLineTotal(item);
    const unitEffective = item.qty > 0 ? (lineTotal / item.qty) * discountRatio : item.unitPrice;
    estimatedRefund += qty * unitEffective;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const returns = Object.entries(returnMap)
      .filter(([, q]) => q > 0)
      .map(([itemId, qty]) => ({ itemId, qty }));
    if (returns.length === 0) return;
    onSubmit({ invoiceId: invoice.id, returns, reason: reason.trim() || undefined });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 p-0 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-lg rounded-t-[8px] sm:rounded-[6px] bg-white border border-slate-300 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <RotateCcw className="h-4 w-4 text-sky-700 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                Return Medicines — {invoice.invoiceNumber}
              </h3>
              <p className="text-[11px] text-slate-500 truncate">
                {invoice.patientName} &bull; Restores returned qty back to original batch
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[4px] border border-slate-200 bg-white text-slate-500"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto">
          {clinicItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              This invoice only contains Buy Outside items (no clinic stock deducted).
            </div>
          ) : (
            <div className="space-y-2">
              {clinicItems.map((item) => {
                const alreadyReturned = Math.max(0, Number(item.returnedQty) || 0);
                const maxRet = Math.max(0, (Number(item.qty) || 0) - alreadyReturned);
                const retQty = returnMap[item.id] || 0;
                return (
                  <div
                    key={item.id}
                    className="rounded-[4px] border border-slate-200 bg-slate-50/70 p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 truncate">{item.name}</div>
                      <div className="text-[10.5px] text-slate-500">
                        Dispensed: {item.qty}
                        {alreadyReturned > 0 ? ` • Returned: ${alreadyReturned}` : ""}
                        {item.batchNumber ? ` • Batch: ${item.batchNumber}` : ""}
                      </div>
                    </div>
                    {maxRet === 0 ? (
                      <span className="rounded-[3px] bg-slate-200 px-2 py-1 text-[10px] font-bold text-slate-600 shrink-0">
                        Fully Returned
                      </span>
                    ) : (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10.5px] text-slate-500">Return:</span>
                        <input
                          type="number"
                          min={0}
                          max={maxRet}
                          value={retQty}
                          onChange={(e) =>
                            setReturnMap((prev) => ({
                              ...prev,
                              [item.id]: Math.max(
                                0,
                                Math.min(maxRet, Math.round(Number(e.target.value) || 0))
                              ),
                            }))
                          }
                          className="w-16 rounded-[4px] border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs font-bold"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setReturnMap((prev) => ({ ...prev, [item.id]: maxRet }))
                          }
                          className="rounded-[3px] border border-slate-300 bg-white px-1.5 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100"
                        >
                          All
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
              Return Reason (Optional)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Unopened strips returned / prescription revised"
              className="w-full rounded-[4px] border border-slate-200 px-2.5 py-2 text-xs"
            />
          </div>
        </div>

        <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-slate-600">
            Refund Est.:{" "}
            <strong className="font-mono text-slate-900">
              {currencyLabel}
              {Math.min(invoice.grandTotal, estimatedRefund).toFixed(2)}
            </strong>{" "}
            ({selectedUnits} units)
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-[4px] border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || selectedUnits <= 0}
              className="rounded-[4px] bg-slate-900 hover:bg-slate-800 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-45"
            >
              {saving ? "Processing..." : "Confirm Return"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
