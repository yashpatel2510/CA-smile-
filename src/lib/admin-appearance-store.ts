import fs from "fs";
import path from "path";
import prisma from "@/lib/prisma";
import {
  AdminAppearanceConfig,
  DEFAULT_ADMIN_APPEARANCE,
} from "@/types/admin-appearance";

const APPEARANCE_FILE_PATH = path.join(
  process.cwd(),
  "src",
  "data",
  "admin-appearance.json"
);

declare global {
  // eslint-disable-next-line no-var
  var __adminAppearanceCache: AdminAppearanceConfig | undefined;
}

function normalizeAppearance(raw: any): AdminAppearanceConfig {
  return {
    ...DEFAULT_ADMIN_APPEARANCE,
    ...(raw && typeof raw === "object" ? raw : {}),
  };
}

export async function getAdminAppearance(): Promise<AdminAppearanceConfig> {
  try {
    const record = await prisma.clinicMedia.findUnique({
      where: { key: "admin_appearance_config" },
      select: { data: true },
    });
    if (record?.data) {
      const parsed = JSON.parse(record.data);
      const normalized = normalizeAppearance(parsed);
      global.__adminAppearanceCache = normalized;
      return normalized;
    }
  } catch (err) {
    console.warn("Admin appearance DB read warning:", err);
  }

  try {
    if (fs.existsSync(APPEARANCE_FILE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(APPEARANCE_FILE_PATH, "utf-8"));
      const normalized = normalizeAppearance(parsed);
      global.__adminAppearanceCache = normalized;
      return normalized;
    }
  } catch (err) {
    console.warn("Admin appearance file read warning:", err);
  }

  if (global.__adminAppearanceCache) {
    return global.__adminAppearanceCache;
  }

  return DEFAULT_ADMIN_APPEARANCE;
}

export async function saveAdminAppearance(
  updates: Partial<AdminAppearanceConfig>
): Promise<AdminAppearanceConfig> {
  const current = await getAdminAppearance();
  const next = normalizeAppearance({ ...current, ...updates });
  global.__adminAppearanceCache = next;

  try {
    const serialized = JSON.stringify(next);
    await prisma.clinicMedia.upsert({
      where: { key: "admin_appearance_config" },
      update: {
        data: serialized,
        mimeType: "application/json",
        size: Buffer.byteLength(serialized, "utf-8"),
      },
      create: {
        key: "admin_appearance_config",
        data: serialized,
        mimeType: "application/json",
        size: Buffer.byteLength(serialized, "utf-8"),
      },
    });
  } catch (err) {
    console.warn("Admin appearance DB save warning:", err);
  }

  try {
    const dir = path.dirname(APPEARANCE_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(APPEARANCE_FILE_PATH, JSON.stringify(next, null, 2), "utf-8");
  } catch (err) {
    console.warn("Admin appearance file save warning:", err);
  }

  return next;
}
