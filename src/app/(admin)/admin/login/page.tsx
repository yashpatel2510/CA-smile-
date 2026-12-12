"use client";

import React, { useState, Suspense } from "react";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck,
  Lock,
  Mail,
  AlertCircle,
  ArrowRight,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useClinicTheme } from "@/components/theme/clinic-theme-provider";
import { ClinicLogo } from "@/components/ui/clinic-logo";

function LoginForm() {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/admin/today";
  const urlError = searchParams.get("error");

  const { brandConfig } = useClinicTheme();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    urlError === "AccessDenied"
      ? "Access restricted: Only authorized clinic administrators and registered staff members can access this portal."
      : urlError
        ? "Authentication failed. Please check your credentials or try again."
        : null
  );

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    const res = await signIn("credentials", {
      email: email.trim().toLowerCase(),
      password,
      redirect: false,
      callbackUrl,
    });

    if (res?.error) {
      setErrorMsg(
        "Invalid email or password. Access is restricted to registered clinic staff and administrators."
      );
      setLoading(false);
    } else {
      window.location.href = callbackUrl || "/admin/today";
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await signIn("google", { callbackUrl });
    } catch {
      setErrorMsg("Failed to connect to Google. Please verify your Google OAuth credentials in .env");
      setLoading(false);
    }
  };

  return (
    <div className="admin-ui-root flex min-h-screen flex-col items-center justify-center bg-zinc-100 px-4 py-12 dark:bg-[#09090b]">
      <div className="w-full max-w-md space-y-6">
        {/* Clinic Brand Header */}
        <div className="space-y-2.5 text-center">
          <Link href="/" className="group inline-flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-[4px] border border-zinc-200 bg-white p-1.5 dark:border-zinc-800 dark:bg-zinc-900">
              <ClinicLogo size="lg" />
            </div>
            <div className="text-left">
              <span className="block font-heading text-xl font-black tracking-tight text-zinc-950 dark:text-white">
                {brandConfig?.logo?.clinicDisplayName || "CA Smile Dental Clinic"}
              </span>
              <span className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                <span className="h-1.5 w-1.5 bg-[#9e0000] shrink-0" aria-hidden="true" />
                <span>{brandConfig?.logo?.tagline || "Multispeciality Dental Care"}</span>
              </span>
            </div>
          </Link>

          <h1 className="pt-1 font-heading text-2xl font-black tracking-tight text-zinc-950 dark:text-white">
            Staff &amp; Admin Portal
          </h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Authenticated clinical operations, calendar, and clinic management.
          </p>
        </div>

        {/* Boxy Architectural Login Frame */}
        <div className="overflow-hidden rounded-[6px] border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#121215]">
          <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-950 px-5 py-3 text-white">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 bg-[#9e0000] shrink-0" aria-hidden="true" />
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em]">
                Clinic Authentication
              </span>
            </div>
            <ShieldCheck className="h-4 w-4 text-zinc-400" />
          </div>

          <div className="space-y-4 p-5 sm:p-6">
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Sign in with your Google Account or assigned clinic credentials.
            </p>

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-[4px] border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Google OAuth Login Button */}
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-3 rounded-[4px] border border-zinc-300 bg-white px-4 text-sm font-bold text-zinc-900 transition-colors hover:border-zinc-950 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-zinc-500 dark:hover:bg-zinc-800"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>Sign in with Google</span>
            </button>

            {/* Hairline Divider */}
            <div className="relative my-2 flex items-center justify-center">
              <div className="w-full border-t border-zinc-200 dark:border-zinc-800" />
              <span className="absolute bg-white px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-600 dark:bg-[#121215] dark:text-zinc-400">
                or email credentials
              </span>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-login-email"
                  className="block text-[11px] font-extrabold uppercase tracking-[0.12em] text-zinc-700 dark:text-zinc-300"
                >
                  Staff / Admin Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                  <Input
                    id="admin-login-email"
                    required
                    type="email"
                    autoComplete="email"
                    placeholder="you@gmail.com or staff email"
                    className="h-10 rounded-[4px] border-zinc-300 bg-zinc-50/70 pl-9 placeholder:text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:placeholder:text-zinc-400"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-login-password"
                  className="block text-[11px] font-extrabold uppercase tracking-[0.12em] text-zinc-700 dark:text-zinc-300"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                  <Input
                    id="admin-login-password"
                    required
                    type="password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="h-10 rounded-[4px] border-zinc-300 bg-zinc-50/70 pl-9 placeholder:text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:placeholder:text-zinc-400"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={loading}
                className="h-11 w-full rounded-[4px] bg-zinc-950 font-bold text-white hover:bg-zinc-800 dark:bg-[#9e0000] dark:hover:bg-[#7f0000]"
              >
                {loading ? "Authenticating..." : "Sign In to Clinic Portal"}
              </Button>
            </form>
          </div>
        </div>

        {/* Back to Public Site */}
        <div className="space-y-2 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-600 transition-colors hover:border-zinc-950 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-white"
          >
            <span>Return to Public Clinic Website</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
          <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
            CA Smile Dental Clinic Management Platform
          </p>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-brand-background">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-primary border-t-transparent" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
