"use client";

import { Suspense, useMemo, useState } from "react";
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
    <div className="ops-shell flex min-h-screen items-center justify-center px-6 py-12">
      <div className="ops-header-panel w-full max-w-md p-8">
        <div className="ops-header-content mb-8 flex items-center gap-3">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-lg border ${
              isAdmin
                ? "border-amber-400/30 bg-amber-400/10 text-amber-200"
                : "border-cyan-400/30 bg-cyan-400/10 text-cyan-200"
            }`}
          >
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
            <p className="text-sm text-slate-400">{subtitle}</p>
          </div>
        </div>

        {error ? (
          <div className="mb-6 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="ops-header-content space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-300">
              Login ID
            </label>
            <input
              type="text"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              className="ops-input w-full px-3 py-2.5"
              placeholder={isAdmin ? "platform-admin" : "your-login-id"}
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-300">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="ops-input w-full px-3 py-2.5"
              placeholder="Enter password"
              required
            />
          </div>

          {!isAdmin ? (
            <p className="text-sm text-slate-500">
              Admin access is only at `/admin`
            </p>
          ) : (
            <p className="text-sm text-slate-500">
              This sign-in is reserved for super-admin access.
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="ops-button w-full disabled:opacity-60"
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
