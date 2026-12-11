import fs from "fs";
import path from "path";
import prisma from "@/lib/prisma";
import { getDentalDocumentBranding, saveDentalDocumentBranding } from "@/lib/dental-document-branding-store";
import {
  DEFAULT_PHARMACY_MEDICINES,
  DEFAULT_PHARMACY_RX_KITS,
  DEFAULT_PHARMACY_SETTINGS,
  PharmacyStoreData,
} from "@/types/pharmacy";
import { syncMedicineBatchSummary } from "@/lib/pharmacy/pharmacy-inventory";

const PHARMACY_FILE_PATH = path.join(process.cwd(), "src", "data", "pharmacy-pos-data.json");

declare global {
  // eslint-disable-next-line no-var
  var __pharmacyStoreCache: PharmacyStoreData | undefined;
}

function buildSeededStore(): PharmacyStoreData {
  let docBrand: ReturnType<typeof getDentalDocumentBranding> | null = null;
  try {
    docBrand = getDentalDocumentBranding();
  } catch {
    docBrand = null;
  }

  return {
    settings: {
      ...DEFAULT_PHARMACY_SETTINGS,
      clinicName: docBrand?.master?.clinic_name || DEFAULT_PHARMACY_SETTINGS.clinicName,
      clinicAddress: docBrand?.master?.address || DEFAULT_PHARMACY_SETTINGS.clinicAddress,
      phone: docBrand?.master?.phone || DEFAULT_PHARMACY_SETTINGS.phone,
      whatsappNumber: docBrand?.master?.phone || DEFAULT_PHARMACY_SETTINGS.whatsappNumber,
      logoUrl: docBrand?.master?.logo_url || DEFAULT_PHARMACY_SETTINGS.logoUrl,
      doctorName: docBrand?.master?.doctor_name || DEFAULT_PHARMACY_SETTINGS.doctorName,
      doctorQualification:
        docBrand?.master?.doctor_qualification || DEFAULT_PHARMACY_SETTINGS.doctorQualification,
      doctorRegNo: docBrand?.master?.doctor_reg_no || DEFAULT_PHARMACY_SETTINGS.doctorRegNo,
      headerBgColor: docBrand?.master?.primary_color || DEFAULT_PHARMACY_SETTINGS.headerBgColor,
      footerBannerBgColor:
        docBrand?.master?.primary_color || DEFAULT_PHARMACY_SETTINGS.footerBannerBgColor,
      dotMatrixMode:
        typeof docBrand?.master?.dot_matrix_mode === "boolean"
          ? docBrand.master.dot_matrix_mode
          : DEFAULT_PHARMACY_SETTINGS.dotMatrixMode,
    },
    medicines: DEFAULT_PHARMACY_MEDICINES,
    rxKits: DEFAULT_PHARMACY_RX_KITS,
    invoices: [],
    stockMovements: [],
  };
}

function normalizeStoreData(raw: any): PharmacyStoreData {
  const seed = buildSeededStore();
  const rawKits: typeof DEFAULT_PHARMACY_RX_KITS = Array.isArray(raw?.rxKits)
    ? raw.rxKits.map((k: any) => {
        const defaultMatch = DEFAULT_PHARMACY_RX_KITS.find((d) => d.id === k.id);
        return {
          ...k,
          careInstructions:
            k.careInstructions !== undefined
              ? k.careInstructions
              : defaultMatch?.careInstructions || "",
        };
      })
    : seed.rxKits;

  return {
    settings: {
      ...seed.settings,
      ...(raw?.settings || {}),
    },
    medicines: (Array.isArray(raw?.medicines) ? raw.medicines : seed.medicines).map((m: any) =>
      syncMedicineBatchSummary(m)
    ),
    rxKits: rawKits,
    invoices: Array.isArray(raw?.invoices) ? raw.invoices : [],
    stockMovements: Array.isArray(raw?.stockMovements)
      ? raw.stockMovements.slice(0, 1000)
      : [],
  };
}

export async function getPharmacyData(): Promise<PharmacyStoreData> {
  // 1. Try PostgreSQL first (survives across Vercel serverless instances)
  try {
    const record = await prisma.clinicMedia.findUnique({
      where: { key: "pharmacy_pos_store" },
      select: { data: true },
    });
    if (record?.data) {
      const parsed = JSON.parse(record.data);
      const normalized = normalizeStoreData(parsed);
      global.__pharmacyStoreCache = normalized;
      return normalized;
    }
  } catch (dbErr) {
    console.warn("Pharmacy DB read warning, falling back to local file:", dbErr);
  }

  // 2. Fallback to local JSON file
  try {
    if (fs.existsSync(PHARMACY_FILE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(PHARMACY_FILE_PATH, "utf-8"));
      const normalized = normalizeStoreData(parsed);
      global.__pharmacyStoreCache = normalized;
      return normalized;
    }
  } catch (fsErr) {
    console.warn("Pharmacy local file read warning:", fsErr);
  }

  // 3. Fallback to global cache or seeded defaults
  if (global.__pharmacyStoreCache) {
    return global.__pharmacyStoreCache;
  }

  const seeded = buildSeededStore();
  await savePharmacyData(seeded);
  return seeded;
}

export async function savePharmacyData(data: PharmacyStoreData): Promise<PharmacyStoreData> {
  const normalized = normalizeStoreData(data);
  global.__pharmacyStoreCache = normalized;

  // Keep Document Branding dot_matrix_mode in sync
  try {
    const currentDoc = getDentalDocumentBranding();
    if (currentDoc?.master && currentDoc.master.dot_matrix_mode !== normalized.settings.dotMatrixMode) {
      saveDentalDocumentBranding({
        ...currentDoc,
        master: {
          ...currentDoc.master,
          dot_matrix_mode: normalized.settings.dotMatrixMode,
        },
      });
    }
  } catch {
    // non-fatal
  }

  // 1. Persist to PostgreSQL ClinicMedia ("pharmacy_pos_store")
  try {
    const serialized = JSON.stringify(normalized);
    await prisma.clinicMedia.upsert({
      where: { key: "pharmacy_pos_store" },
      update: {
        data: serialized,
        mimeType: "application/json",
        size: Buffer.byteLength(serialized, "utf-8"),
      },
      create: {
        key: "pharmacy_pos_store",
        data: serialized,
        mimeType: "application/json",
        size: Buffer.byteLength(serialized, "utf-8"),
      },
    });
  } catch (dbErr) {
    console.warn("Pharmacy DB save warning:", dbErr);
  }

  // 2. Mirror to local JSON file (best-effort for local dev)
  try {
    const dir = path.dirname(PHARMACY_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(PHARMACY_FILE_PATH, JSON.stringify(normalized, null, 2), "utf-8");
  } catch (fsErr) {
    console.warn("Pharmacy local file write warning:", fsErr);
  }

  return normalized;
}
