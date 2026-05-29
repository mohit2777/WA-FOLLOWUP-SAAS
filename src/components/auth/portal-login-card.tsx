"use client";

import { Suspense, useMemo, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, ShieldAlert } from "lucide-react";

import { AuthPageShell } from "@/components/auth/auth-page-shell";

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
    <AuthPageShell>
      <div className="auth-card mx-auto w-full max-w-md p-8 sm:p-10">
        <div className="mb-8 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-white/20 bg-white text-black">
            {isAdmin ? (
              <ShieldAlert className="h-6 w-6" />
            ) : (
              <ShieldCheck className="h-6 w-6" />
            )}
          </div>
          <div>
            <h1 className="ops-mono text-xl font-medium uppercase text-white">
              {title}
            </h1>
            <p className="mt-1 text-sm text-white/58">{subtitle}</p>
          </div>
        </div>

        {error ? (
          <div className="mb-6 rounded-lg border border-white/20 bg-white px-4 py-3 text-sm font-medium text-black">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-white/78">
              Login ID
            </label>
            <input
              type="text"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              className="auth-input w-full px-3 py-2.5"
              placeholder={isAdmin ? "platform-admin" : "your-login-id"}
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-white/78">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="auth-input w-full px-3 py-2.5"
              placeholder="Enter password"
              required
            />
          </div>

          {!isAdmin ? (
            <p className="text-sm text-white/48">
              Admin access is only at `/admin`
            </p>
          ) : (
            <p className="text-sm text-white/48">
              This sign-in is reserved for super-admin access.
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="auth-button w-full disabled:translate-y-0 disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>
    </AuthPageShell>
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
