import type { PharmacyMedicine, PharmacyMedicineBatch } from "@/types/pharmacy";

export type ExpiryStatusKind = "expired" | "expiring_30" | "expiring_90" | "ok" | "none";

export interface ExpiryStatusInfo {
  status: ExpiryStatusKind;
  daysLeft: number | null;
  label: string;
}

export function parseExpiryEndMs(expiryDate?: string | null): number | null {
  const raw = (expiryDate || "").trim();
  if (!raw) return null;

  let expEnd: Date | null = null;
  const isoMatch = raw.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/);
  const slashMatch = raw.match(/^(\d{1,2})\/(\d{4})$/);

  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = isoMatch[3] ? Number(isoMatch[3]) : null;
    if (month >= 1 && month <= 12) {
      expEnd =
        day && day >= 1 && day <= 31
          ? new Date(year, month - 1, day, 23, 59, 59, 999)
          : new Date(year, month, 0, 23, 59, 59, 999);
    }
  } else if (slashMatch) {
    const month = Number(slashMatch[1]);
    const year = Number(slashMatch[2]);
    if (month >= 1 && month <= 12) {
      expEnd = new Date(year, month, 0, 23, 59, 59, 999);
    }
  }

  if (!expEnd || Number.isNaN(expEnd.getTime())) return null;
  return expEnd.getTime();
}

/**
 * Classifies an expiry string (YYYY-MM or YYYY-MM-DD) relative to referenceDate.
 * YYYY-MM dates are treated as valid through the end of that calendar month.
 */
export function getExpiryStatus(
  expiryDate?: string | null,
  referenceDate: Date = new Date()
): ExpiryStatusInfo {
  const raw = (expiryDate || "").trim();
  if (!raw) {
    return { status: "none", daysLeft: null, label: "No Expiry" };
  }

  const expEndMs = parseExpiryEndMs(raw);
  if (expEndMs === null) {
    return { status: "none", daysLeft: null, label: raw };
  }

  const refStart = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    0,
    0,
    0,
    0
  );

  if (expEndMs < refStart.getTime()) {
    const daysPast = Math.ceil((refStart.getTime() - expEndMs) / 86_400_000);
    return { status: "expired", daysLeft: -daysPast, label: "Expired" };
  }

  const daysLeft = Math.floor((expEndMs - refStart.getTime()) / 86_400_000);
  if (daysLeft <= 30) {
    return { status: "expiring_30", daysLeft, label: `Exp ${daysLeft}d` };
  }
  if (daysLeft <= 90) {
    return { status: "expiring_90", daysLeft, label: `Exp ${daysLeft}d` };
  }
  return { status: "ok", daysLeft, label: raw };
}

/**
 * Normalizes/hydrates medicine batches from either existing `batches[]` or legacy
 * top-level `batchNumber` / `expiryDate` / `stockQty`.
 */
export function normalizeMedicineBatches(med: PharmacyMedicine): PharmacyMedicineBatch[] {
  if (Array.isArray(med.batches) && med.batches.length > 0) {
    return med.batches.map((b, idx) => ({
      id: b.id || `batch-${med.id}-${idx}`,
      batchNumber: (b.batchNumber || "").trim() || "DEFAULT",
      expiryDate: (b.expiryDate || "").trim(),
      qty: Math.max(0, Math.round(Number(b.qty) || 0)),
      costPrice: b.costPrice !== undefined ? Math.max(0, Number(b.costPrice) || 0) : med.costPrice,
      mrp: b.mrp !== undefined ? Math.max(0, Number(b.mrp) || 0) : med.mrp,
      supplierName: b.supplierName ?? med.supplierName,
      receivedAt: b.receivedAt || "2026-01-01T00:00:00.000Z",
    }));
  }

  const qty = Math.max(0, Math.round(Number(med.stockQty) || 0));
  if (qty > 0 || med.batchNumber?.trim() || med.expiryDate?.trim()) {
    return [
      {
        id: `batch-${med.id}-init`,
        batchNumber: (med.batchNumber || "").trim() || "OPENING",
        expiryDate: (med.expiryDate || "").trim(),
        qty,
        costPrice: med.costPrice,
        mrp: med.mrp,
        supplierName: med.supplierName,
        receivedAt: "2026-01-01T00:00:00.000Z",
      },
    ];
  }

  return [];
}

/**
 * Sorts batches in FEFO order:
 * 1) Non-expired dated batches (earliest expiry first)
 * 2) Undated batches
 * 3) Expired batches (oldest first)
 */
export function sortBatchesFefo(
  batches: PharmacyMedicineBatch[],
  referenceDate: Date = new Date()
): PharmacyMedicineBatch[] {
  const refStartMs = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  ).getTime();

  return [...batches].sort((a, b) => {
    const expA = parseExpiryEndMs(a.expiryDate);
    const expB = parseExpiryEndMs(b.expiryDate);

    const bucket = (exp: number | null) => {
      if (exp === null) return 1; // undated after valid dated
      return exp >= refStartMs ? 0 : 2; // non-expired first, expired last
    };

    const ba = bucket(expA);
    const bb = bucket(expB);
    if (ba !== bb) return ba - bb;

    if (expA !== null && expB !== null && expA !== expB) {
      return expA - expB;
    }

    return a.receivedAt.localeCompare(b.receivedAt);
  });
}

/**
 * Keeps top-level `stockQty`, `batchNumber`, and `expiryDate` synced with FEFO active batch.
 */
export function syncMedicineBatchSummary(
  med: PharmacyMedicine,
  referenceDate: Date = new Date()
): PharmacyMedicine {
  const batches = normalizeMedicineBatches(med);
  if (batches.length === 0) {
    return {
      ...med,
      batches: [],
      stockQty: Math.max(0, Math.round(Number(med.stockQty) || 0)),
    };
  }

  const fefo = sortBatchesFefo(batches, referenceDate);
  const totalQty = fefo.reduce((sum, b) => sum + b.qty, 0);
  const primaryActive = fefo.find((b) => b.qty > 0) || fefo[fefo.length - 1];

  return {
    ...med,
    batches: fefo,
    stockQty: totalQty,
    batchNumber: primaryActive?.batchNumber || med.batchNumber || "",
    expiryDate: primaryActive?.expiryDate || med.expiryDate || "",
  };
}

export function addBatchStock(
  existingMed: PharmacyMedicine,
  input: {
    qty: number;
    batchNumber?: string;
    expiryDate?: string;
    costPrice?: number;
    mrp?: number;
    supplierName?: string;
    receivedAt?: string;
  }
): PharmacyMedicineBatch[] {
  const batches = normalizeMedicineBatches(existingMed);
  const addQty = Math.max(0, Math.round(Number(input.qty) || 0));
  if (addQty <= 0) return batches;

  const normalizedBatchNo =
    (input.batchNumber || "").trim() || existingMed.batchNumber?.trim() || `B-${Date.now().toString().slice(-4)}`;
  const normalizedExp =
    (input.expiryDate || "").trim() || existingMed.expiryDate?.trim() || "";

  const existingIdx = batches.findIndex(
    (b) =>
      b.batchNumber.trim().toLowerCase() === normalizedBatchNo.toLowerCase() &&
      b.expiryDate.trim() === normalizedExp
  );

  if (existingIdx !== -1) {
    return batches.map((b, idx) =>
      idx === existingIdx
        ? {
            ...b,
            qty: b.qty + addQty,
            costPrice: input.costPrice !== undefined ? input.costPrice : b.costPrice,
            mrp: input.mrp !== undefined ? input.mrp : b.mrp,
            supplierName: input.supplierName || b.supplierName,
          }
        : b
    );
  }

  const nextBatch: PharmacyMedicineBatch = {
    id: `batch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    batchNumber: normalizedBatchNo,
    expiryDate: normalizedExp,
    qty: addQty,
    costPrice: input.costPrice !== undefined ? input.costPrice : existingMed.costPrice,
    mrp: input.mrp !== undefined ? input.mrp : existingMed.mrp,
    supplierName: input.supplierName || existingMed.supplierName,
    receivedAt: input.receivedAt || new Date().toISOString(),
  };

  return [...batches, nextBatch];
}

export interface BatchAllocation {
  batchId: string;
  batchNumber: string;
  expiryDate?: string;
  qty: number;
}

export function deductStockFefo(
  existingMed: PharmacyMedicine,
  requestedQty: number,
  referenceDate: Date = new Date()
): {
  updatedBatches: PharmacyMedicineBatch[];
  allocations: BatchAllocation[];
  totalDeducted: number;
  remainingShortfall: number;
} {
  let remaining = Math.max(0, Math.round(Number(requestedQty) || 0));
  const sorted = sortBatchesFefo(normalizeMedicineBatches(existingMed), referenceDate);
  const allocations: BatchAllocation[] = [];
  let totalDeducted = 0;

  const updatedBatches = sorted.map((batch) => {
    if (remaining <= 0 || batch.qty <= 0) return batch;
    const take = Math.min(batch.qty, remaining);
    remaining -= take;
    totalDeducted += take;
    allocations.push({
      batchId: batch.id,
      batchNumber: batch.batchNumber,
      expiryDate: batch.expiryDate || undefined,
      qty: take,
    });
    return {
      ...batch,
      qty: batch.qty - take,
    };
  });

  return {
    updatedBatches,
    allocations,
    totalDeducted,
    remainingShortfall: remaining,
  };
}

export function adjustOrWriteOffBatches(
  existingMed: PharmacyMedicine,
  input: {
    batchId?: string;
    type: "DAMAGE" | "ADJUSTMENT" | "RETURN";
    adjustmentMode: "delta" | "set";
    units: number;
  },
  referenceDate: Date = new Date()
): { updatedBatches: PharmacyMedicineBatch[]; deltaQty: number; affectedBatchNumber?: string; affectedExpiry?: string } {
  const batches = sortBatchesFefo(normalizeMedicineBatches(existingMed), referenceDate);
  const units = Math.max(0, Math.round(Number(input.units) || 0));

  if (batches.length === 0) {
    if (input.type === "DAMAGE") {
      return { updatedBatches: [], deltaQty: 0 };
    }
    const created: PharmacyMedicineBatch = {
      id: `batch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      batchNumber: existingMed.batchNumber || "OPENING",
      expiryDate: existingMed.expiryDate || "",
      qty: units,
      costPrice: existingMed.costPrice,
      mrp: existingMed.mrp,
      supplierName: existingMed.supplierName,
      receivedAt: new Date().toISOString(),
    };
    return {
      updatedBatches: [created],
      deltaQty: units,
      affectedBatchNumber: created.batchNumber,
      affectedExpiry: created.expiryDate,
    };
  }

  const prevTotal = batches.reduce((s, b) => s + b.qty, 0);

  if (input.batchId && batches.some((b) => b.id === input.batchId)) {
    const target = batches.find((b) => b.id === input.batchId)!;
    const updatedBatches = batches.map((b) => {
      if (b.id !== input.batchId) return b;
      const next =
        input.adjustmentMode === "set"
          ? units
          : input.type === "DAMAGE"
          ? Math.max(0, b.qty - units)
          : b.qty + units;
      return { ...b, qty: next };
    });
    const nextTotal = updatedBatches.reduce((s, b) => s + b.qty, 0);
    return {
      updatedBatches,
      deltaQty: nextTotal - prevTotal,
      affectedBatchNumber: target.batchNumber,
      affectedExpiry: target.expiryDate,
    };
  }

  if (input.adjustmentMode === "set") {
    const diff = units - prevTotal;
    if (diff === 0) return { updatedBatches: batches, deltaQty: 0 };
    if (diff < 0) {
      const { updatedBatches } = deductStockFefo(
        { ...existingMed, batches },
        Math.abs(diff),
        referenceDate
      );
      return { updatedBatches, deltaQty: diff };
    }
    // Add positive audit difference to primary/newest batch
    const updatedBatches = batches.map((b, idx) =>
      idx === 0 ? { ...b, qty: b.qty + diff } : b
    );
    return {
      updatedBatches,
      deltaQty: diff,
      affectedBatchNumber: updatedBatches[0]?.batchNumber,
      affectedExpiry: updatedBatches[0]?.expiryDate,
    };
  }

  if (input.type === "DAMAGE") {
    const { updatedBatches, totalDeducted, allocations } = deductStockFefo(
      { ...existingMed, batches },
      units,
      referenceDate
    );
    return {
      updatedBatches,
      deltaQty: -totalDeducted,
      affectedBatchNumber: allocations[0]?.batchNumber,
      affectedExpiry: allocations[0]?.expiryDate,
    };
  }

  // Positive RETURN / ADJUSTMENT to primary batch
  const updatedBatches = batches.map((b, idx) =>
    idx === 0 ? { ...b, qty: b.qty + units } : b
  );
  return {
    updatedBatches,
    deltaQty: units,
    affectedBatchNumber: updatedBatches[0]?.batchNumber,
    affectedExpiry: updatedBatches[0]?.expiryDate,
  };
}

export function restoreStockToBatches(
  existingMed: PharmacyMedicine,
  restoreQty: number,
  allocations?: Array<{ batchId?: string; batchNumber: string; expiryDate?: string; qty: number }>,
  referenceDate: Date = new Date()
): PharmacyMedicineBatch[] {
  let remaining = Math.max(0, Math.round(Number(restoreQty) || 0));
  if (remaining <= 0) return normalizeMedicineBatches(existingMed);

  let batches = normalizeMedicineBatches(existingMed);
  if (batches.length === 0) {
    return addBatchStock(existingMed, { qty: remaining });
  }

  if (Array.isArray(allocations) && allocations.length > 0) {
    // Restore proportionally/in-order back into the exact source batches
    for (const alloc of allocations) {
      if (remaining <= 0) break;
      const put = Math.min(remaining, Math.max(0, Number(alloc.qty) || 0));
      if (put <= 0) continue;

      const idx = batches.findIndex(
        (b) =>
          (alloc.batchId && b.id === alloc.batchId) ||
          b.batchNumber.toLowerCase() === alloc.batchNumber.toLowerCase()
      );
      if (idx !== -1) {
        batches = batches.map((b, i) => (i === idx ? { ...b, qty: b.qty + put } : b));
        remaining -= put;
      }
    }
  }

  if (remaining > 0) {
    const fefo = sortBatchesFefo(batches, referenceDate);
    const targetId = fefo[0]?.id;
    batches = batches.map((b) =>
      b.id === targetId ? { ...b, qty: b.qty + remaining } : b
    );
  }

  return batches;
}

export function getMedicineWorstExpiryStatus(
  med: PharmacyMedicine,
  referenceDate: Date = new Date()
): ExpiryStatusInfo {
  const batches = normalizeMedicineBatches(med);
  const activeBatches = batches.filter((b) => b.qty > 0);
  const pool = activeBatches.length > 0 ? activeBatches : batches;

  if (pool.length === 0) {
    return getExpiryStatus(med.expiryDate, referenceDate);
  }

  const priority: Record<ExpiryStatusKind, number> = {
    expired: 4,
    expiring_30: 3,
    expiring_90: 2,
    ok: 1,
    none: 0,
  };

  let worst: ExpiryStatusInfo = { status: "none", daysLeft: null, label: "No Expiry" };
  for (const b of pool) {
    const info = getExpiryStatus(b.expiryDate, referenceDate);
    if (priority[info.status] > priority[worst.status]) {
      worst = info;
    } else if (
      priority[info.status] === priority[worst.status] &&
      info.daysLeft !== null &&
      worst.daysLeft !== null &&
      info.daysLeft < worst.daysLeft
    ) {
      worst = info;
    }
  }
  return worst;
}

export interface InventorySummaryMetrics {
  totalSkus: number;
  totalUnits: number;
  lowStockCount: number;
  outOfStockCount: number;
  expiredCount: number;
  expiringSoonCount: number;
  totalCostValue: number;
  totalRetailValue: number;
}

export function computeInventorySummary(
  medicines: PharmacyMedicine[],
  referenceDate: Date = new Date()
): InventorySummaryMetrics {
  let totalUnits = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let expiredCount = 0;
  let expiringSoonCount = 0;
  let totalCostValue = 0;
  let totalRetailValue = 0;

  for (const med of medicines) {
    const qty = Math.max(0, Number(med.stockQty) || 0);
    const threshold = Math.max(0, Number(med.lowStockThreshold) || 0);
    const price = Math.max(0, Number(med.unitPrice) || 0);
    const cost = Math.max(0, Number(med.costPrice) || 0);

    totalUnits += qty;
    totalRetailValue += qty * price;
    totalCostValue += qty * cost;

    if (qty <= 0) {
      outOfStockCount += 1;
      lowStockCount += 1;
    } else if (qty <= threshold) {
      lowStockCount += 1;
    }

    const exp = getMedicineWorstExpiryStatus(med, referenceDate);
    if (exp.status === "expired") {
      expiredCount += 1;
    } else if (exp.status === "expiring_30" || exp.status === "expiring_90") {
      expiringSoonCount += 1;
    }
  }

  return {
    totalSkus: medicines.length,
    totalUnits,
    lowStockCount,
    outOfStockCount,
    expiredCount,
    expiringSoonCount,
    totalCostValue: Math.round(totalCostValue * 100) / 100,
    totalRetailValue: Math.round(totalRetailValue * 100) / 100,
  };
}

export interface ReorderSuggestionItem {
  medicineId: string;
  name: string;
  form: string;
  stockQty: number;
  lowStockThreshold: number;
  packSize: number;
  packLabel: string;
  supplierName: string;
  suggestedOrderUnits: number;
  estimatedCost: number;
}

export function buildReorderItems(medicines: PharmacyMedicine[]): ReorderSuggestionItem[] {
  return medicines
    .filter((med) => (Number(med.stockQty) || 0) <= (Number(med.lowStockThreshold) || 0))
    .map((med) => {
      const qty = Math.max(0, Number(med.stockQty) || 0);
      const threshold = Math.max(1, Number(med.lowStockThreshold) || 10);
      const packSize = Math.max(1, Number(med.packSize) || 1);
      const packLabel = med.packLabel?.trim() || "Unit";
      const baseTarget =
        Number(med.reorderQty) && Number(med.reorderQty) > 0
          ? Number(med.reorderQty)
          : Math.max(threshold * 2 - qty, 10);
      const suggestedOrderUnits =
        packSize > 1 ? Math.ceil(baseTarget / packSize) * packSize : baseTarget;
      const unitCost = Number(med.costPrice) || 0;

      return {
        medicineId: med.id,
        name: med.name,
        form: med.form,
        stockQty: qty,
        lowStockThreshold: threshold,
        packSize,
        packLabel,
        supplierName: med.supplierName?.trim() || "",
        suggestedOrderUnits,
        estimatedCost: Math.round(suggestedOrderUnits * unitCost * 100) / 100,
      };
    });
}

export function formatReorderWhatsAppMessage(
  clinicName: string,
  items: Array<{
    name: string;
    form: string;
    stockQty: number;
    orderQty: number;
    packSize?: number;
    packLabel?: string;
    supplierName?: string;
  }>
): string {
  const lines = items.map((it, idx) => {
    const packSize = Math.max(1, Number(it.packSize) || 1);
    const packNote =
      packSize > 1
        ? ` (${Math.max(1, Math.round(it.orderQty / packSize))} ${it.packLabel || "Packs"} x ${packSize})`
        : "";
    const supNote = it.supplierName ? ` [${it.supplierName}]` : "";
    return `${idx + 1}. ${it.name} (${it.form}) — Order Qty: ${it.orderQty}${packNote} | Cur Stock: ${it.stockQty}${supNote}`;
  });

  return `*Medicine Reorder Request — ${clinicName}*\n\n${lines.join("\n")}\n\nPlease confirm availability & batch expiry. Thank you!`;
}
