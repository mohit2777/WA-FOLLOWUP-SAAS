"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { ArrowRight, CheckCircle2, Loader2, ShieldCheck, XCircle } from "lucide-react";
import { toast } from "sonner";

import { AuthPageShell } from "@/components/auth/auth-page-shell";

interface InviteDetails {
  workspaceName: string;
  email: string;
  role: string;
  expiresAt: string;
}

export default function InviteAcceptPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session, status } = useSession();
  const token = params.token as string;

  const [invite, setInvite] = useState<InviteDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    fetch(`/api/invite/${token}`)
      .then(async (response) => {
        if (!response.ok) {
          const err = await response.json();
          throw new Error(err.error || "Invalid invitation");
        }
        return response.json();
      })
      .then((data) =>
        setInvite({
          workspaceName: data.workspace?.name || data.workspaceName || "",
          email: data.email,
          role: data.role,
          expiresAt: data.expiresAt,
        })
      )
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token]);

  async function acceptInvite() {
    setAccepting(true);
    try {
      const response = await fetch(`/api/invite/${token}`, { method: "POST" });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Failed to accept invitation");
      }
      toast.success(`Joined ${invite?.workspaceName}!`);
      router.push("/dashboard");
    } catch (err: any) {
      toast.error(err.message);
      setAccepting(false);
    }
  }

  function goToClientSignIn() {
    router.push(`/?callbackUrl=${encodeURIComponent(`/invite/${token}`)}`);
  }

  async function switchAccount() {
    await signOut({
      callbackUrl: `/?callbackUrl=${encodeURIComponent(`/invite/${token}`)}`,
    });
  }

  if (loading) {
    return (
      <AuthPageShell>
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-black" />
      </AuthPageShell>
    );
  }

  if (error) {
    return (
      <AuthPageShell>
        <div className="auth-card mx-auto w-full max-w-md space-y-4 p-8 text-center sm:p-10">
          <XCircle className="mx-auto h-12 w-12 text-white" />
          <h2 className="text-xl font-semibold text-white">Invalid Invitation</h2>
          <p className="text-sm text-white/60">{error}</p>
          <button
            onClick={() => router.push("/")}
            className="auth-button px-6"
          >
            Go to sign in
          </button>
        </div>
      </AuthPageShell>
    );
  }

  const needsAuth = status === "unauthenticated";
  const emailMismatch =
    status === "authenticated" &&
    session?.user?.email &&
    invite?.email &&
    session.user.email !== invite.email;

  return (
    <AuthPageShell>
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mb-2 flex items-center justify-center gap-3 text-black">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-black bg-black text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="flex flex-col items-start">
              <span className="ops-mono text-xl font-medium uppercase leading-tight">
                LeadFlow AI
              </span>
              <span className="text-xs text-black/60 leading-tight">
                Passive Income Generator, Riding the AI Era
              </span>
            </div>
          </div>
        </div>

        <div className="auth-card space-y-6 p-8 sm:p-10">
          <div className="text-center">
            <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-white" />
            <h2 className="text-xl font-semibold text-white">You&apos;re invited!</h2>
            <p className="mt-2 text-sm leading-6 text-white/60">
              You&apos;ve been invited to join{" "}
              <strong className="text-white">{invite?.workspaceName}</strong> as a{" "}
              <strong className="text-white">{invite?.role}</strong>.
            </p>
          </div>

          <div className="rounded-lg border border-white/12 bg-white/[0.06] p-4 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-white/48">Email</span>
              <span className="min-w-0 break-all font-medium text-white">
                {invite?.email}
              </span>
            </div>
            <div className="mt-2 flex justify-between gap-4">
              <span className="text-white/48">Expires</span>
              <span className="font-medium text-white">
                {invite?.expiresAt
                  ? new Date(invite.expiresAt).toLocaleDateString()
                  : "-"}
              </span>
            </div>
          </div>

          {emailMismatch ? (
            <div className="rounded-lg border border-white/20 bg-white px-3 py-3 text-sm text-black">
              You&apos;re signed in as <strong>{session.user?.email}</strong> but this
              invitation was sent to <strong>{invite?.email}</strong>. Please sign
              in with the correct account.
            </div>
          ) : null}

          {needsAuth ? (
            <div className="space-y-3">
              <p className="text-center text-sm text-white/58">
                Sign in with the invited email address to accept this invitation.
              </p>
              <button
                onClick={goToClientSignIn}
                className="auth-button w-full px-4"
              >
                Sign in to accept
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ) : emailMismatch ? (
            <button
              onClick={switchAccount}
              className="auth-button w-full px-4"
            >
              Switch account
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              onClick={acceptInvite}
              disabled={accepting}
              className="auth-button w-full px-4 disabled:translate-y-0 disabled:opacity-50"
            >
              {accepting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Accept Invitation
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </AuthPageShell>
  );
}
