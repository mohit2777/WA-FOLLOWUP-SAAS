"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle, Loader2, ShieldCheck, XCircle } from "lucide-react";

import { AuthPageShell } from "@/components/auth/auth-page-shell";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");

  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");
  const [resendEmail, setResendEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("No verification token found. Please check your email for the correct link.");
      return;
    }

    async function verifyEmail() {
      try {
        const res = await fetch("/api/auth/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });

        const data = await res.json();

        if (res.ok) {
          setStatus("success");
          setMessage(data.message);
          // Redirect to sign-in after 3 seconds
          setTimeout(() => router.push("/"), 3000);
        } else {
          setStatus("error");
          setMessage(data.error || "Verification failed");
        }
      } catch {
        setStatus("error");
        setMessage("Something went wrong. Please try again.");
      }
    }

    verifyEmail();
  }, [token, router]);

  async function handleResend() {
    if (!resendEmail) return;
    setResending(true);
    setResendMessage("");

    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: resendEmail }),
      });

      const data = await res.json();
      setResendMessage(data.message || "Check your inbox for a new link.");
    } catch {
      setResendMessage("Something went wrong. Please try again.");
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthPageShell>
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex flex-col items-center justify-center gap-1 text-black">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-black bg-black text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h1 className="ops-mono text-xl font-medium uppercase">LeadFlow AI</h1>
          </div>
          <span className="text-sm font-medium">
            Passive income generator, riding the AI era
          </span>
        </div>

        <div className="auth-card p-8 text-center sm:p-10">
          {status === "loading" && (
            <>
              <Loader2 className="mx-auto mb-4 h-12 w-12 animate-spin text-white" />
              <h2 className="mb-2 text-xl font-semibold text-white">
                Verifying your email...
              </h2>
              <p className="text-sm text-white/58">This will only take a moment.</p>
            </>
          )}

          {status === "success" && (
            <>
              <CheckCircle className="mx-auto mb-4 h-12 w-12 text-white" />
              <h2 className="mb-2 text-xl font-semibold text-white">
                Email verified!
              </h2>
              <p className="mb-6 text-sm text-white/58">{message}</p>
              <p className="text-sm text-white/48">Redirecting to sign in...</p>
              <Link
                href="/"
                className="auth-button mt-4 px-6"
              >
                Sign in now
              </Link>
            </>
          )}

          {status === "error" && (
            <>
              <XCircle className="mx-auto mb-4 h-12 w-12 text-white" />
              <h2 className="mb-2 text-xl font-semibold text-white">
                Verification failed
              </h2>
              <p className="mb-6 text-sm text-white/68">{message}</p>

              <div className="mt-6 border-t border-white/12 pt-6">
                <p className="mb-3 text-sm text-white/58">
                  Need a new verification link?
                </p>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={resendEmail}
                    onChange={(e) => setResendEmail(e.target.value)}
                    placeholder="Enter your email"
                    className="auth-input min-w-0 flex-1 px-3 py-2 text-sm"
                  />
                  <button
                    onClick={handleResend}
                    disabled={resending || !resendEmail}
                    className="auth-button min-h-10 px-4 disabled:translate-y-0 disabled:opacity-50"
                  >
                    {resending ? "Sending..." : "Resend"}
                  </button>
                </div>
                {resendMessage && (
                  <p className="mt-2 text-sm text-white/68">{resendMessage}</p>
                )}
              </div>
            </>
          )}
        </div>

        <p className="mt-6 text-center text-sm text-black/60">
          <Link href="/" className="font-medium text-black hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </AuthPageShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <AuthPageShell>
          <div className="text-center text-sm font-medium text-black">Loading...</div>
        </AuthPageShell>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
