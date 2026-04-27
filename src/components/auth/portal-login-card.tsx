"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, ShieldAlert } from "lucide-react";

type PortalMode = "client" | "admin";

function PortalLoginCardContent({
  portal,
  title,
  subtitle,
}: {
  portal: PortalMode;
  title: string;
  subtitle: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const defaultCallbackUrl =
    portal === "admin" ? "/admin/overview" : "/dashboard";
  const callbackUrl = useMemo(
    () => searchParams.get("callbackUrl") || defaultCallbackUrl,
    [defaultCallbackUrl, searchParams]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const result = await signIn("credentials", {
      loginId,
      password,
      callbackUrl,
      portal,
      redirect: false,
    });

    if (result?.error) {
      setError(result.error);
      setLoading(false);
      return;
    }

    router.push(result?.url || callbackUrl);
  }

  const isAdmin = portal === "admin";

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-950 px-6 py-12">
      <div className="w-full max-w-md rounded-3xl border border-gray-800 bg-gray-900 p-8 shadow-2xl">
        <div className="mb-8 flex items-center gap-3">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
              isAdmin ? "bg-red-600/15 text-red-300" : "bg-blue-600/15 text-blue-300"
            }`}
          >
            {isAdmin ? (
              <ShieldAlert className="h-6 w-6" />
            ) : (
              <ShieldCheck className="h-6 w-6" />
            )}
          </div>
          <div>
            <h1 className="text-xl font-semibold text-white">{title}</h1>
            <p className="text-sm text-gray-400">{subtitle}</p>
          </div>
        </div>

        {error ? (
          <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-300">
              Login ID
            </label>
            <input
              type="text"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              className="w-full rounded-xl border border-gray-700 bg-gray-950 px-3 py-2.5 text-white outline-none transition focus:border-blue-500"
              placeholder={isAdmin ? "platform-admin" : "your-login-id"}
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-300">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-gray-700 bg-gray-950 px-3 py-2.5 text-white outline-none transition focus:border-blue-500"
              placeholder="Enter password"
              required
            />
          </div>

          {!isAdmin ? (
            <div className="flex items-center justify-between gap-3 text-sm">
              <Link
                href="/forgot-password"
                className="text-blue-300 hover:text-blue-200"
              >
                Forgot your login details?
              </Link>
              <span className="text-gray-500">Admin access is only at `/admin`</span>
            </div>
          ) : (
            <p className="text-sm text-gray-500">
              This sign-in is reserved for the platform admin only.
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className={`w-full rounded-xl py-2.5 font-medium text-white transition disabled:opacity-60 ${
              isAdmin ? "bg-red-600 hover:bg-red-500" : "bg-blue-600 hover:bg-blue-500"
            }`}
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function PortalLoginCard(props: {
  portal: PortalMode;
  title: string;
  subtitle: string;
}) {
  return (
    <Suspense fallback={null}>
      <PortalLoginCardContent {...props} />
    </Suspense>
  );
}
