import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getPharmacyData, savePharmacyData } from "@/lib/pharmacy/pharmacy-store";
import {
  addBatchStock,
  adjustOrWriteOffBatches,
  deductStockFefo,
  restoreStockToBatches,
  syncMedicineBatchSummary,
} from "@/lib/pharmacy/pharmacy-inventory";
import { getPharmacyItemLineTotal, roundCurrency } from "@/lib/pharmacy/pharmacy-math";
import {
  DEFAULT_PHARMACY_MEDICINES,
  PharmacyInvoice,
  PharmacyMedicine,
  PharmacyRxKit,
  PharmacyStockMovement,
  PharmacyStockMovementType,
} from "@/types/pharmacy";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const data = await getPharmacyData();
    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error("GET /api/pharmacy/pos error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load pharmacy data" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const action = body?.action as string;
    const current = await getPharmacyData();

    switch (action) {
      case "SAVE_SETTINGS": {
        const updated = await savePharmacyData({
          ...current,
          settings: {
            ...current.settings,
            ...(body.settings || {}),
          },
        });
        return NextResponse.json({
          success: true,
          message: "Pharmacy settings updated",
          data: updated,
        });
      }

      case "UPSERT_MEDICINE": {
        const med = body.medicine as PharmacyMedicine;
        if (!med?.name?.trim()) {
          return NextResponse.json(
            { success: false, error: "Medicine name is required" },
            { status: 400 }
          );
        }
        const id = med.id || `med-${Date.now()}`;
        const prevMed = current.medicines.find((m) => m.id === id);
        const normalizedMed: PharmacyMedicine = {
          ...med,
          id,
          name: med.name.trim(),
          genericName: med.genericName || "",
          form: med.form || "1 Tab",
          category: med.category || "General",
          hsnCode: med.hsnCode || "300490",
          batchNumber: med.batchNumber || "",
          expiryDate: med.expiryDate || "",
          mrp: Number(med.mrp) || 0,
          unitPrice: Number(med.unitPrice) || 0,
          costPrice:
            med.costPrice !== undefined ? Math.max(0, Number(med.costPrice) || 0) : prevMed?.costPrice,
          packSize:
            med.packSize !== undefined
              ? Math.max(1, Math.round(Number(med.packSize) || 1))
              : prevMed?.packSize || 1,
          packLabel: med.packLabel !== undefined ? med.packLabel : prevMed?.packLabel || "Unit",
          supplierName:
            med.supplierName !== undefined ? med.supplierName : prevMed?.supplierName || "",
          reorderQty:
            med.reorderQty !== undefined ? Math.max(0, Number(med.reorderQty) || 0) : prevMed?.reorderQty,
          gstRate: Number(med.gstRate) || 0,
          stockQty: Math.max(0, Number(med.stockQty) || 0),
          lowStockThreshold: Math.max(0, Number(med.lowStockThreshold) || 10),
          morn: Boolean(med.morn),
          noon: Boolean(med.noon),
          night: Boolean(med.night),
          specialSchedule: med.specialSchedule || "",
          food: med.food || "After food",
          durationDays: Math.max(1, Number(med.durationDays) || 1),
          instruction: med.instruction || "",
        };

        const exists = Boolean(prevMed);
        let finalMed: PharmacyMedicine = normalizedMed;
        if (prevMed && Array.isArray(prevMed.batches) && prevMed.batches.length > 1) {
          if (normalizedMed.stockQty !== prevMed.stockQty) {
            const { updatedBatches } = adjustOrWriteOffBatches(prevMed, {
              type: "ADJUSTMENT",
              adjustmentMode: "set",
              units: normalizedMed.stockQty,
            });
            finalMed = syncMedicineBatchSummary({
              ...normalizedMed,
              batches: updatedBatches,
            });
          } else {
            finalMed = syncMedicineBatchSummary({
              ...normalizedMed,
              batches: prevMed.batches,
            });
          }
        } else {
          finalMed = syncMedicineBatchSummary({
            ...normalizedMed,
            batches:
              normalizedMed.stockQty > 0 || normalizedMed.batchNumber || normalizedMed.expiryDate
                ? [
                    {
                      id: prevMed?.batches?.[0]?.id || `batch-${id}-init`,
                      batchNumber: normalizedMed.batchNumber || "OPENING",
                      expiryDate: normalizedMed.expiryDate || "",
                      qty: normalizedMed.stockQty,
                      costPrice: normalizedMed.costPrice,
                      mrp: normalizedMed.mrp,
                      supplierName: normalizedMed.supplierName,
                      receivedAt:
                        prevMed?.batches?.[0]?.receivedAt || new Date().toISOString(),
                    },
                  ]
                : [],
          });
        }

        const medicines = exists
          ? current.medicines.map((m) => (m.id === id ? finalMed : m))
          : [finalMed, ...current.medicines];

        const existingMovements = current.stockMovements || [];
        const newMovements: PharmacyStockMovement[] = [];
        if (!exists && finalMed.stockQty > 0) {
          newMovements.push({
            id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            medicineId: id,
            medicineName: finalMed.name,
            type: "PURCHASE",
            deltaQty: finalMed.stockQty,
            balanceAfter: finalMed.stockQty,
            batchNumber: finalMed.batchNumber || undefined,
            expiryDate: finalMed.expiryDate || undefined,
            unitCost: finalMed.costPrice,
            supplierName: finalMed.supplierName || undefined,
            note: "Opening catalog stock",
            createdAt: new Date().toISOString(),
          });
        } else if (prevMed && prevMed.stockQty !== finalMed.stockQty) {
          newMovements.push({
            id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            medicineId: id,
            medicineName: finalMed.name,
            type: "ADJUSTMENT",
            deltaQty: finalMed.stockQty - prevMed.stockQty,
            balanceAfter: finalMed.stockQty,
            batchNumber: finalMed.batchNumber || undefined,
            expiryDate: finalMed.expiryDate || undefined,
            note: "Edited directly in Prices & Stock",
            createdAt: new Date().toISOString(),
          });
        }

        const updated = await savePharmacyData({
          ...current,
          medicines,
          stockMovements: [...newMovements, ...existingMovements].slice(0, 1000),
        });
        return NextResponse.json({
          success: true,
          message: exists ? "Medicine updated" : "Medicine added to catalog",
          data: updated,
        });
      }

      case "ADJUST_STOCK": {
        const medicineId = body.medicineId as string;
        const type = (body.type || "PURCHASE") as PharmacyStockMovementType;
        const adjustmentMode = (body.adjustmentMode || "delta") as "delta" | "set";
        const unitsInput = Math.max(0, Math.round(Number(body.units) || 0));
        const batchId = typeof body.batchId === "string" ? body.batchId : undefined;

        const medIndex = current.medicines.findIndex((m) => m.id === medicineId);
        if (medIndex === -1) {
          return NextResponse.json(
            { success: false, error: "Medicine not found in catalog" },
            { status: 404 }
          );
        }

        const targetMed = syncMedicineBatchSummary(current.medicines[medIndex]);
        const unitCost =
          body.unitCost !== undefined && Number(body.unitCost) > 0
            ? Math.round(Number(body.unitCost) * 100) / 100
            : targetMed.costPrice;
        const supplierName =
          typeof body.supplierName === "string" && body.supplierName.trim()
            ? body.supplierName.trim()
            : targetMed.supplierName;

        let updatedMed: PharmacyMedicine;
        let deltaQty = 0;
        let movementBatch: string | undefined;
        let movementExpiry: string | undefined;

        if (type === "PURCHASE" && adjustmentMode === "delta") {
          const nextBatches = addBatchStock(targetMed, {
            qty: unitsInput,
            batchNumber: body.newBatchNumber,
            expiryDate: body.newExpiryDate,
            costPrice: unitCost,
            mrp: targetMed.mrp,
            supplierName,
          });
          updatedMed = syncMedicineBatchSummary({
            ...targetMed,
            batches: nextBatches,
            costPrice: unitCost,
            supplierName,
          });
          deltaQty = unitsInput;
          movementBatch =
            (typeof body.newBatchNumber === "string" && body.newBatchNumber.trim()) ||
            updatedMed.batchNumber ||
            undefined;
          movementExpiry =
            (typeof body.newExpiryDate === "string" && body.newExpiryDate.trim()) ||
            updatedMed.expiryDate ||
            undefined;
        } else {
          const adj = adjustOrWriteOffBatches(targetMed, {
            batchId,
            type:
              type === "DAMAGE"
                ? "DAMAGE"
                : type === "RETURN"
                ? "RETURN"
                : "ADJUSTMENT",
            adjustmentMode,
            units: unitsInput,
          });
          updatedMed = syncMedicineBatchSummary({
            ...targetMed,
            batches: adj.updatedBatches,
          });
          deltaQty = adj.deltaQty;
          movementBatch = adj.affectedBatchNumber || updatedMed.batchNumber || undefined;
          movementExpiry = adj.affectedExpiry || updatedMed.expiryDate || undefined;
        }

        const medicines = current.medicines.map((m, idx) =>
          idx === medIndex ? updatedMed : m
        );

        const movement: PharmacyStockMovement = {
          id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          medicineId: updatedMed.id,
          medicineName: updatedMed.name,
          type,
          deltaQty,
          balanceAfter: updatedMed.stockQty,
          batchNumber: movementBatch,
          expiryDate: movementExpiry,
          unitCost,
          supplierName: supplierName || undefined,
          note: typeof body.note === "string" ? body.note.trim() || undefined : undefined,
          createdAt: new Date().toISOString(),
        };

        const updated = await savePharmacyData({
          ...current,
          medicines,
          stockMovements: [movement, ...(current.stockMovements || [])].slice(0, 1000),
        });

        return NextResponse.json({
          success: true,
          message: `${updatedMed.name}: stock ${deltaQty >= 0 ? `+${deltaQty}` : deltaQty} (now ${updatedMed.stockQty})`,
          data: updated,
        });
      }

      case "DELETE_MEDICINE": {
        const id = body.id as string;
        if (!id) {
          return NextResponse.json({ success: false, error: "Medicine id required" }, { status: 400 });
        }
        const medicines = current.medicines.filter((m) => m.id !== id);
        const updated = await savePharmacyData({ ...current, medicines });
        return NextResponse.json({
          success: true,
          message: "Medicine deleted",
          data: updated,
        });
      }

      case "RESET_MEDICINES": {
        const updated = await savePharmacyData({
          ...current,
          medicines: DEFAULT_PHARMACY_MEDICINES,
        });
        return NextResponse.json({
          success: true,
          message: "Default dental medicine catalog restored",
          data: updated,
        });
      }

      case "CREATE_INVOICE": {
        const invoiceInput = body.invoice as Omit<PharmacyInvoice, "id" | "invoiceNumber" | "createdAt"> & {
          invoiceNumber?: string;
        };
        if (!invoiceInput || !Array.isArray(invoiceInput.items) || invoiceInput.items.length === 0) {
          return NextResponse.json(
            { success: false, error: "At least one medicine item is required" },
            { status: 400 }
          );
        }

        const seq = current.settings.nextInvoiceNumber || 1001;
        const invoiceNumber =
          invoiceInput.invoiceNumber?.trim() ||
          `${current.settings.invoicePrefix || "CAS-PH-"}${seq}`;

        // Deduct dispensed quantities FEFO across batches (skip Buy Outside items)
        const medsMap = new Map(
          current.medicines.map((m) => [m.id, syncMedicineBatchSummary(m)])
        );
        const saleMovements: PharmacyStockMovement[] = [];

        const enrichedItems = invoiceInput.items.map((item) => {
          if (!item.medicineId || item.buyOutside) {
            return item;
          }
          const med = medsMap.get(item.medicineId);
          if (!med) return item;

          const requestedQty = Math.max(0, Math.round(Number(item.qty) || 0));
          const fefoRes = deductStockFefo(med, requestedQty);
          const nextMed = syncMedicineBatchSummary({
            ...med,
            batches: fefoRes.updatedBatches,
          });
          medsMap.set(med.id, nextMed);

          let runningBal = med.stockQty;
          for (const alloc of fefoRes.allocations) {
            runningBal = Math.max(0, runningBal - alloc.qty);
            saleMovements.push({
              id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              medicineId: med.id,
              medicineName: med.name,
              type: "SALE",
              deltaQty: -alloc.qty,
              balanceAfter: runningBal,
              batchNumber: alloc.batchNumber || undefined,
              expiryDate: alloc.expiryDate || undefined,
              reference: invoiceNumber,
              note: `Patient: ${invoiceInput.patientName || "Walk-in"}`,
              createdAt: new Date().toISOString(),
            });
          }

          const formattedBatch =
            fefoRes.allocations.length > 1
              ? fefoRes.allocations.map((a) => `${a.batchNumber}(${a.qty})`).join(", ")
              : fefoRes.allocations[0]?.batchNumber || item.batchNumber || med.batchNumber;

          return {
            ...item,
            batchNumber: formattedBatch,
            batchAllocations: fefoRes.allocations,
          };
        });

        const newInvoice: PharmacyInvoice = {
          ...invoiceInput,
          items: enrichedItems,
          id: `inv-${Date.now()}`,
          invoiceNumber,
          createdAt: new Date().toISOString(),
        };

        const updatedMedicines = current.medicines.map(
          (med) => medsMap.get(med.id) || med
        );

        const updated = await savePharmacyData({
          ...current,
          settings: {
            ...current.settings,
            nextInvoiceNumber: seq + 1,
          },
          medicines: updatedMedicines,
          invoices: [newInvoice, ...current.invoices].slice(0, 500),
          stockMovements: [...saleMovements, ...(current.stockMovements || [])].slice(0, 1000),
        });

        return NextResponse.json({
          success: true,
          message: `Invoice ${invoiceNumber} generated & stock updated (FEFO)`,
          invoice: newInvoice,
          data: updated,
        });
      }

      case "RETURN_INVOICE_ITEMS": {
        const invoiceId = body.invoiceId as string;
        const returnsInput = Array.isArray(body.returns)
          ? (body.returns as Array<{ itemId: string; qty: number }>)
          : [];
        const reason = typeof body.reason === "string" ? body.reason.trim() : "";

        const invIndex = current.invoices.findIndex((inv) => inv.id === invoiceId);
        if (invIndex === -1) {
          return NextResponse.json(
            { success: false, error: "Invoice not found" },
            { status: 404 }
          );
        }

        const targetInvoice = current.invoices[invIndex];
        const returnQtyMap = new Map<string, number>();
        for (const r of returnsInput) {
          if (r.itemId && Number(r.qty) > 0) {
            returnQtyMap.set(r.itemId, Math.round(Number(r.qty)));
          }
        }

        const medsMap = new Map(
          current.medicines.map((m) => [m.id, syncMedicineBatchSummary(m)])
        );
        const returnMovements: PharmacyStockMovement[] = [];
        let totalReturnedLineValue = 0;
        let totalUnitsReturned = 0;

        const discountRatio =
          targetInvoice.subtotal > 0
            ? Math.max(0, 1 - (targetInvoice.discountAmount || 0) / targetInvoice.subtotal)
            : 1;

        const updatedItems = targetInvoice.items.map((item) => {
          if (item.buyOutside) return item;
          const reqReturn = returnQtyMap.get(item.id) || 0;
          if (reqReturn <= 0) return item;

          const alreadyReturned = Math.max(0, Number(item.returnedQty) || 0);
          const maxReturnable = Math.max(0, (Number(item.qty) || 0) - alreadyReturned);
          const actualReturn = Math.min(maxReturnable, reqReturn);
          if (actualReturn <= 0) return item;

          totalUnitsReturned += actualReturn;
          const itemLineTotal = getPharmacyItemLineTotal(item);
          const perUnitEffective =
            item.qty > 0 ? (itemLineTotal / item.qty) * discountRatio : item.unitPrice;
          totalReturnedLineValue += actualReturn * perUnitEffective;

          if (item.medicineId) {
            const med = medsMap.get(item.medicineId);
            if (med) {
              const nextBatches = restoreStockToBatches(med, actualReturn, item.batchAllocations);
              const nextMed = syncMedicineBatchSummary({ ...med, batches: nextBatches });
              medsMap.set(med.id, nextMed);
              returnMovements.push({
                id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                medicineId: med.id,
                medicineName: med.name,
                type: "RETURN",
                deltaQty: actualReturn,
                balanceAfter: nextMed.stockQty,
                batchNumber: item.batchAllocations?.[0]?.batchNumber || med.batchNumber || undefined,
                expiryDate: med.expiryDate || undefined,
                reference: targetInvoice.invoiceNumber,
                note: reason || `Patient return from ${targetInvoice.invoiceNumber}`,
                createdAt: new Date().toISOString(),
              });
            }
          }

          return {
            ...item,
            returnedQty: alreadyReturned + actualReturn,
          };
        });

        if (totalUnitsReturned <= 0) {
          return NextResponse.json(
            { success: false, error: "Select at least 1 returnable unit" },
            { status: 400 }
          );
        }

        const prevReturnedAmt = Number(targetInvoice.returnedAmount) || 0;
        const nextReturnedAmt = Math.min(
          targetInvoice.grandTotal,
          roundCurrency(prevReturnedAmt + totalReturnedLineValue)
        );

        const updatedInvoice: PharmacyInvoice = {
          ...targetInvoice,
          items: updatedItems,
          returnedAmount: nextReturnedAmt,
          lastReturnedAt: new Date().toISOString(),
          notes: reason
            ? [targetInvoice.notes, `Return (${new Date().toLocaleDateString("en-GB")}): ${reason}`]
                .filter(Boolean)
                .join(" | ")
            : targetInvoice.notes,
        };

        const updatedInvoices = current.invoices.map((inv, idx) =>
          idx === invIndex ? updatedInvoice : inv
        );
        const updatedMedicines = current.medicines.map(
          (med) => medsMap.get(med.id) || med
        );

        const updated = await savePharmacyData({
          ...current,
          medicines: updatedMedicines,
          invoices: updatedInvoices,
          stockMovements: [...returnMovements, ...(current.stockMovements || [])].slice(0, 1000),
        });

        return NextResponse.json({
          success: true,
          message: `Returned ${totalUnitsReturned} unit(s) from ${targetInvoice.invoiceNumber} back into stock`,
          data: updated,
        });
      }

      case "DELETE_INVOICE": {
        const id = body.id as string;
        const restoreStock = Boolean(body.restoreStock);
        const targetInvoice = current.invoices.find((inv) => inv.id === id);
        const invoices = current.invoices.filter((inv) => inv.id !== id);

        const medsMap = new Map(
          current.medicines.map((m) => [m.id, syncMedicineBatchSummary(m)])
        );
        const returnMovements: PharmacyStockMovement[] = [];

        if (restoreStock && targetInvoice) {
          for (const item of targetInvoice.items) {
            if (!item.medicineId || item.buyOutside) continue;
            const unreturnedQty = Math.max(
              0,
              (Number(item.qty) || 0) - (Number(item.returnedQty) || 0)
            );
            if (unreturnedQty <= 0) continue;

            const med = medsMap.get(item.medicineId);
            if (!med) continue;
            const nextBatches = restoreStockToBatches(med, unreturnedQty, item.batchAllocations);
            const nextMed = syncMedicineBatchSummary({ ...med, batches: nextBatches });
            medsMap.set(med.id, nextMed);

            returnMovements.push({
              id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              medicineId: med.id,
              medicineName: med.name,
              type: "RETURN",
              deltaQty: unreturnedQty,
              balanceAfter: nextMed.stockQty,
              batchNumber: item.batchAllocations?.[0]?.batchNumber || med.batchNumber || undefined,
              expiryDate: med.expiryDate || undefined,
              reference: targetInvoice.invoiceNumber,
              note: `Stock restored on deleting ${targetInvoice.invoiceNumber}`,
              createdAt: new Date().toISOString(),
            });
          }
        }

        const updatedMedicines = current.medicines.map(
          (med) => medsMap.get(med.id) || med
        );

        const updated = await savePharmacyData({
          ...current,
          medicines: updatedMedicines,
          invoices,
          stockMovements: [...returnMovements, ...(current.stockMovements || [])].slice(0, 1000),
        });
        return NextResponse.json({
          success: true,
          message:
            restoreStock && returnMovements.length > 0
              ? `Invoice deleted & stock restored for ${returnMovements.length} medicine(s)`
              : "Invoice deleted",
          data: updated,
        });
      }

      case "UPSERT_RX_KIT": {
        const kit = body.kit as PharmacyRxKit;
        if (!kit?.label?.trim()) {
          return NextResponse.json(
            { success: false, error: "Kit name is required" },
            { status: 400 }
          );
        }
        const id = kit.id || `kit-${Date.now()}`;
        const normalizedKit: PharmacyRxKit = {
          id,
          label: kit.label.trim(),
          durationSummary: kit.durationSummary?.trim() || "Next 5 days",
          medicineIds: Array.isArray(kit.medicineIds) ? kit.medicineIds : [],
          careInstructions: kit.careInstructions?.trim() || "",
        };
        const exists = current.rxKits.some((k) => k.id === id);
        const rxKits = exists
          ? current.rxKits.map((k) => (k.id === id ? normalizedKit : k))
          : [...current.rxKits, normalizedKit];
        const updated = await savePharmacyData({ ...current, rxKits });
        return NextResponse.json({
          success: true,
          message: exists ? "Rx Kit updated" : "Rx Kit created",
          data: updated,
        });
      }

      case "DELETE_RX_KIT": {
        const id = body.id as string;
        const rxKits = current.rxKits.filter((k) => k.id !== id);
        const updated = await savePharmacyData({ ...current, rxKits });
        return NextResponse.json({
          success: true,
          message: "Rx Kit deleted",
          data: updated,
        });
      }

      default:
        return NextResponse.json(
          { success: false, error: `Unknown action: ${action}` },
          { status: 400 }
        );
    }
  } catch (error: any) {
    console.error("POST /api/pharmacy/pos error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to process pharmacy action" },
      { status: 500 }
    );
  }
}
