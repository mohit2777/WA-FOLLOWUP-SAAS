"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { Zap, Loader2, CheckCircle2, XCircle, ArrowRight } from "lucide-react";
import { toast } from "sonner";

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
      <div className="min-h-screen flex items-center justify-center bg-muted/30">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
        <div className="w-full max-w-md bg-card border rounded-2xl p-8 text-center space-y-4">
          <XCircle className="h-12 w-12 text-destructive mx-auto" />
          <h2 className="text-xl font-bold">Invalid Invitation</h2>
          <p className="text-sm text-muted-foreground">{error}</p>
          <button
            onClick={() => router.push("/")}
            className="text-sm text-primary hover:underline"
          >
            Go to sign in
          </button>
        </div>
      </div>
    );
  }

  const needsAuth = status === "unauthenticated";
  const emailMismatch =
    status === "authenticated" &&
    session?.user?.email &&
    invite?.email &&
    session.user.email !== invite.email;

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Zap className="h-7 w-7 text-primary" />
            <span className="text-xl font-bold">LeadFlow AI</span>
          </div>
        </div>

        <div className="bg-card border rounded-2xl p-8 space-y-6">
          <div className="text-center">
            <CheckCircle2 className="h-12 w-12 text-primary mx-auto mb-3" />
            <h2 className="text-xl font-bold">You&apos;re invited!</h2>
            <p className="text-sm text-muted-foreground mt-1">
              You&apos;ve been invited to join{" "}
              <strong className="text-foreground">{invite?.workspaceName}</strong>{" "}
              as a <strong className="text-foreground">{invite?.role}</strong>.
            </p>
          </div>

          <div className="bg-accent/50 rounded-xl p-4 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Email</span>
              <span className="font-medium">{invite?.email}</span>
            </div>
            <div className="flex justify-between mt-2">
              <span className="text-muted-foreground">Expires</span>
              <span className="font-medium">
                {invite?.expiresAt
                  ? new Date(invite.expiresAt).toLocaleDateString()
                  : "-"}
              </span>
            </div>
          </div>

          {emailMismatch ? (
            <div className="bg-destructive/10 text-destructive rounded-xl p-3 text-sm">
              You&apos;re signed in as <strong>{session.user?.email}</strong> but this
              invitation was sent to <strong>{invite?.email}</strong>. Please sign
              in with the correct account.
            </div>
          ) : null}

          {needsAuth ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground text-center">
                Sign in with the invited email address to accept this invitation.
              </p>
              <button
                onClick={goToClientSignIn}
                className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground px-4 py-3 rounded-xl text-sm font-medium hover:bg-primary/90"
              >
                Sign in to accept
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ) : emailMismatch ? (
            <button
              onClick={switchAccount}
              className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground px-4 py-3 rounded-xl text-sm font-medium hover:bg-primary/90"
            >
              Switch account
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              onClick={acceptInvite}
              disabled={accepting}
              className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground px-4 py-3 rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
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
    </div>
  );
}
