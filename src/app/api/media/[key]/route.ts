import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import fs from "fs";
import path from "path";

declare global {
  // eslint-disable-next-line no-var
  var __mediaMemoryCache: Map<string, { buffer: Buffer; mimeType: string }> | undefined;
}

if (!global.__mediaMemoryCache) {
  global.__mediaMemoryCache = new Map();
}

export async function GET(
  req: NextRequest,
  { params }: { params: { key: string } }
) {
  try {
    const { key } = params;
    if (!key) {
      return new NextResponse("Key required", { status: 400 });
    }

    // Never expose internal JSON configuration/POS stores via public media endpoint
    const PRIVATE_STORE_KEYS = new Set([
      "pharmacy_pos_store",
      "admin_appearance_config",
    ]);
    if (PRIVATE_STORE_KEYS.has(key) || key.endsWith(".json")) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    const ext = path.extname(key).toLowerCase().replace(".", "");
    const mimeMap: Record<string, string> = {
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      webp: "image/webp",
      svg: "image/svg+xml",
      gif: "image/gif",
    };

    const acceptsWebp = Boolean(req.headers.get("accept")?.includes("image/webp"));
    const cacheKey = acceptsWebp ? `${key}:webp` : key;

    // 0. Try in-memory cache (ultra-fast < 1ms response)
    const memCached = global.__mediaMemoryCache?.get(cacheKey);
    if (memCached) {
      return new NextResponse(new Uint8Array(memCached.buffer), {
        headers: {
          "Content-Type": memCached.mimeType,
          "Cache-Control": "public, max-age=31536000, immutable",
          "Vary": "Accept",
        },
      });
    }

    // 1. Try local public/images directory FIRST (instant response, zero DB overhead)
    try {
      const sanitizedKey = path.basename(key);

      // Auto-WebP negotiation: If client accepts webp and a webp version exists, serve it
      if (acceptsWebp && ext !== "webp" && ext !== "svg") {
        const baseName = sanitizedKey.replace(/\.[^/.]+$/, "");
        const localWebpPath = path.join(process.cwd(), "public", "images", `${baseName}.webp`);
        if (fs.existsSync(localWebpPath)) {
          const webpBuffer = fs.readFileSync(localWebpPath);
          global.__mediaMemoryCache?.set(cacheKey, { buffer: webpBuffer, mimeType: "image/webp" });
          return new NextResponse(webpBuffer, {
            headers: {
              "Content-Type": "image/webp",
              "Cache-Control": "public, max-age=31536000, immutable",
              "Vary": "Accept",
            },
          });
        }
      }

      const localFilePath = path.join(process.cwd(), "public", "images", sanitizedKey);
      if (fs.existsSync(localFilePath)) {
        const fileBuffer = fs.readFileSync(localFilePath);
        const resolvedMime = mimeMap[ext] || "image/jpeg";
        global.__mediaMemoryCache?.set(key, { buffer: fileBuffer, mimeType: resolvedMime });
        return new NextResponse(fileBuffer, {
          headers: {
            "Content-Type": resolvedMime,
            "Cache-Control": "public, max-age=31536000, immutable",
            "Vary": "Accept",
          },
        });
      }
    } catch (fsErr) {
      console.warn("Local media read error:", fsErr);
    }

    // 2. Try finding in database ClinicMedia table
    try {
      const media = await prisma.clinicMedia.findUnique({
        where: { key },
      });

      if (media && media.data) {
        // Only serve actual image media from ClinicMedia, never JSON data blobs
        if (!media.mimeType || !media.mimeType.startsWith("image/")) {
          return new NextResponse("Forbidden", { status: 403 });
        }
        // Strip data URI prefix if present
        const base64Data = media.data.replace(/^data:image\/[a-zA-Z0-9+]+;base64,/, "");
        const buffer = Buffer.from(base64Data, "base64");
        
        // Cache to disk so subsequent requests serve immediately
        try {
          const sanitizedKey = path.basename(key);
          const localFilePath = path.join(process.cwd(), "public", "images", sanitizedKey);
          if (!fs.existsSync(localFilePath)) {
            fs.writeFile(localFilePath, buffer, () => {});
          }
        } catch {}

        const resolvedMime = media.mimeType || mimeMap[ext] || "image/jpeg";
        global.__mediaMemoryCache?.set(key, { buffer, mimeType: resolvedMime });

        return new NextResponse(buffer, {
          headers: {
            "Content-Type": resolvedMime,
            "Cache-Control": "public, max-age=31536000, immutable",
          },
        });
      }
    } catch (dbErr) {
      console.warn("ClinicMedia lookup error:", dbErr);
    }

    // 3. Fallback checks for common alternative extensions or aliases
    try {
      const baseNameWithoutExt = key.replace(/\.[^/.]+$/, "");
      const possibleExtensions = ["jpg", "jpeg", "png", "webp"];
      for (const altExt of possibleExtensions) {
        const altFilePath = path.join(process.cwd(), "public", "images", `${baseNameWithoutExt}.${altExt}`);
        if (fs.existsSync(altFilePath)) {
          const fileBuffer = fs.readFileSync(altFilePath);
          return new NextResponse(fileBuffer, {
            headers: {
              "Content-Type": mimeMap[altExt] || "image/jpeg",
              "Cache-Control": "public, max-age=31536000, immutable",
            },
          });
        }
      }
    } catch {}

    return new NextResponse("Media not found", { status: 404 });
  } catch (err: any) {
    console.error("GET /api/media/[key] error:", err);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
