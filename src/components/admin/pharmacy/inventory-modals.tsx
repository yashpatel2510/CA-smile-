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

const INPUT_CLASS =
  "w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs text-zinc-900 dark:text-zinc-100 focus:border-zinc-900 dark:focus:border-zinc-400 focus:outline-none";

function useEscClose(active: boolean, onClose: () => void) {
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, onClose]);
}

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

  useEscClose(Boolean(medicine), onClose);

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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-zinc-950/50 p-0 sm:p-4 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stock-adjust-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-lg rounded-t-[8px] sm:rounded-[6px] bg-white dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden max-h-[92dvh] flex flex-col"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 px-4 py-3 shrink-0">
          <div className="min-w-0">
            <h3
              id="stock-adjust-title"
              className="text-sm font-semibold text-zinc-950 dark:text-zinc-100 truncate"
            >
              Adjust Stock — {medicine.name}
            </h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Current on hand:{" "}
              <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                {currentStock}
              </span>{" "}
              ({medicine.form})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close stock modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-500 hover:text-zinc-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 overflow-y-auto overscroll-contain">
          {/* Action Type Selector */}
          <div className="grid grid-cols-3 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 divide-x divide-zinc-200 dark:divide-zinc-800 overflow-hidden">
            <button
              type="button"
              onClick={() => setActionTab("PURCHASE")}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium transition-colors ${
                actionTab === "PURCHASE"
                  ? "bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                  : "text-zinc-600 dark:text-zinc-400 hover:bg-white dark:hover:bg-zinc-800"
              }`}
            >
              <PackagePlus className="h-3.5 w-3.5" />
              <span>Restock</span>
            </button>
            <button
              type="button"
              onClick={() => setActionTab("DAMAGE")}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium transition-colors ${
                actionTab === "DAMAGE"
                  ? "bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                  : "text-zinc-600 dark:text-zinc-400 hover:bg-white dark:hover:bg-zinc-800"
              }`}
            >
              <PackageMinus className="h-3.5 w-3.5" />
              <span>Write-off</span>
            </button>
            <button
              type="button"
              onClick={() => setActionTab("SET")}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium transition-colors ${
                actionTab === "SET"
                  ? "bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                  : "text-zinc-600 dark:text-zinc-400 hover:bg-white dark:hover:bg-zinc-800"
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>Set exact</span>
            </button>
          </div>

          {/* Active Batches (FEFO Order) */}
          {fefoBatches.length > 0 && (
            <div className="rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950/30 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                <span>FEFO batch queue ({fefoBatches.length})</span>
                {actionTab !== "PURCHASE" && (
                  <span className="text-[11px] text-zinc-600 dark:text-zinc-300">
                    Click batch to target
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
                      className={`w-full flex items-center justify-between gap-2 rounded-[4px] border px-2.5 py-1.5 text-left text-[11px] transition ${
                        actionTab !== "PURCHASE" && isSelected
                          ? "border-zinc-950 bg-zinc-950 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950"
                          : "border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 text-zinc-800 dark:text-zinc-200"
                      }`}
                    >
                      <span className="font-mono font-medium truncate">
                        {idx === 0 && b.qty > 0 ? "#1 " : ""}
                        {b.batchNumber}
                      </span>
                      <div className="flex items-center gap-2 shrink-0 tabular-nums">
                        <span
                          className={`rounded-[3px] px-1.5 py-0.5 text-[11px] font-medium ${
                            exp.status === "expired"
                              ? "bg-rose-100 text-rose-800"
                              : exp.status === "expiring_30" || exp.status === "expiring_90"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-zinc-200/70 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
                          }`}
                        >
                          {b.expiryDate || "No expiry"}
                        </span>
                        <span className="font-mono font-semibold">Qty {b.qty}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity & Strip Converter */}
          <div className="rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                {actionTab === "SET"
                  ? "Physical count (units)"
                  : actionTab === "DAMAGE"
                  ? "Write-off quantity"
                  : "Received quantity"}
              </label>

              {actionTab !== "SET" && packSize > 1 && (
                <div className="inline-flex rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 divide-x divide-zinc-200 dark:divide-zinc-700 overflow-hidden text-[11px] font-medium">
                  <button
                    type="button"
                    onClick={() => setInputMode("packs")}
                    className={`px-2 py-1 ${
                      inputMode === "packs"
                        ? "bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                        : "text-zinc-600 dark:text-zinc-400"
                    }`}
                  >
                    {packLabel}s (&times;{packSize})
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode("units")}
                    className={`px-2 py-1 ${
                      inputMode === "units"
                        ? "bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                        : "text-zinc-600 dark:text-zinc-400"
                    }`}
                  >
                    Loose units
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
                className="w-28 h-9 rounded-[4px] border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 text-sm font-mono font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums focus:border-zinc-900 focus:outline-none"
              />
              <div className="text-xs text-zinc-600 dark:text-zinc-400">
                {actionTab !== "SET" && inputMode === "packs" && packSize > 1 && (
                  <div className="font-mono text-[11px] text-zinc-500">
                    {rawNum} {packLabel}(s) = {computedUnits} units
                  </div>
                )}
                <div>
                  Resulting stock:{" "}
                  <span className="font-mono font-semibold text-zinc-950 dark:text-zinc-100 text-sm tabular-nums">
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
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Batch number
                </label>
                <input
                  type="text"
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  placeholder={medicine.batchNumber || "e.g. BATCH-26A"}
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Expiry (YYYY-MM)
                </label>
                <input
                  type="text"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  placeholder="2028-06"
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Cost per unit ({currencyLabel.trim()})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={unitCost}
                  onChange={(e) => setUnitCost(e.target.value)}
                  placeholder="0.00"
                  className={`${INPUT_CLASS} font-mono`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Supplier
                </label>
                <input
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="e.g. Apollo Wholesale"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              Note or invoice reference
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                actionTab === "DAMAGE"
                  ? "e.g. Expired batch write-off"
                  : actionTab === "SET"
                  ? "e.g. Monthly stock audit"
                  : "e.g. Distributor bill #INV-882"
              }
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 px-4 py-3 flex justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:border-zinc-400"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || (actionTab !== "SET" && computedUnits <= 0)}
            className="rounded-[4px] bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950 px-4 py-2 text-xs font-medium text-white disabled:opacity-45"
          >
            {saving ? "Saving..." : "Update stock"}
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

  useEscClose(open, onClose);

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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-zinc-950/50 p-0 sm:p-4 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reorder-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-2xl rounded-t-[8px] sm:rounded-[6px] bg-white dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden max-h-[92dvh] flex flex-col">
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 px-4 py-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <PackageCheck className="h-4 w-4 text-zinc-700 dark:text-zinc-300 shrink-0" />
            <div className="min-w-0">
              <h3
                id="reorder-modal-title"
                className="text-sm font-semibold text-zinc-950 dark:text-zinc-100 truncate"
              >
                Reorder Purchase List ({suggestions.length})
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Review low-stock quantities and send purchase order via WhatsApp
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reorder modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-500"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-2 overflow-y-auto overscroll-contain">
          {suggestions.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
              All catalog items are above their reorder threshold.
            </div>
          ) : (
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800 rounded-[4px] border border-zinc-200 dark:border-zinc-800">
              {suggestions.map((item) => {
                const orderQty = orderMap[item.medicineId] ?? item.suggestedOrderUnits;
                return (
                  <div
                    key={item.medicineId}
                    className="p-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 bg-white dark:bg-zinc-950/30"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {item.name}{" "}
                        <span className="font-normal text-zinc-500">({item.form})</span>
                      </div>
                      <div className="text-[11px] text-zinc-500 flex flex-wrap gap-2 mt-0.5">
                        <span className="inline-flex items-center gap-1 text-rose-600 font-medium">
                          <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                          {item.stockQty} left / min {item.lowStockThreshold}
                        </span>
                        {item.supplierName && <span>Supplier: {item.supplierName}</span>}
                        {item.packSize > 1 && (
                          <span>
                            1 {item.packLabel} = {item.packSize} units
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-zinc-500">Order</span>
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
                        className="w-20 h-8 rounded-[4px] border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 text-right font-mono text-xs font-semibold tabular-nums"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="text-xs text-zinc-600 dark:text-zinc-400">
            {estTotal > 0 ? (
              <span>
                Est. cost:{" "}
                <strong className="font-mono font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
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
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:border-zinc-400 disabled:opacity-45"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <ClipboardCopy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? "Copied" : "Copy list"}</span>
            </button>
            <button
              type="button"
              disabled={activeItems.length === 0}
              onClick={handleSendWhatsApp}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950 px-3.5 py-2 text-xs font-medium text-white disabled:opacity-45"
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-400 dark:text-emerald-600" />
              <span>Send via WhatsApp</span>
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

const MOVEMENT_LABELS: Record<PharmacyStockMovementType, string> = {
  PURCHASE: "Purchase",
  RETURN: "Return",
  SALE: "Sale",
  DAMAGE: "Write-off",
  ADJUSTMENT: "Adjust",
};

const MOVEMENT_DOT: Record<PharmacyStockMovementType, string> = {
  PURCHASE: "bg-emerald-500",
  RETURN: "bg-sky-500",
  SALE: "bg-zinc-400",
  DAMAGE: "bg-rose-500",
  ADJUSTMENT: "bg-amber-500",
};

export function StockLedgerModal({ open, movements, onClose }: StockLedgerModalProps) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | PharmacyStockMovementType>("ALL");

  useEscClose(open, onClose);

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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-zinc-950/50 p-0 sm:p-4 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stock-ledger-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-3xl rounded-t-[8px] sm:rounded-[6px] bg-white dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden max-h-[92dvh] flex flex-col">
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 px-4 py-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <History className="h-4 w-4 text-zinc-700 dark:text-zinc-300 shrink-0" />
            <div className="min-w-0">
              <h3
                id="stock-ledger-title"
                className="text-sm font-semibold text-zinc-950 dark:text-zinc-100 truncate"
              >
                Stock Ledger ({movements.length})
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Audit log of purchases, billed dispenses, write-offs &amp; returns
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close stock ledger"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-500"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 space-y-2.5 shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by medicine, invoice #, supplier, or note..."
              className="w-full h-9 rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950 pl-8 pr-3 text-xs text-zinc-900 dark:text-zinc-100 focus:border-zinc-900 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {(["ALL", "PURCHASE", "SALE", "RETURN", "DAMAGE", "ADJUSTMENT"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`rounded-[4px] px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                  typeFilter === t
                    ? "bg-zinc-950 text-white border-zinc-950 dark:bg-zinc-100 dark:text-zinc-950"
                    : "bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800 hover:border-zinc-400"
                }`}
              >
                {t === "ALL" ? "All" : MOVEMENT_LABELS[t]}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 overflow-y-auto overscroll-contain space-y-2">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-400">
              No stock movement entries found yet.
            </div>
          ) : (
            <>
              {/* Mobile cards */}
              <div className="md:hidden divide-y divide-zinc-200 dark:divide-zinc-800 rounded-[4px] border border-zinc-200 dark:border-zinc-800">
                {filtered.slice(0, 120).map((mov) => (
                  <div key={mov.id} className="p-3 space-y-1 bg-white dark:bg-zinc-950/30">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {mov.medicineName}
                      </div>
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          mov.deltaQty >= 0 ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        {mov.deltaQty >= 0 ? `+${mov.deltaQty}` : mov.deltaQty}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-zinc-500">
                      <span className="inline-flex items-center gap-1.5 font-medium text-zinc-700 dark:text-zinc-300">
                        <span className={`h-1.5 w-1.5 rounded-full ${MOVEMENT_DOT[mov.type]}`} />
                        {MOVEMENT_LABELS[mov.type]}
                      </span>
                      <span className="font-mono tabular-nums">Bal {mov.balanceAfter}</span>
                      <span>{new Date(mov.createdAt).toLocaleDateString("en-GB")}</span>
                    </div>
                    {(mov.reference || mov.note || mov.supplierName) && (
                      <div className="text-[11px] text-zinc-500 truncate">
                        {[mov.reference, mov.supplierName, mov.note].filter(Boolean).join(" • ")}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div
                tabIndex={0}
                role="region"
                aria-label="Stock movement history"
                className="hidden md:block rounded-[4px] border border-zinc-200 dark:border-zinc-800 overflow-hidden"
              >
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Medicine</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3 text-right">Change</th>
                      <th className="py-2.5 px-3 text-right">Balance</th>
                      <th className="py-2.5 px-3">Reference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {filtered.slice(0, 150).map((mov) => (
                      <tr key={mov.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                        <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-500 whitespace-nowrap tabular-nums">
                          {new Date(mov.createdAt).toLocaleString("en-GB", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-zinc-900 dark:text-zinc-100">
                          {mov.medicineName}
                          {mov.batchNumber && (
                            <span className="ml-1.5 font-mono text-[10.5px] text-zinc-400">
                              ({mov.batchNumber})
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                            {mov.deltaQty >= 0 ? (
                              <ArrowDownLeft className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <ArrowUpRight className="h-3 w-3 text-zinc-400" />
                            )}
                            {MOVEMENT_LABELS[mov.type]}
                          </span>
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums ${
                            mov.deltaQty >= 0 ? "text-emerald-700" : "text-rose-600"
                          }`}
                        >
                          {mov.deltaQty >= 0 ? `+${mov.deltaQty}` : mov.deltaQty}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-medium text-zinc-700 dark:text-zinc-300 tabular-nums">
                          {mov.balanceAfter}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-zinc-500 max-w-xs truncate">
                          {[mov.reference, mov.supplierName, mov.note].filter(Boolean).join(" • ") ||
                            "—"}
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

  useEscClose(Boolean(invoice), onClose);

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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-zinc-950/50 p-0 sm:p-4 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="return-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-lg rounded-t-[8px] sm:rounded-[6px] bg-white dark:bg-[#121215] border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden max-h-[92dvh] flex flex-col"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 px-4 py-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <RotateCcw className="h-4 w-4 text-zinc-700 dark:text-zinc-300 shrink-0" />
            <div className="min-w-0">
              <h3
                id="return-modal-title"
                className="text-sm font-semibold text-zinc-950 dark:text-zinc-100 truncate"
              >
                Return Items — {invoice.invoiceNumber}
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {invoice.patientName} &bull; Restores returned stock to batch
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close return modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-500"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto overscroll-contain">
          {clinicItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-500">
              This invoice only contains outside pharmacy prescriptions.
            </div>
          ) : (
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800 rounded-[4px] border border-zinc-200 dark:border-zinc-800">
              {clinicItems.map((item) => {
                const alreadyReturned = Math.max(0, Number(item.returnedQty) || 0);
                const maxRet = Math.max(0, (Number(item.qty) || 0) - alreadyReturned);
                const retQty = returnMap[item.id] || 0;
                return (
                  <div
                    key={item.id}
                    className="p-3 flex items-center justify-between gap-2 bg-white dark:bg-zinc-950/30"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        Dispensed: {item.qty}
                        {alreadyReturned > 0 ? ` • Returned: ${alreadyReturned}` : ""}
                        {item.batchNumber ? ` • Batch ${item.batchNumber}` : ""}
                      </div>
                    </div>
                    {maxRet === 0 ? (
                      <span className="rounded-[3px] bg-zinc-100 dark:bg-zinc-800 px-2 py-1 text-[10.5px] font-medium text-zinc-600 dark:text-zinc-400 shrink-0">
                        Returned
                      </span>
                    ) : (
                      <div className="flex items-center gap-1.5 shrink-0">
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
                          className="w-16 h-8 rounded-[4px] border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 text-right font-mono text-xs font-semibold tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setReturnMap((prev) => ({ ...prev, [item.id]: maxRet }))
                          }
                          className="h-8 rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 hover:border-zinc-400"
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
            <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              Reason (optional)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Unopened strips returned"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="text-xs text-zinc-600 dark:text-zinc-400">
            Refund est.:{" "}
            <strong className="font-mono font-semibold text-zinc-950 dark:text-zinc-100 tabular-nums">
              {currencyLabel}
              {Math.min(invoice.grandTotal, estimatedRefund).toFixed(2)}
            </strong>{" "}
            ({selectedUnits} units)
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-[4px] border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || selectedUnits <= 0}
              className="rounded-[4px] bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-950 px-3.5 py-2 text-xs font-medium text-white disabled:opacity-45"
            >
              {saving ? "Processing..." : "Confirm return"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
