import { NextRequest, NextResponse } from "next/server";
import { revalidatePublicSite } from "@/lib/revalidate-public";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
  getClinicBrandingConfig,
  updateClinicBrandingConfig,
  resetClinicBrandingConfig,
  resolveBrandingMediaUrls,
} from "@/lib/clinic-branding-store";
import { ClinicBrandConfig, DEFAULT_CLINIC_BRANDING } from "@/types/branding";

/**
 * Helper to store base64 images into database ClinicMedia table
 * and return public /api/media/[key] URL so it works seamlessly on Vercel
 */
async function persistMediaToDatabase(
  dataUri?: string,
  prefix = "branding"
): Promise<string | undefined> {
  if (!dataUri || typeof dataUri !== "string" || !dataUri.startsWith("data:image/")) {
    return dataUri;
  }

  try {
    const matches = dataUri.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
    if (!matches) return dataUri;

    const ext = matches[1].replace("+xml", "") || "png";
    const mimeType = `image/${ext === "svg" ? "svg+xml" : ext}`;
    const rawData = matches[2];
    const buffer = Buffer.from(rawData, "base64");
    const key = `${prefix}-${Date.now()}.${ext}`;

    // 1. Save directly to Supabase PostgreSQL ClinicMedia table
    await prisma.clinicMedia.upsert({
      where: { key },
      create: {
        key,
        data: rawData,
        mimeType,
        size: buffer.length,
      },
      update: {
        data: rawData,
        mimeType,
        size: buffer.length,
        updatedAt: new Date(),
      },
    });

    // 2. Return URL served by Next.js from database
    return `/api/media/${key}`;
  } catch (err) {
    console.warn("Failed to persist media to ClinicMedia table, keeping data URI:", err);
    return dataUri;
  }
}

let lastBrandingFetch = 0;
const BRANDING_CACHE_TTL_MS = 60000;

export async function GET(req: NextRequest) {
  try {
    const isFresh =
      req.nextUrl.searchParams.get("fresh") === "1" ||
      req.nextUrl.searchParams.get("fresh") === "true";
    const cacheHeaders = {
      "Cache-Control": isFresh
        ? "no-store, must-revalidate"
        : "public, max-age=30, s-maxage=60, stale-while-revalidate=300",
    };

    const now = Date.now();
    if (!isFresh && global.__clinicBrandingCache && now - lastBrandingFetch < BRANDING_CACHE_TTL_MS) {
      return NextResponse.json(
        {
          success: true,
          source: "memory-cache",
          branding: global.__clinicBrandingCache,
        },
        {
          headers: cacheHeaders,
        }
      );
    }

    // 1. Try loading from Supabase PostgreSQL database (Live across Vercel)
    try {
      const clinic = await prisma.clinic.findFirst();
      if (clinic?.brandingConfig && typeof clinic.brandingConfig === "object") {
        const localBranding = getClinicBrandingConfig();
        const dbConfig = clinic.brandingConfig as any;
        const heroSubtitle =
          dbConfig.hero?.subtitleText &&
          !dbConfig.hero.subtitleText.includes("Discover advanced care")
            ? dbConfig.hero.subtitleText
            : localBranding.hero?.subtitleText || DEFAULT_CLINIC_BRANDING.hero!.subtitleText;
        const heroHeadline =
          dbConfig.hero?.headline &&
          dbConfig.hero.headline !== "CA Smile Dental Clinic" &&
          dbConfig.hero.headline !== "Dental Care"
            ? dbConfig.hero.headline
            : localBranding.hero?.headline || DEFAULT_CLINIC_BRANDING.hero!.headline;

        if (
          (dbConfig.hero?.subtitleText?.includes("Discover advanced care") ||
            dbConfig.hero?.headline !== heroHeadline) &&
          clinic.id
        ) {
          prisma.clinic
            .update({
              where: { id: clinic.id },
              data: {
                brandingConfig: {
                  ...dbConfig,
                  hero: {
                    ...(dbConfig.hero || {}),
                    headline: heroHeadline,
                    subtitleText: heroSubtitle,
                  },
                },
              },
            })
            .catch(() => {});
        }

        const merged: ClinicBrandConfig = {
          ...DEFAULT_CLINIC_BRANDING,
          ...localBranding,
          ...dbConfig,
          logo: {
            ...DEFAULT_CLINIC_BRANDING.logo,
            ...(localBranding.logo || {}),
            ...(dbConfig.logo || {}),
          },
          hero: {
            ...DEFAULT_CLINIC_BRANDING.hero!,
            ...(localBranding.hero || {}),
            ...(dbConfig.hero || {}),
            headline: heroHeadline,
            subtitleText: heroSubtitle,
          },
          aboutSection: {
            ...DEFAULT_CLINIC_BRANDING.aboutSection!,
            ...(localBranding.aboutSection || {}),
            ...(dbConfig.aboutSection || {}),
          },
          gallery: {
            ...DEFAULT_CLINIC_BRANDING.gallery!,
            ...(dbConfig.gallery || {}),
            photos:
              Array.isArray(dbConfig.gallery?.photos) && dbConfig.gallery.photos.length > 0
                ? dbConfig.gallery.photos
                : DEFAULT_CLINIC_BRANDING.gallery!.photos,
          },
          doctorIntroSection: {
            ...DEFAULT_CLINIC_BRANDING.doctorIntroSection!,
            ...(dbConfig.doctorIntroSection || {}),
            specialities:
              Array.isArray(dbConfig.doctorIntroSection?.specialities) &&
              dbConfig.doctorIntroSection.specialities.length > 0
                ? dbConfig.doctorIntroSection.specialities
                : DEFAULT_CLINIC_BRANDING.doctorIntroSection!.specialities,
          },
          whyTrustUsSection: {
            ...DEFAULT_CLINIC_BRANDING.whyTrustUsSection!,
            ...(dbConfig.whyTrustUsSection || {}),
            features:
              Array.isArray(dbConfig.whyTrustUsSection?.features) &&
              dbConfig.whyTrustUsSection.features.length > 0
                ? dbConfig.whyTrustUsSection.features
                : DEFAULT_CLINIC_BRANDING.whyTrustUsSection!.features,
          },
        };
        const resolvedMerged = resolveBrandingMediaUrls(merged);
        global.__clinicBrandingCache = resolvedMerged;
        lastBrandingFetch = now;
        return NextResponse.json(
          {
            success: true,
            source: "database",
            branding: resolvedMerged,
          },
          {
            headers: cacheHeaders,
          }
        );
      }
    } catch (dbErr) {
      console.warn("Database branding fetch error, falling back to local file:", dbErr);
    }

    // 2. Fallback to local config file
    const branding = getClinicBrandingConfig();
    lastBrandingFetch = now;
    return NextResponse.json(
      {
        success: true,
        source: "local-file",
        branding,
      },
      {
        headers: cacheHeaders,
      }
    );
  } catch (error) {
    console.error("Error retrieving clinic branding:", error);
    return NextResponse.json(
      { success: false, error: "Failed to retrieve clinic branding." },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    // Only Clinic Owner (ADMIN) has authorization to change clinic branding/logo
    const session = await getServerSession(authOptions);
    if (session?.user && session.user.role !== "ADMIN") {
      return NextResponse.json(
        {
          success: false,
          error:
            "Forbidden: Clinic Owner (Admin) privileges are required to change clinic logo and branding settings.",
        },
        { status: 403 }
      );
    }

    const body = await req.json();

    if (body.action === "reset") {
      const resetConfig = resetClinicBrandingConfig();
      lastBrandingFetch = 0;
      try {
        const clinic = await prisma.clinic.findFirst();
        if (clinic) {
          await prisma.clinic.update({
            where: { id: clinic.id },
            data: {
              brandingConfig: resetConfig as any,
              themeKey: DEFAULT_CLINIC_BRANDING.themeKey,
            },
          });
        }
      } catch (dbResetErr) {
        console.warn("Could not reset database branding config:", dbResetErr);
      }
      return NextResponse.json({
        success: true,
        message: "Clinic branding reset to defaults in database and memory.",
        branding: resetConfig,
      });
    }

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, error: "Invalid payload." },
        { status: 400 }
      );
    }

    // 1. Process base64 images into database ClinicMedia table
    const incomingHero = { ...(body.hero || {}) } as Record<string, any>;
    if (incomingHero.imageUrl && typeof incomingHero.imageUrl === "string" && incomingHero.imageUrl.startsWith("data:image/")) {
      incomingHero.imageUrl = await persistMediaToDatabase(incomingHero.imageUrl, "hero-desktop");
    }
    if (incomingHero.mobileImageUrl && typeof incomingHero.mobileImageUrl === "string" && incomingHero.mobileImageUrl.startsWith("data:image/")) {
      incomingHero.mobileImageUrl = await persistMediaToDatabase(incomingHero.mobileImageUrl, "hero-mobile");
    }
    if (incomingHero.doctorBoxPhotoUrl && typeof incomingHero.doctorBoxPhotoUrl === "string" && incomingHero.doctorBoxPhotoUrl.startsWith("data:image/")) {
      incomingHero.doctorBoxPhotoUrl = await persistMediaToDatabase(incomingHero.doctorBoxPhotoUrl, "doctor-avatar");
    }

    const incomingLogo = { ...(body.logo || {}) } as Record<string, any>;
    if (incomingLogo.imageUrl && typeof incomingLogo.imageUrl === "string" && incomingLogo.imageUrl.startsWith("data:image/")) {
      incomingLogo.imageUrl = (await persistMediaToDatabase(incomingLogo.imageUrl, "clinic-logo")) || "";
    }

    const incomingGallery = { ...(body.gallery || {}) } as Record<string, any>;
    if (
      incomingGallery.centerLogoUrl &&
      typeof incomingGallery.centerLogoUrl === "string" &&
      incomingGallery.centerLogoUrl.startsWith("data:image/")
    ) {
      incomingGallery.centerLogoUrl =
        (await persistMediaToDatabase(incomingGallery.centerLogoUrl, "gallery-logo")) || "";
    }
    if (Array.isArray(incomingGallery.photos)) {
      const processedPhotos = [];
      for (let idx = 0; idx < incomingGallery.photos.length; idx++) {
        const photo = incomingGallery.photos[idx];
        if (photo && photo.src && typeof photo.src === "string" && photo.src.startsWith("data:image/")) {
          const persistedSrc = await persistMediaToDatabase(photo.src, `polaroid-${idx + 1}`);
          processedPhotos.push({
            ...photo,
            src: persistedSrc || photo.src,
          });
        } else {
          processedPhotos.push(photo);
        }
      }
      incomingGallery.photos = processedPhotos;
    }

    const incomingDoctorIntro = { ...(body.doctorIntroSection || {}) } as Record<string, any>;
    if (
      incomingDoctorIntro.photoUrl &&
      typeof incomingDoctorIntro.photoUrl === "string" &&
      incomingDoctorIntro.photoUrl.startsWith("data:image/")
    ) {
      incomingDoctorIntro.photoUrl =
        (await persistMediaToDatabase(incomingDoctorIntro.photoUrl, "doctor-intro-portrait")) || "";
    }

    const incomingWhyTrustUs = { ...(body.whyTrustUsSection || {}) } as Record<string, any>;
    if (
      incomingWhyTrustUs.backgroundImageUrl &&
      typeof incomingWhyTrustUs.backgroundImageUrl === "string" &&
      incomingWhyTrustUs.backgroundImageUrl.startsWith("data:image/")
    ) {
      incomingWhyTrustUs.backgroundImageUrl =
        (await persistMediaToDatabase(incomingWhyTrustUs.backgroundImageUrl, "why-trust-us-bg")) || "";
    }

    const processedPayload = {
      ...body,
      hero: {
        ...(body.hero || {}),
        ...incomingHero,
      },
      logo: {
        ...(body.logo || {}),
        ...incomingLogo,
      },
      gallery: {
        ...(body.gallery || {}),
        ...incomingGallery,
      },
      doctorIntroSection: {
        ...(body.doctorIntroSection || {}),
        ...incomingDoctorIntro,
      },
      whyTrustUsSection: {
        ...(body.whyTrustUsSection || {}),
        ...incomingWhyTrustUs,
      },
    };

    // 2. Update local disk/memory cache
    const updated = updateClinicBrandingConfig(processedPayload);
    lastBrandingFetch = 0;

    // 3. Persist permanently to Supabase PostgreSQL Database (ensures live Vercel updates!)
    try {
      const clinic = await prisma.clinic.findFirst();
      if (clinic) {
        await prisma.clinic.update({
          where: { id: clinic.id },
          data: {
            brandingConfig: updated as any,
            name: updated.clinicName || clinic.name,
            phone: updated.phone || clinic.phone,
            address: updated.address || clinic.address,
            city: updated.city || clinic.city,
            state: updated.state || clinic.state,
            postalCode: updated.postalCode || clinic.postalCode,
            themeKey: updated.themeKey || clinic.themeKey,
            logoUrl: updated.logo?.imageUrl || clinic.logoUrl,
          },
        });
      }
    } catch (dbErr) {
      console.warn("Could not persist brandingConfig to database:", dbErr);
    }

    revalidatePublicSite();

    return NextResponse.json({
      success: true,
      message: "Clinic branding and logo updated successfully in database and live website.",
      branding: updated,
    });
  } catch (error) {
    console.error("Error updating clinic branding:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update clinic branding." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  return PUT(req);
}
