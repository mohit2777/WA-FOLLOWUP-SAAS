"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Zap,
  ArrowRight,
  ArrowLeft,
  Building2,
  Loader2,
  MessageCircle,
  Bot,
  CheckCircle2,
  Phone,
  Key,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";

const STEPS = [
  { label: "Workspace", icon: Building2 },
  { label: "WhatsApp", icon: MessageCircle },
  { label: "AI Setup", icon: Bot },
  { label: "Done", icon: CheckCircle2 },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [workspaceName, setWorkspaceName] = useState("");
  const [loading, setLoading] = useState(false);
  const [workspaceCreated, setWorkspaceCreated] = useState(false);

  async function handleCreateWorkspace() {
    if (!workspaceName.trim()) {
      toast.error("Please enter a workspace name");
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: workspaceName.trim() }),
      });

      if (!resp.ok) {
        const err = await resp.json();
        throw new Error(err.error || "Failed to create workspace");
      }

      const { workspace } = await resp.json();

      await fetch("/api/workspaces/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId: workspace.id }),
      });

      setWorkspaceCreated(true);
      toast.success("Workspace created!");
      setStep(2);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Zap className="h-8 w-8 text-primary" />
            <span className="text-2xl font-bold">LeadFlow AI</span>
          </div>
          <p className="text-muted-foreground">
            Let&apos;s get your workspace set up in a few quick steps.
          </p>
        </div>

        {/* Steps indicator */}
        <div className="flex items-center justify-center gap-1 mb-8">
          {STEPS.map((s, i) => {
            const stepNum = i + 1;
            const Icon = s.icon;
            const isActive = stepNum === step;
            const isDone = stepNum < step;
            return (
              <div key={i} className="flex items-center gap-1">
                <div
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : isDone
                      ? "bg-primary/20 text-primary"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{s.label}</span>
                </div>
                {i < STEPS.length - 1 && (
                  <div
                    className={`w-4 h-0.5 ${
                      isDone ? "bg-primary/40" : "bg-muted-foreground/20"
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Card */}
        <div className="bg-card border rounded-2xl p-8 shadow-sm">
          {/* Step 1: Create workspace */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Building2 className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h2 className="font-semibold text-lg">Create your workspace</h2>
                  <p className="text-sm text-muted-foreground">
                    This is where your team manages leads and follow-ups.
                  </p>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Workspace Name</label>
                <input
                  type="text"
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  className="w-full px-4 py-3 border rounded-xl text-sm mt-1.5 bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition"
                  placeholder="e.g., Acme Corp, My Agency"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && workspaceName.trim()) {
                      handleCreateWorkspace();
                    }
                  }}
                />
              </div>

              <button
                onClick={handleCreateWorkspace}
                disabled={!workspaceName.trim() || loading}
                className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground px-4 py-3 rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    Create &amp; Continue
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          )}

          {/* Step 2: WhatsApp setup guide */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-green-100 flex items-center justify-center">
                  <MessageCircle className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <h2 className="font-semibold text-lg">Connect WhatsApp</h2>
                  <p className="text-sm text-muted-foreground">
                    Link your WhatsApp Business account to receive leads.
                  </p>
                </div>
              </div>

              <div className="space-y-3 bg-accent/50 rounded-xl p-4 text-sm">
                <p className="font-medium">You&apos;ll need:</p>
                <ul className="space-y-2 text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <Phone className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                    A Meta Business account with WhatsApp Business API access
                  </li>
                  <li className="flex items-start gap-2">
                    <Key className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                    Your WhatsApp API token and phone number ID
                  </li>
                </ul>
              </div>

              <p className="text-sm text-muted-foreground">
                You can configure this now in Settings, or skip and do it later.
              </p>

              <div className="flex gap-3">
                <button
                  onClick={() => setStep(3)}
                  className="flex-1 px-4 py-3 border rounded-xl text-sm font-medium hover:bg-accent transition"
                >
                  Skip for now
                </button>
                <button
                  onClick={() => router.push("/dashboard/settings")}
                  className="flex-1 flex items-center justify-center gap-2 bg-green-600 text-white px-4 py-3 rounded-xl text-sm font-medium hover:bg-green-700 transition"
                >
                  Set up in Settings
                  <ExternalLink className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Step 3: AI/LLM setup guide */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-violet-100 flex items-center justify-center">
                  <Bot className="h-5 w-5 text-violet-600" />
                </div>
                <div>
                  <h2 className="font-semibold text-lg">Configure AI</h2>
                  <p className="text-sm text-muted-foreground">
                    Set up your AI provider for lead qualification and calling.
                  </p>
                </div>
              </div>

              <div className="space-y-3 bg-accent/50 rounded-xl p-4 text-sm">
                <p className="font-medium">AI capabilities you can enable:</p>
                <ul className="space-y-2 text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <span className="bg-violet-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs shrink-0 mt-0.5">
                      1
                    </span>
                    <span>
                      <strong className="text-foreground">Lead Qualification</strong> — AI
                      scores and qualifies leads from WhatsApp conversations
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="bg-violet-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs shrink-0 mt-0.5">
                      2
                    </span>
                    <span>
                      <strong className="text-foreground">AI Voice Calls</strong> — Retell
                      AI makes follow-up calls on your behalf
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="bg-violet-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs shrink-0 mt-0.5">
                      3
                    </span>
                    <span>
                      <strong className="text-foreground">Knowledge Base</strong> — Upload
                      docs so AI has your business context
                    </span>
                  </li>
                </ul>
              </div>

              <p className="text-sm text-muted-foreground">
                Add your OpenAI/Anthropic API key and Retell credentials in Settings, or skip for now.
              </p>

              <div className="flex gap-3">
                <button
                  onClick={() => setStep(2)}
                  className="px-4 py-3 border rounded-xl text-sm font-medium hover:bg-accent transition"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setStep(4)}
                  className="flex-1 px-4 py-3 border rounded-xl text-sm font-medium hover:bg-accent transition"
                >
                  Skip for now
                </button>
                <button
                  onClick={() => router.push("/dashboard/settings")}
                  className="flex-1 flex items-center justify-center gap-2 bg-violet-600 text-white px-4 py-3 rounded-xl text-sm font-medium hover:bg-violet-700 transition"
                >
                  Set up in Settings
                  <ExternalLink className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Step 4: All done */}
          {step === 4 && (
            <div className="space-y-6 text-center">
              <div className="flex justify-center">
                <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                  <CheckCircle2 className="h-8 w-8 text-primary" />
                </div>
              </div>

              <div>
                <h2 className="font-semibold text-xl">
                  You&apos;re all set!
                </h2>
                <p className="text-sm text-muted-foreground mt-2">
                  Your workspace &ldquo;{workspaceName}&rdquo; is ready. You can
                  always configure WhatsApp, AI, and other integrations from Settings later.
                </p>
              </div>

              <div className="space-y-3 bg-accent/50 rounded-xl p-4 text-sm text-left">
                <p className="font-medium">Quick start tips:</p>
                <ul className="space-y-2 text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                    Import existing leads via CSV in the Leads page
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                    Upload documents to the Knowledge Base for AI context
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                    Create follow-up sequences to automate outreach
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                    Run a test with the Test Simulator to see it in action
                  </li>
                </ul>
              </div>

              <button
                onClick={() => router.push("/dashboard")}
                className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground px-4 py-3 rounded-xl text-sm font-medium hover:bg-primary/90 transition"
              >
                Go to Dashboard
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
