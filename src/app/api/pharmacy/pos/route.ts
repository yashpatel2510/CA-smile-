import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getPharmacyData, savePharmacyData } from "@/lib/pharmacy/pharmacy-store";
import {
  DEFAULT_PHARMACY_MEDICINES,
  PharmacyInvoice,
  PharmacyMedicine,
  PharmacyRxKit,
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

        const exists = current.medicines.some((m) => m.id === id);
        const medicines = exists
          ? current.medicines.map((m) => (m.id === id ? normalizedMed : m))
          : [normalizedMed, ...current.medicines];

        const updated = await savePharmacyData({ ...current, medicines });
        return NextResponse.json({
          success: true,
          message: exists ? "Medicine updated" : "Medicine added to catalog",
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

        const newInvoice: PharmacyInvoice = {
          ...invoiceInput,
          id: `inv-${Date.now()}`,
          invoiceNumber,
          createdAt: new Date().toISOString(),
        };

        // Deduct dispensed quantities from catalog stock
        const deductionMap = new Map<string, number>();
        for (const item of newInvoice.items) {
          if (item.medicineId) {
            deductionMap.set(
              item.medicineId,
              (deductionMap.get(item.medicineId) || 0) + (Number(item.qty) || 0)
            );
          }
        }

        const updatedMedicines = current.medicines.map((med) => {
          const used = deductionMap.get(med.id) || 0;
          if (!used) return med;
          return {
            ...med,
            stockQty: Math.max(0, med.stockQty - used),
          };
        });

        const updated = await savePharmacyData({
          ...current,
          settings: {
            ...current.settings,
            nextInvoiceNumber: seq + 1,
          },
          medicines: updatedMedicines,
          invoices: [newInvoice, ...current.invoices].slice(0, 500),
        });

        return NextResponse.json({
          success: true,
          message: `Invoice ${invoiceNumber} generated & stock updated`,
          invoice: newInvoice,
          data: updated,
        });
      }

      case "DELETE_INVOICE": {
        const id = body.id as string;
        const invoices = current.invoices.filter((inv) => inv.id !== id);
        const updated = await savePharmacyData({ ...current, invoices });
        return NextResponse.json({
          success: true,
          message: "Invoice deleted",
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
