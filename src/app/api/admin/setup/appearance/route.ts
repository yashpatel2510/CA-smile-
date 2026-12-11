import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  getAdminAppearance,
  saveAdminAppearance,
} from "@/lib/admin-appearance-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const config = await getAdminAppearance();
    return NextResponse.json({ success: true, config });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load admin theme" },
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
    const config = await saveAdminAppearance(body || {});
    return NextResponse.json({
      success: true,
      message: "Admin appearance settings saved",
      config,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to save admin theme" },
      { status: 500 }
    );
  }
}
