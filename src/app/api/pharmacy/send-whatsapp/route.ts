import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { WhatsAppMetaClient } from "@/lib/whatsapp/meta-client";
import { getWhatsAppSettings } from "@/lib/whatsapp/settings-store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const phone = String(body?.phone || "").trim();
    const message = String(body?.message || "").trim();

    if (!phone) {
      return NextResponse.json(
        { success: false, error: "Patient phone number is required." },
        { status: 400 }
      );
    }

    const cleanDigits = phone.replace(/\D/g, "");
    const normalizedPhone = cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;

    if (!normalizedPhone || normalizedPhone.length < 10) {
      return NextResponse.json(
        { success: false, error: "Please enter a valid 10-digit mobile number." },
        { status: 400 }
      );
    }

    const waSettings = await getWhatsAppSettings();
    const hasLiveMeta = Boolean(
      waSettings?.phoneNumberId && waSettings?.accessToken
    );

    if (hasLiveMeta && message) {
      const client = new WhatsAppMetaClient(waSettings.phoneNumberId, waSettings.accessToken);
      const result = await client.sendTextMessage(normalizedPhone, message);
      if (result.success && !result.mocked) {
        return NextResponse.json({
          success: true,
          mode: "meta_api",
          messageId: result.messageId,
          phone: normalizedPhone,
        });
      }
      return NextResponse.json({
        success: true,
        mode: "wa_web",
        whatsappUrl: `https://wa.me/${normalizedPhone}`,
        phone: normalizedPhone,
        warning: result.error,
      });
    }

    return NextResponse.json({
      success: true,
      mode: "wa_web",
      whatsappUrl: `https://wa.me/${normalizedPhone}`,
      phone: normalizedPhone,
    });
  } catch (error: any) {
    console.error("POST /api/pharmacy/send-whatsapp error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to send WhatsApp bill" },
      { status: 500 }
    );
  }
}
