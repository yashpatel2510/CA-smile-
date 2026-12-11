export type AdminColorMode = "dark" | "light";

export type AdminPaletteId =
  | "obsidian-zinc"
  | "teal-clinical"
  | "emerald-vital"
  | "sapphire-pro"
  | "amber-studio"
  | "rose-editorial";

export type AdminDensity = "comfortable" | "compact";

export interface AdminPalettePreset {
  id: AdminPaletteId;
  name: string;
  description: string;
  accentHex: string;
  accentHoverHex: string;
  accentForegroundHex: string;
  badgeBgHex: string;
}

export interface AdminAppearanceConfig {
  colorMode: AdminColorMode;
  paletteId: AdminPaletteId;
  customAccentHex?: string;
  density: AdminDensity;
  showSidebarStatusCard: boolean;
}

export const ADMIN_PALETTE_PRESETS: AdminPalettePreset[] = [
  {
    id: "obsidian-zinc",
    name: "Obsidian Zinc",
    description: "Crisp neutral monochrome matching modern studio dashboards",
    accentHex: "#18181b",
    accentHoverHex: "#27272a",
    accentForegroundHex: "#ffffff",
    badgeBgHex: "#10b981",
  },
  {
    id: "teal-clinical",
    name: "Teal Clinical",
    description: "Dental & medical calm teal accent",
    accentHex: "#0d9488",
    accentHoverHex: "#0f766e",
    accentForegroundHex: "#ffffff",
    badgeBgHex: "#14b8a6",
  },
  {
    id: "emerald-vital",
    name: "Emerald Vital",
    description: "Fresh clinical green accent",
    accentHex: "#10b981",
    accentHoverHex: "#059669",
    accentForegroundHex: "#ffffff",
    badgeBgHex: "#10b981",
  },
  {
    id: "sapphire-pro",
    name: "Sapphire Pro",
    description: "Precision deep blue accent",
    accentHex: "#2563eb",
    accentHoverHex: "#1d4ed8",
    accentForegroundHex: "#ffffff",
    badgeBgHex: "#3b82f6",
  },
  {
    id: "amber-studio",
    name: "Amber Studio",
    description: "Warm gold & dark slate contrast",
    accentHex: "#d97706",
    accentHoverHex: "#b45309",
    accentForegroundHex: "#ffffff",
    badgeBgHex: "#f59e0b",
  },
  {
    id: "rose-editorial",
    name: "Rose Editorial",
    description: "Refined boutique clinic rose accent",
    accentHex: "#e11d48",
    accentHoverHex: "#be123c",
    accentForegroundHex: "#ffffff",
    badgeBgHex: "#f43f5e",
  },
];

export const DEFAULT_ADMIN_APPEARANCE: AdminAppearanceConfig = {
  colorMode: "dark",
  paletteId: "obsidian-zinc",
  customAccentHex: "",
  density: "comfortable",
  showSidebarStatusCard: true,
};
