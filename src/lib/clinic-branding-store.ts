import fs from "fs";
import path from "path";
import { ClinicBrandConfig, DEFAULT_CLINIC_BRANDING } from "@/types/branding";

const CONFIG_FILE_PATH = path.join(
  process.cwd(),
  "src",
  "data",
  "clinic-branding-config.json"
);

// Global in-memory cache to ensure state is shared across hot-reloads
declare global {
  // eslint-disable-next-line no-var
  var __clinicBrandingCache: ClinicBrandConfig | undefined;
  // eslint-disable-next-line no-var
  var __publicImagesSet: Set<string> | undefined;
}

function getPublicImagesSet(): Set<string> {
  if (!global.__publicImagesSet) {
    try {
      const dir = path.join(process.cwd(), "public", "images");
      if (fs.existsSync(dir)) {
        global.__publicImagesSet = new Set(fs.readdirSync(dir));
      } else {
        global.__publicImagesSet = new Set();
      }
    } catch {
      global.__publicImagesSet = new Set();
    }
  }
  return global.__publicImagesSet;
}

export function resolveStaticMediaUrl(url?: string): string {
  if (!url || typeof url !== "string") return "";
  if (!url.startsWith("/api/media/")) return url;
  const key = path.basename(url.slice("/api/media/".length));
  if (key && getPublicImagesSet().has(key)) {
    return `/images/${key}`;
  }
  return url;
}

export function resolveBrandingMediaUrls(cfg: ClinicBrandConfig): ClinicBrandConfig {
  return {
    ...cfg,
    mapCardImage: cfg.mapCardImage ? resolveStaticMediaUrl(cfg.mapCardImage) : cfg.mapCardImage,
    logo: cfg.logo
      ? { ...cfg.logo, imageUrl: cfg.logo.imageUrl ? resolveStaticMediaUrl(cfg.logo.imageUrl) : cfg.logo.imageUrl }
      : cfg.logo,
    hero: cfg.hero
      ? {
          ...cfg.hero,
          imageUrl: cfg.hero.imageUrl ? resolveStaticMediaUrl(cfg.hero.imageUrl) : cfg.hero.imageUrl,
          mobileImageUrl: cfg.hero.mobileImageUrl
            ? resolveStaticMediaUrl(cfg.hero.mobileImageUrl)
            : cfg.hero.mobileImageUrl,
          doctorBoxPhotoUrl: cfg.hero.doctorBoxPhotoUrl
            ? resolveStaticMediaUrl(cfg.hero.doctorBoxPhotoUrl)
            : cfg.hero.doctorBoxPhotoUrl,
        }
      : cfg.hero,
    doctorIntroSection: cfg.doctorIntroSection
      ? {
          ...cfg.doctorIntroSection,
          photoUrl: cfg.doctorIntroSection.photoUrl
            ? resolveStaticMediaUrl(cfg.doctorIntroSection.photoUrl)
            : cfg.doctorIntroSection.photoUrl,
        }
      : cfg.doctorIntroSection,
    whyTrustUsSection: cfg.whyTrustUsSection
      ? {
          ...cfg.whyTrustUsSection,
          backgroundImageUrl: cfg.whyTrustUsSection.backgroundImageUrl
            ? resolveStaticMediaUrl(cfg.whyTrustUsSection.backgroundImageUrl)
            : cfg.whyTrustUsSection.backgroundImageUrl,
        }
      : cfg.whyTrustUsSection,
    gallery: cfg.gallery
      ? {
          ...cfg.gallery,
          centerLogoUrl: cfg.gallery.centerLogoUrl
            ? resolveStaticMediaUrl(cfg.gallery.centerLogoUrl)
            : cfg.gallery.centerLogoUrl,
          photos: Array.isArray(cfg.gallery.photos)
            ? cfg.gallery.photos.map((p) => ({
                ...p,
                src: p?.src ? resolveStaticMediaUrl(p.src) : p?.src,
              }))
            : cfg.gallery.photos,
        }
      : cfg.gallery,
  };
}

/**
 * Loads the active clinic branding configuration.
 */
export function getClinicBrandingConfig(): ClinicBrandConfig {
  try {
    if (fs.existsSync(CONFIG_FILE_PATH)) {
      const fileData = fs.readFileSync(CONFIG_FILE_PATH, "utf-8");
      const parsed = JSON.parse(fileData);
      const loadedConfig: ClinicBrandConfig = {
        ...DEFAULT_CLINIC_BRANDING,
        ...parsed,
        logo: {
          ...DEFAULT_CLINIC_BRANDING.logo,
          ...(parsed.logo || {}),
        },
        hero: {
          ...DEFAULT_CLINIC_BRANDING.hero!,
          ...(parsed.hero || {}),
        },
        aboutSection: {
          ...DEFAULT_CLINIC_BRANDING.aboutSection!,
          ...(parsed.aboutSection || {}),
        },
        gallery: {
          ...DEFAULT_CLINIC_BRANDING.gallery!,
          ...(parsed.gallery || {}),
          photos: Array.isArray(parsed.gallery?.photos) && parsed.gallery.photos.length > 0
            ? parsed.gallery.photos
            : DEFAULT_CLINIC_BRANDING.gallery!.photos,
        },
        doctorIntroSection: {
          ...DEFAULT_CLINIC_BRANDING.doctorIntroSection!,
          ...(parsed.doctorIntroSection || {}),
          specialities:
            Array.isArray(parsed.doctorIntroSection?.specialities) &&
            parsed.doctorIntroSection.specialities.length > 0
              ? parsed.doctorIntroSection.specialities
              : DEFAULT_CLINIC_BRANDING.doctorIntroSection!.specialities,
        },
        whyTrustUsSection: {
          ...DEFAULT_CLINIC_BRANDING.whyTrustUsSection!,
          ...(parsed.whyTrustUsSection || {}),
          features:
            Array.isArray(parsed.whyTrustUsSection?.features) &&
            parsed.whyTrustUsSection.features.length > 0
              ? parsed.whyTrustUsSection.features
              : DEFAULT_CLINIC_BRANDING.whyTrustUsSection!.features,
        },
      };
      const resolvedConfig = resolveBrandingMediaUrls(loadedConfig);
      global.__clinicBrandingCache = resolvedConfig;
      return resolvedConfig;
    }
  } catch (error) {
    console.warn(
      "Could not read clinic branding config file, using defaults:",
      error
    );
  }

  if (global.__clinicBrandingCache) {
    return global.__clinicBrandingCache;
  }

  global.__clinicBrandingCache = DEFAULT_CLINIC_BRANDING;
  return DEFAULT_CLINIC_BRANDING;
}

function persistBase64Image(dataUri?: string, prefix = "branding"): string | undefined {
  if (!dataUri || !dataUri.startsWith("data:image/")) return dataUri;
  try {
    const matches = dataUri.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
    if (!matches) return dataUri;
    const ext = matches[1].replace("+xml", "") || "png";
    const buffer = Buffer.from(matches[2], "base64");
    const uploadDir = path.join(process.cwd(), "public", "images");
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    const fileName = `${prefix}-${Date.now()}.${ext}`;
    const filePath = path.join(uploadDir, fileName);
    fs.writeFileSync(filePath, buffer);
    return `/images/${fileName}`;
  } catch (err) {
    console.error("Failed to persist base64 branding image:", err);
    return dataUri;
  }
}

/**
 * Updates the clinic branding configuration and persists it to disk.
 */
export function updateClinicBrandingConfig(
  newConfig: Partial<ClinicBrandConfig>
): ClinicBrandConfig {
  const current = getClinicBrandingConfig();

  // Ensure base64 images are persisted to disk to prevent JSON bloat
  const incomingHero = { ...(newConfig.hero || {}) } as Record<string, any>;
  if (incomingHero.imageUrl && typeof incomingHero.imageUrl === "string" && incomingHero.imageUrl.startsWith("data:image/")) {
    incomingHero.imageUrl = persistBase64Image(incomingHero.imageUrl, "hero-desktop");
  }
  if (incomingHero.mobileImageUrl && typeof incomingHero.mobileImageUrl === "string" && incomingHero.mobileImageUrl.startsWith("data:image/")) {
    incomingHero.mobileImageUrl = persistBase64Image(incomingHero.mobileImageUrl, "hero-mobile");
  }

  const incomingLogo = { ...(newConfig.logo || {}) } as Record<string, any>;
  if (incomingLogo.imageUrl && typeof incomingLogo.imageUrl === "string" && incomingLogo.imageUrl.startsWith("data:image/")) {
    incomingLogo.imageUrl = persistBase64Image(incomingLogo.imageUrl, "clinic-logo") || "";
  }

  const incomingGallery = { ...(newConfig.gallery || {}) } as Record<string, any>;
  if (
    incomingGallery.centerLogoUrl &&
    typeof incomingGallery.centerLogoUrl === "string" &&
    incomingGallery.centerLogoUrl.startsWith("data:image/")
  ) {
    incomingGallery.centerLogoUrl =
      persistBase64Image(incomingGallery.centerLogoUrl, "gallery-logo") || "";
  }
  if (Array.isArray(incomingGallery.photos)) {
    incomingGallery.photos = incomingGallery.photos.map((photo: any, idx: number) => {
      if (photo && photo.src && typeof photo.src === "string" && photo.src.startsWith("data:image/")) {
        const persisted = persistBase64Image(photo.src, `polaroid-${idx + 1}`);
        return { ...photo, src: persisted || photo.src };
      }
      return photo;
    });
  }

  const incomingDoctorIntro = { ...(newConfig.doctorIntroSection || {}) } as Record<string, any>;
  if (
    incomingDoctorIntro.photoUrl &&
    typeof incomingDoctorIntro.photoUrl === "string" &&
    incomingDoctorIntro.photoUrl.startsWith("data:image/")
  ) {
    incomingDoctorIntro.photoUrl =
      persistBase64Image(incomingDoctorIntro.photoUrl, "doctor-intro-portrait") || "";
  }

  const incomingWhyTrustUs = { ...(newConfig.whyTrustUsSection || {}) } as Record<string, any>;
  if (
    incomingWhyTrustUs.backgroundImageUrl &&
    typeof incomingWhyTrustUs.backgroundImageUrl === "string" &&
    incomingWhyTrustUs.backgroundImageUrl.startsWith("data:image/")
  ) {
    incomingWhyTrustUs.backgroundImageUrl =
      persistBase64Image(incomingWhyTrustUs.backgroundImageUrl, "why-trust-us-bg") || "";
  }

  const updated: ClinicBrandConfig = {
    ...current,
    ...newConfig,
    logo: {
      ...current.logo,
      ...incomingLogo,
    },
    hero: {
      ...(current.hero || DEFAULT_CLINIC_BRANDING.hero!),
      ...incomingHero,
    },
    aboutSection: {
      ...(current.aboutSection || DEFAULT_CLINIC_BRANDING.aboutSection!),
      ...(newConfig.aboutSection || {}),
    },
    gallery: {
      ...(current.gallery || DEFAULT_CLINIC_BRANDING.gallery!),
      ...incomingGallery,
      photos: Array.isArray(incomingGallery.photos)
        ? incomingGallery.photos
        : (current.gallery?.photos || DEFAULT_CLINIC_BRANDING.gallery!.photos),
    },
    doctorIntroSection: {
      ...(current.doctorIntroSection || DEFAULT_CLINIC_BRANDING.doctorIntroSection!),
      ...incomingDoctorIntro,
      specialities: Array.isArray(incomingDoctorIntro.specialities)
        ? incomingDoctorIntro.specialities
        : (current.doctorIntroSection?.specialities || DEFAULT_CLINIC_BRANDING.doctorIntroSection!.specialities),
    },
    whyTrustUsSection: {
      ...(current.whyTrustUsSection || DEFAULT_CLINIC_BRANDING.whyTrustUsSection!),
      ...incomingWhyTrustUs,
      features: Array.isArray(incomingWhyTrustUs.features)
        ? incomingWhyTrustUs.features
        : (current.whyTrustUsSection?.features || DEFAULT_CLINIC_BRANDING.whyTrustUsSection!.features),
    },
  };

  global.__clinicBrandingCache = updated;

  try {
    const dir = path.dirname(CONFIG_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(
      CONFIG_FILE_PATH,
      JSON.stringify(updated, null, 2),
      "utf-8"
    );
  } catch (error) {
    console.error("Failed to write clinic branding config to disk:", error);
  }

  return updated;
}

/**
 * Resets clinic branding configuration to default factory baseline.
 */
export function resetClinicBrandingConfig(): ClinicBrandConfig {
  return updateClinicBrandingConfig(DEFAULT_CLINIC_BRANDING);
}
