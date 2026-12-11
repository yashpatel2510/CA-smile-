import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { env } from "@/lib/env";

export async function requireStaffSession() {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { success: false, error: "Unauthorized: Staff authentication required" },
        { status: 401 }
      ),
    };
  }
  return { session, errorResponse: null };
}

export async function requireRoleSession(allowedRoles: string[]) {
  const { session, errorResponse } = await requireStaffSession();
  if (errorResponse || !session) {
    return { session: null, errorResponse: errorResponse! };
  }
  const role = String(session.user.role || "").toUpperCase();
  if (!allowedRoles.includes(role)) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        {
          success: false,
          error: `Forbidden: Requires ${allowedRoles.join(" or ")} role`,
        },
        { status: 403 }
      ),
    };
  }
  return { session, errorResponse: null };
}

export async function requireCronOrAdmin(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET || env.CRON_SECRET;

  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return { authorized: true, errorResponse: null };
  }

  const session = await getServerSession(authOptions);
  if (session?.user?.role === "ADMIN") {
    return { authorized: true, errorResponse: null };
  }

  if (!cronSecret && env.isDevelopment) {
    return { authorized: true, errorResponse: null };
  }

  return {
    authorized: false,
    errorResponse: NextResponse.json(
      { success: false, message: "Unauthorized cron execution" },
      { status: 401 }
    ),
  };
}
