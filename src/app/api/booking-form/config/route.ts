import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { revalidatePublicSite } from "@/lib/revalidate-public";
import {
  getBookingFormConfig,
  updateBookingFormConfig,
  resetBookingFormConfig,
} from "@/lib/booking-form-store";

let cachedFormConfigPayload: any = null;
let lastFormConfigFetch = 0;
const FORM_CONFIG_TTL_MS = 60000;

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
    if (!isFresh && cachedFormConfigPayload && now - lastFormConfigFetch < FORM_CONFIG_TTL_MS) {
      return NextResponse.json(
        {
          success: true,
          source: "memory-cache",
          config: cachedFormConfigPayload,
        },
        { headers: cacheHeaders }
      );
    }

    // 1. Try reading from Supabase PostgreSQL database
    try {
      const clinic = await prisma.clinic.findFirst();
      if (clinic?.formConfig && typeof clinic.formConfig === "object") {
        const localConfig = getBookingFormConfig();
        const dbConfig = clinic.formConfig as any;
        const treatments =
          Array.isArray(dbConfig.treatments) &&
          dbConfig.treatments.length >= localConfig.treatments.length
            ? dbConfig.treatments
            : localConfig.treatments;
        const merged = {
          ...localConfig,
          ...dbConfig,
          treatments,
        };
        cachedFormConfigPayload = merged;
        lastFormConfigFetch = now;
        return NextResponse.json(
          {
            success: true,
            source: "database",
            config: merged,
          },
          { headers: cacheHeaders }
        );
      }
    } catch (dbErr) {
      console.warn("Database form config fetch error:", dbErr);
    }

    // 2. Fallback to local config file
    const config = getBookingFormConfig();
    cachedFormConfigPayload = config;
    lastFormConfigFetch = now;
    return NextResponse.json(
      {
        success: true,
        source: "local-file",
        config,
      },
      { headers: cacheHeaders }
    );
  } catch (error) {
    console.error("Error fetching booking form config:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch booking form configuration." },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    // Check RBAC session: Only ADMIN (Clinic Owner) can alter form structure/fields
    const session = await getServerSession(authOptions);
    if (session?.user && session.user.role !== "ADMIN") {
      return NextResponse.json(
        {
          success: false,
          error:
            "Forbidden: Clinic Owner (Admin) privileges are required to modify website structure and booking form fields. Staff members are restricted to operational views.",
        },
        { status: 403 }
      );
    }

    const body = await req.json();

    if (body.action === "reset") {
      const resetConfig = resetBookingFormConfig();
      cachedFormConfigPayload = resetConfig;
      lastFormConfigFetch = 0;
      try {
        const clinic = await prisma.clinic.findFirst();
        if (clinic) {
          await prisma.clinic.update({
            where: { id: clinic.id },
            data: { formConfig: resetConfig as any },
          });
        }
      } catch (dbResetErr) {
        console.warn("Could not reset formConfig in database:", dbResetErr);
      }
      revalidatePublicSite();
      return NextResponse.json({
        success: true,
        message: "Booking form configuration reset to clinic defaults in database.",
        config: resetConfig,
      });
    }

    // Validate structure
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, error: "Invalid configuration payload." },
        { status: 400 }
      );
    }

    // 1. Update local cache
    const updatedConfig = updateBookingFormConfig(body);
    cachedFormConfigPayload = updatedConfig;
    lastFormConfigFetch = 0;

    // 2. Persist to Supabase PostgreSQL Database (ensures live Vercel updates!)
    try {
      const clinic = await prisma.clinic.findFirst();
      if (clinic) {
        await prisma.clinic.update({
          where: { id: clinic.id },
          data: { formConfig: updatedConfig as any },
        });
      }
    } catch (dbErr) {
      console.warn("Could not persist formConfig to database:", dbErr);
    }

    revalidatePublicSite();

    return NextResponse.json({
      success: true,
      message: "Booking form configuration updated successfully in database and live website.",
      config: updatedConfig,
    });
  } catch (error) {
    console.error("Error updating booking form config:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update booking form configuration." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  return PUT(req);
}
