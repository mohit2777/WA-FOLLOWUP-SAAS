"use client";

import type { CSSProperties } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Cpu,
  Eye,
  EyeOff,
  ExternalLink,
  Loader2,
  RefreshCw,
  Save,
  Trash2,
  Wifi,
} from "lucide-react";

import { PromptEditorField } from "@/components/settings/prompt-editor-field";
import { AgentArchitecturePanel } from "@/components/settings/agent-architecture-panel";
import { AICallingSettingsPanel } from "@/components/settings/ai-calling-settings-panel";
import {
  getCuratedChatModelOptions,
  getDefaultChatModel,
  normalizeUserFacingChatProvider,
  normalizeChatModelForProvider,
  type ChatProvider,
} from "@/lib/ai/model-defaults";
import { readJsonResponse } from "@/lib/http";
import {
  AI_PROVIDER_OPTIONS,
  WHATSAPP_PROMPT_VARIABLE_GROUPS,
  WORKSPACE_TIMEZONE_OPTIONS,
  type SelectOption,
} from "@/lib/prompt-config";

type SettingsResponse = {
  id: string;
  name: string;
  description?: string | null;
  operator?: {
    isSuperAdmin: boolean;
    workspaceRole: string | null;
  };
  businessProfile?: {
    businessType?: string | null;
    targetAudience?: string | null;
    offerSummary?: string | null;
    valueProposition?: string | null;
    toneGuidelines?: string | null;
    bookingInstructions?: string | null;
    escalationInstructions?: string | null;
    prohibitedClaims?: string[];
    supportedLanguages?: string[];
    timezone?: string | null;
  } | null;
  whatsapp: {
    provider?: string | null;
    phoneNumberId?: string | null;
    businessAccountId?: string | null;
    metaAppId?: string | null;
    displayPhoneNumber?: string | null;
    ycloudFromPhone?: string | null;
    embeddedSignupCompleted?: boolean;
    hasAccessToken?: boolean;
    hasVerifyToken?: boolean;
    hasWebhookSecret?: boolean;
    hasYcloudApiKey?: boolean;
    isActive: boolean;
    tokenRenewal?: WhatsAppTokenRenewalState;
  } | null;
  ai: {
    provider: string;
    model: string;
    chatSystemPrompt?: string | null;
    followUpPrompt?: string | null;
    hasApiKey?: boolean;
  } | null;
  aiConnection: {
    githubModelsUserLogin?: string | null;
    githubModelsTokenExpiresAt?: string | null;
    hasGitHubConnection: boolean;
  };
};

type WhatsAppTokenRenewalLog = {
  id: string;
  status: string;
  action: string;
  message?: string | null;
  previousExpiresAt?: string | null;
  nextExpiresAt?: string | null;
  createdAt: string;
};

type WhatsAppTokenRenewalState = {
  status?: string | null;
  error?: string | null;
  expiresAt?: string | null;
  lastCheckedAt?: string | null;
  lastRenewedAt?: string | null;
  logs: WhatsAppTokenRenewalLog[];
};

type GitHubDeviceFlowState = {
  verificationUri: string;
  userCode: string;
  expiresAt: string;
  retryAfterSeconds: number;
  status: "waiting" | "connected" | "error";
  message?: string;
};

type MetaPhoneNumberOption = {
  id: string;
  displayPhoneNumber: string;
  verifiedName?: string;
  qualityRating?: string;
  nameStatus?: string;
  status?: string;
};

type MetaTemplateOption = {
  id: string;
  name: string;
  status?: string;
  category?: string;
  language?: string;
  bodyText?: string;
  headerText?: string;
  footerText?: string;
  variableTokens: string[];
  existsLocally: boolean;
};

type CrmConfigResponse = {
  config: {
    provider: string;
    instanceUrl?: string | null;
    hasApiKey?: boolean;
    hasAccessToken?: boolean;
    isActive: boolean;
    syncOnQualify: boolean;
    syncOnBooked: boolean;
    minScoreToSync: number;
  } | null;
};

type AIModelMetadataResponse = {
  kind?: "chat";
  provider?: string;
  models?: Array<{ id: string; label: string; provider: string }>;
};

type AIModelCatalogItem = {
  id: string;
  label: string;
  provider: string;
};

type LLMToolTestCheck = {
  name: string;
  label: string;
  passed: boolean;
  detail: string;
  durationMs?: number;
};

type LLMToolTestResult = {
  provider: string;
  model: string;
  mode: "mock" | "live";
  passed: boolean;
  durationMs: number;
  directChatPreview: string;
  finalReplyPreview: string;
  executedToolNames: string[];
  checks: LLMToolTestCheck[];
  error?: string;
};

type ReadinessStatus = "ready" | "needs_action" | "disabled" | "info";

type WorkspaceReadinessReport = {
  generatedAt: string;
  productionTrafficAllowed: boolean;
  summary: {
    ready: number;
    needsAction: number;
    disabled: number;
    info: number;
  };
  checks: Array<{
    key: string;
    label: string;
    status: ReadinessStatus;
    message: string;
    details?: Record<string, unknown>;
  }>;
};

type Tab =
  | "readiness"
  | "workspace"
  | "whatsapp"
  | "architecture"
  | "calling"
  | "ai"
  | "crm";

const VALID_TABS: Tab[] = [
  "readiness",
  "workspace",
  "whatsapp",
  "architecture",
  "calling",
  "ai",
  "crm",
];

const SETTINGS_TABS: Array<{ id: Tab; label: string; superAdminOnly?: boolean }> = [
  { id: "readiness", label: "Readiness" },
  { id: "workspace", label: "Workspace" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "ai", label: "Chat Assistant" },
  { id: "calling", label: "Call Assistant", superAdminOnly: true },
  { id: "crm", label: "CRM Sync", superAdminOnly: true },
  { id: "architecture", label: "Architecture", superAdminOnly: true },
];

export default function SettingsPage() {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<Tab>("readiness");
  const [operatorLoaded, setOperatorLoaded] = useState(false);
  const [operatorIsSuperAdmin, setOperatorIsSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [crmTesting, setCrmTesting] = useState(false);
  const [crmTestResult, setCrmTestResult] = useState<{
    connected: boolean;
    error?: string;
  } | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deletingWorkspace, setDeletingWorkspace] = useState(false);
  const [embeddedSignupLoading, setEmbeddedSignupLoading] = useState(false);
  const [metaLoading, setMetaLoading] = useState(false);
  const [metaLoadedOnce, setMetaLoadedOnce] = useState(false);
  const [metaError, setMetaError] = useState("");
  const [metaPhoneNumbers, setMetaPhoneNumbers] = useState<
    MetaPhoneNumberOption[]
  >([]);
  const [metaTemplates, setMetaTemplates] = useState<MetaTemplateOption[]>([]);
  const [selectedMetaTemplateId, setSelectedMetaTemplateId] = useState("");
  const [pageError, setPageError] = useState("");
  const [showWhatsAppAccessToken, setShowWhatsAppAccessToken] = useState(false);
  const [showWhatsAppWebhookSecret, setShowWhatsAppWebhookSecret] =
    useState(false);
  const [showYCloudApiKey, setShowYCloudApiKey] = useState(false);
  const [showAiApiKey, setShowAiApiKey] = useState(false);
  const [showCrmApiKey, setShowCrmApiKey] = useState(false);
  const [showCrmAccessToken, setShowCrmAccessToken] = useState(false);
  const [chatModelsLoading, setChatModelsLoading] = useState(false);
  const [chatModelsError, setChatModelsError] = useState("");
  const [chatModelsLoadedFor, setChatModelsLoadedFor] = useState("");
  const [llmTesting, setLlmTesting] = useState(false);
  const [llmTestResult, setLlmTestResult] =
    useState<LLMToolTestResult | null>(null);
  const [githubConnectLoading, setGithubConnectLoading] = useState(false);
  const [githubDisconnectLoading, setGithubDisconnectLoading] = useState(false);
  const [githubDeviceFlow, setGitHubDeviceFlow] =
    useState<GitHubDeviceFlowState | null>(null);
  const [chatModelOptions, setChatModelOptions] = useState<SelectOption[]>([]);
  const [readiness, setReadiness] = useState<WorkspaceReadinessReport | null>(null);

  const [workspaceName, setWorkspaceName] = useState("");
  const [workspaceDescription, setWorkspaceDescription] = useState("");
  const [savedAiProvider, setSavedAiProvider] = useState("OPENAI");
  const [savedAiHasCredential, setSavedAiHasCredential] = useState(false);
  const [businessProfile, setBusinessProfile] = useState({
    businessType: "",
    targetAudience: "",
    offerSummary: "",
    valueProposition: "",
    toneGuidelines: "",
    bookingInstructions: "",
    escalationInstructions: "",
    prohibitedClaims: "",
    supportedLanguages: "",
    timezone: "",
  });
  const [workspaceId, setWorkspaceId] = useState("");
  const [whatsappTokenRenewal, setWhatsappTokenRenewal] =
    useState<WhatsAppTokenRenewalState | null>(null);
  const [whatsappForm, setWhatsappForm] = useState({
    provider: "META",
    phoneNumberId: "",
    businessAccountId: "",
    metaAppId: "",
    accessToken: "",
    verifyToken: "",
    webhookSecret: "",
    displayPhoneNumber: "",
    ycloudApiKey: "",
    ycloudFromPhone: "",
    hasAccessToken: false,
    hasVerifyToken: false,
    hasWebhookSecret: false,
    hasYcloudApiKey: false,
    isActive: true,
    embeddedSignupCompleted: false,
  });
  const [aiForm, setAiForm] = useState({
    provider: "OPENAI",
    apiKey: "",
    model: getDefaultChatModelForProvider("OPENAI"),
    chatSystemPrompt: "",
    followUpPrompt: "",
    hasApiKey: false,
    githubModelsUserLogin: "",
    githubModelsTokenExpiresAt: "",
    hasGitHubConnection: false,
  });
  const [crmForm, setCrmForm] = useState({
    provider: "HUBSPOT",
    apiKey: "",
    instanceUrl: "",
    accessToken: "",
    hasApiKey: false,
    hasAccessToken: false,
    isActive: false,
    syncOnQualify: true,
    syncOnBooked: true,
    minScoreToSync: 70,
  });
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://yourdomain.com";
  const whatsappWebhookUrl = useMemo(
    () => `${origin}/api/webhooks/whatsapp`,
    [origin],
  );
  const chatModelFingerprint = useMemo(
    () =>
      buildModelFetchFingerprint({
        provider: aiForm.provider,
        apiKey: aiForm.apiKey,
        hasStoredKey: aiForm.hasApiKey,
        hasGitHubConnection: aiForm.hasGitHubConnection,
      }),
    [
      aiForm.apiKey,
      aiForm.hasApiKey,
      aiForm.hasGitHubConnection,
      aiForm.provider,
    ],
  );
  const canFetchChatModels = useMemo(
    () =>
      Boolean(
        aiForm.apiKey.trim() ||
        (aiForm.provider === "GITHUB" && aiForm.hasGitHubConnection) ||
        (aiForm.provider === savedAiProvider && aiForm.hasApiKey),
      ),
    [
      aiForm.apiKey,
      aiForm.hasApiKey,
      aiForm.hasGitHubConnection,
      aiForm.provider,
      savedAiProvider,
    ],
  );
  const effectiveChatModelOptions = useMemo(
    () => {
      const curatedOptions = getCuratedChatModelOptions(
        getNormalizedChatProvider(aiForm.provider),
      );
      return buildModelSelectOptions(
        curatedOptions,
        chatModelsLoadedFor === chatModelFingerprint ? chatModelOptions : [],
        aiForm.model,
        "Select a model",
      );
    },
    [
      aiForm.model,
      aiForm.provider,
      chatModelFingerprint,
      chatModelOptions,
      chatModelsLoadedFor,
    ],
  );
  const visibleSettingsTabs = useMemo(
    () =>
      SETTINGS_TABS.filter(
        (tab) => operatorIsSuperAdmin || !tab.superAdminOnly,
      ),
    [operatorIsSuperAdmin],
  );
  const metaPhoneNumberOptions = useMemo(
    () =>
      mergeCurrentOption(
        [
          { value: "", label: "Select a Meta phone number" },
          ...metaPhoneNumbers.map((phoneNumber) => ({
            value: phoneNumber.id,
            label: buildMetaPhoneNumberLabel(phoneNumber),
          })),
        ],
        whatsappForm.phoneNumberId,
      ),
    [metaPhoneNumbers, whatsappForm.phoneNumberId],
  );
  const metaTemplateOptions = useMemo(
    () => [
      {
        value: "",
        label: metaTemplates.length
          ? "Select a Meta template to inspect"
          : "No Meta templates loaded",
      },
      ...metaTemplates.map((template) => ({
        value: template.id,
        label: buildMetaTemplateLabel(template),
      })),
    ],
    [metaTemplates],
  );
  const selectedMetaPhoneNumber = useMemo(
    () =>
      metaPhoneNumbers.find(
        (phoneNumber) => phoneNumber.id === whatsappForm.phoneNumberId,
      ) || null,
    [metaPhoneNumbers, whatsappForm.phoneNumberId],
  );
  const selectedMetaTemplate = useMemo(
    () =>
      metaTemplates.find(
        (template) => template.id === selectedMetaTemplateId,
      ) || null,
    [metaTemplates, selectedMetaTemplateId],
  );
  const trimmedWhatsAppAccessToken = whatsappForm.accessToken.trim();
  const trimmedWhatsAppBusinessAccountId =
    whatsappForm.businessAccountId.trim();
  const isMetaWhatsAppProvider = whatsappForm.provider !== "YCLOUD";
  const canLoadWhatsAppMetadata = Boolean(
    isMetaWhatsAppProvider &&
      trimmedWhatsAppBusinessAccountId &&
      (trimmedWhatsAppAccessToken || whatsappForm.hasAccessToken),
  );
  const shouldAutoLoadWhatsAppMetadata = Boolean(
    isMetaWhatsAppProvider &&
      trimmedWhatsAppBusinessAccountId &&
      whatsappForm.hasAccessToken &&
      !trimmedWhatsAppAccessToken,
  );

  const loadPageData = useCallback(async () => {
    setLoading(true);
    setPageError("");
    try {
      const [settingsResponse, crmResponse, readinessResponse] = await Promise.all([
        fetch("/api/settings"),
        fetch("/api/crm"),
        fetch("/api/settings/readiness"),
      ]);
      const [settings, crm, readinessReport] = await Promise.all([
        readJsonResponse<SettingsResponse>(
          settingsResponse,
          "Failed to load settings",
        ),
        readJsonResponse<CrmConfigResponse>(
          crmResponse,
          "Failed to load CRM settings",
        ),
        readJsonResponse<WorkspaceReadinessReport>(
          readinessResponse,
          "Failed to load readiness report",
        ),
      ]);

      setWorkspaceName(settings.name || "");
      setOperatorIsSuperAdmin(Boolean(settings.operator?.isSuperAdmin));
      setOperatorLoaded(true);
      setReadiness(readinessReport);
      setWorkspaceDescription(settings.description || "");
      setWorkspaceId(settings.id || "");
      setBusinessProfile({
        businessType: settings.businessProfile?.businessType || "",
        targetAudience: settings.businessProfile?.targetAudience || "",
        offerSummary: settings.businessProfile?.offerSummary || "",
        valueProposition: settings.businessProfile?.valueProposition || "",
        toneGuidelines: settings.businessProfile?.toneGuidelines || "",
        bookingInstructions:
          settings.businessProfile?.bookingInstructions || "",
        escalationInstructions:
          settings.businessProfile?.escalationInstructions || "",
        prohibitedClaims: Array.isArray(
          settings.businessProfile?.prohibitedClaims,
        )
          ? settings.businessProfile.prohibitedClaims.join("\n")
          : "",
        supportedLanguages: Array.isArray(
          settings.businessProfile?.supportedLanguages,
        )
          ? settings.businessProfile.supportedLanguages.join(", ")
          : "",
        timezone: settings.businessProfile?.timezone || "",
      });

      setWhatsappForm((current) => ({
        ...current,
        provider: settings.whatsapp?.provider === "YCLOUD" ? "YCLOUD" : "META",
        phoneNumberId: settings.whatsapp?.phoneNumberId || "",
        businessAccountId: settings.whatsapp?.businessAccountId || "",
        metaAppId: settings.whatsapp?.metaAppId || "",
        displayPhoneNumber: settings.whatsapp?.displayPhoneNumber || "",
        accessToken: "",
        verifyToken: "",
        webhookSecret: "",
        ycloudApiKey: "",
        ycloudFromPhone: settings.whatsapp?.ycloudFromPhone || "",
        hasAccessToken: settings.whatsapp?.hasAccessToken ?? false,
        hasVerifyToken: settings.whatsapp?.hasVerifyToken ?? false,
        hasWebhookSecret: settings.whatsapp?.hasWebhookSecret ?? false,
        hasYcloudApiKey: settings.whatsapp?.hasYcloudApiKey ?? false,
        isActive: settings.whatsapp?.isActive ?? true,
        embeddedSignupCompleted:
          settings.whatsapp?.embeddedSignupCompleted ?? false,
      }));
      setWhatsappTokenRenewal(settings.whatsapp?.tokenRenewal || null);

      const storedAiProvider = settings.ai?.provider || "OPENAI";
      const userFacingAiProvider =
        normalizeUserFacingChatProvider(storedAiProvider);
      const storedModelBelongsToVisibleProvider =
        storedAiProvider === userFacingAiProvider;

      setAiForm({
        provider: userFacingAiProvider,
        apiKey: "",
        model: normalizeChatModelForProvider(
          getNormalizedChatProvider(userFacingAiProvider),
          storedModelBelongsToVisibleProvider ? settings.ai?.model : null,
        ),
        chatSystemPrompt: settings.ai?.chatSystemPrompt || "",
        followUpPrompt: settings.ai?.followUpPrompt || "",
        hasApiKey: !!settings.ai?.hasApiKey,
        githubModelsUserLogin:
          settings.aiConnection?.githubModelsUserLogin || "",
        githubModelsTokenExpiresAt:
          settings.aiConnection?.githubModelsTokenExpiresAt || "",
        hasGitHubConnection:
          settings.aiConnection?.hasGitHubConnection ?? false,
      });
      setGitHubDeviceFlow(null);
      setChatModelOptions([]);
      setChatModelsLoadedFor("");
      setChatModelsError("");
      setSavedAiProvider(userFacingAiProvider);
      setSavedAiHasCredential(!!settings.ai?.hasApiKey);

      if (crm.config) {
        const crmConfig = crm.config;
        setCrmForm((current) => ({
          ...current,
          provider: crmConfig.provider || "HUBSPOT",
          apiKey: "",
          instanceUrl: crmConfig.instanceUrl || "",
          accessToken: "",
          hasApiKey: crmConfig.hasApiKey ?? false,
          hasAccessToken: crmConfig.hasAccessToken ?? false,
          isActive: crmConfig.isActive || false,
          syncOnQualify: crmConfig.syncOnQualify ?? true,
          syncOnBooked: crmConfig.syncOnBooked ?? true,
          minScoreToSync: crmConfig.minScoreToSync ?? 70,
        }));
      } else {
        setCrmForm({
          provider: "HUBSPOT",
          apiKey: "",
          instanceUrl: "",
          accessToken: "",
          hasApiKey: false,
          hasAccessToken: false,
          isActive: false,
          syncOnQualify: true,
          syncOnBooked: true,
          minScoreToSync: 70,
        });
      }
    } catch (loadError) {
      setPageError(
        loadError instanceof Error
          ? loadError.message
          : "Failed to load settings",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const handleGitHubDisconnect = useCallback(() => {
    setGithubDisconnectLoading(true);
    void (async () => {
      try {
        const response = await fetch("/api/integrations/github/disconnect", {
          method: "POST",
        });
        const result = await readJsonResponse<{
          message?: string;
        }>(response, "Failed to remove the GitHub connection");

        setGitHubDeviceFlow(null);
        await loadPageData();
        toast.success(
          result.message || "GitHub connection removed from this workspace.",
        );
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "GitHub connection could not be removed.",
        );
      } finally {
        setGithubDisconnectLoading(false);
      }
    })();
  }, [loadPageData]);

  useEffect(() => {
    void loadPageData();
  }, [loadPageData]);

  useEffect(() => {
    setLlmTestResult(null);
  }, [aiForm.apiKey, aiForm.model, aiForm.provider]);

  useEffect(() => {
    const requestedTab = searchParams.get("tab");
    const normalizedTab = requestedTab === "vapi" ? "calling" : requestedTab;
    if (
      normalizedTab &&
      VALID_TABS.includes(normalizedTab as Tab) &&
      normalizedTab !== activeTab
    ) {
      setActiveTab(normalizedTab as Tab);
    }
  }, [activeTab, searchParams]);

  useEffect(() => {
    if (!operatorLoaded) {
      return;
    }
    if (!visibleSettingsTabs.some((tab) => tab.id === activeTab)) {
      setActiveTab("readiness");
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("tab", "readiness");
        window.history.replaceState({}, "", `${url.pathname}${url.search}`);
      }
    }
  }, [activeTab, operatorLoaded, visibleSettingsTabs]);

  useEffect(() => {
    const githubStatus = searchParams.get("github");
    if (!githubStatus) {
      return;
    }

    const githubMessage = searchParams.get("github_message");
    if (githubStatus === "connected") {
      toast.success(githubMessage || "GitHub connected.");
    } else {
      toast.error(githubMessage || "GitHub connection could not be completed.");
    }

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("github");
      url.searchParams.delete("github_message");
      window.history.replaceState({}, "", `${url.pathname}${url.search}`);
    }
  }, [searchParams]);

  const selectTab = useCallback((tab: Tab) => {
    setActiveTab(tab);

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab);
      window.history.replaceState({}, "", `${url.pathname}${url.search}`);
    }
  }, []);

  const loadWhatsAppMetadata = useCallback(
    async ({ silent = false }: { silent?: boolean } = {}) => {
      if (!canLoadWhatsAppMetadata) {
        setMetaError(
          silent
            ? ""
            : "Save a WhatsApp access token and business account ID before loading Meta metadata.",
        );
        return;
      }

      setMetaLoading(true);
      setMetaError("");
      try {
        const shouldUseDraftCredentials = Boolean(trimmedWhatsAppAccessToken);
        const response = await fetch("/api/integrations/whatsapp/metadata", {
          method: shouldUseDraftCredentials ? "POST" : "GET",
          headers: shouldUseDraftCredentials
            ? { "Content-Type": "application/json" }
            : undefined,
          body: shouldUseDraftCredentials
            ? JSON.stringify({
                accessToken: trimmedWhatsAppAccessToken,
                businessAccountId: trimmedWhatsAppBusinessAccountId,
              })
            : undefined,
        });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Failed to load Meta metadata");
        }

        const nextPhoneNumbers = Array.isArray(result.phoneNumbers)
          ? (result.phoneNumbers as MetaPhoneNumberOption[])
          : [];
        const nextTemplates = Array.isArray(result.templates)
          ? (result.templates as MetaTemplateOption[])
          : [];

        setMetaPhoneNumbers(nextPhoneNumbers);
        setMetaTemplates(nextTemplates);
        setSelectedMetaTemplateId((current) => {
          if (
            current &&
            nextTemplates.some((template) => template.id === current)
          ) {
            return current;
          }
          return nextTemplates[0]?.id || "";
        });
        setWhatsappForm((current) => {
          const matchingPhoneNumber = nextPhoneNumbers.find(
            (phoneNumber) =>
              phoneNumber.id ===
              (current.phoneNumberId || result.currentPhoneNumberId || ""),
          );

          return {
            ...current,
            phoneNumberId:
              current.phoneNumberId || result.currentPhoneNumberId || "",
            displayPhoneNumber:
              matchingPhoneNumber?.displayPhoneNumber ||
              current.displayPhoneNumber,
          };
        });
        setMetaLoadedOnce(true);
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Failed to load Meta metadata";
        setMetaError(message);
        setMetaLoadedOnce(true);
        if (!silent) {
          toast.error(message);
        }
      } finally {
        setMetaLoading(false);
      }
    },
    [
      canLoadWhatsAppMetadata,
      trimmedWhatsAppAccessToken,
      trimmedWhatsAppBusinessAccountId,
    ],
  );

  useEffect(() => {
    if (activeTab !== "whatsapp" || loading || metaLoading || metaLoadedOnce) {
      return;
    }

    if (!shouldAutoLoadWhatsAppMetadata) {
      return;
    }

    void loadWhatsAppMetadata({ silent: true });
  }, [
    activeTab,
    loadWhatsAppMetadata,
    loading,
    metaLoadedOnce,
    metaLoading,
    shouldAutoLoadWhatsAppMetadata,
  ]);

  const loadChatModels = useCallback(
    async ({ silent = false }: { silent?: boolean } = {}) => {
      setChatModelsLoading(true);
      setChatModelsError("");
      try {
        const response = await fetch("/api/integrations/ai/metadata", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "chat",
            provider: aiForm.provider,
            apiKey: aiForm.apiKey,
            model: aiForm.model,
          }),
        });
        const result = await readJsonResponse<AIModelMetadataResponse>(
          response,
          "Failed to load available chat models",
        );

        const nextOptions = Array.isArray(result.models)
          ? result.models
              .filter((model): model is AIModelCatalogItem =>
                Boolean(model?.id?.trim() && model?.label?.trim()),
              )
              .map((model) => ({
                value: model.id,
                label: model.label,
              }))
          : [];

        setChatModelOptions(nextOptions);
        setChatModelsLoadedFor(chatModelFingerprint);

        if (!aiForm.model.trim() && nextOptions.length) {
          setAiForm((current) =>
            current.model.trim()
              ? current
              : { ...current, model: nextOptions[0]!.value },
          );
        }
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Failed to load available chat models";
        setChatModelsError(message);
        setChatModelsLoadedFor(chatModelFingerprint);
        if (!silent) {
          toast.error(message);
        }
      } finally {
        setChatModelsLoading(false);
      }
    },
    [aiForm.apiKey, aiForm.model, aiForm.provider, chatModelFingerprint],
  );

  const handleGitHubConnect = useCallback(() => {
    setGithubConnectLoading(true);
    void (async () => {
      try {
        const response = await fetch("/api/integrations/github/device/start", {
          method: "POST",
        });
        const result = await readJsonResponse<{
          verificationUri: string;
          userCode: string;
          intervalSeconds: number;
          expiresAt: string;
        }>(response, "Failed to start GitHub device login");

        setGitHubDeviceFlow({
          verificationUri: result.verificationUri,
          userCode: result.userCode,
          expiresAt: result.expiresAt,
          retryAfterSeconds: result.intervalSeconds,
          status: "waiting",
          message: "Waiting for GitHub authorization to complete.",
        });
        void navigator.clipboard
          .writeText(result.userCode)
          .catch(() => undefined);
        window.open(result.verificationUri, "_blank", "noopener,noreferrer");
        toast.success(
          "GitHub device login started. The one-time code was copied.",
        );
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "GitHub device login could not be started.",
        );
      } finally {
        setGithubConnectLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!githubDeviceFlow || githubDeviceFlow.status !== "waiting") {
      return;
    }

    const expiresAt = new Date(githubDeviceFlow.expiresAt).getTime();
    if (Number.isNaN(expiresAt) || expiresAt <= Date.now()) {
      setGitHubDeviceFlow((current) =>
        current
          ? {
              ...current,
              status: "error",
              message:
                "GitHub device login expired before it completed. Start it again.",
            }
          : current,
      );
      return;
    }

    const timeoutId = window.setTimeout(
      () => {
        void (async () => {
          try {
            const response = await fetch(
              "/api/integrations/github/device/poll",
              {
                method: "POST",
              },
            );
            const result = await response.json();

            if (!response.ok) {
              throw new Error(
                typeof result?.error === "string"
                  ? result.error
                  : "GitHub device login could not be completed.",
              );
            }

            if (result?.status === "pending") {
              setGitHubDeviceFlow((current) =>
                current
                  ? {
                      ...current,
                      retryAfterSeconds:
                        typeof result.retryAfterSeconds === "number"
                          ? result.retryAfterSeconds
                          : current.retryAfterSeconds,
                      message:
                        typeof result.message === "string"
                          ? result.message
                          : current.message,
                    }
                  : current,
              );
              return;
            }

            if (result?.status === "connected") {
              setGitHubDeviceFlow((current) =>
                current
                  ? {
                      ...current,
                      status: "connected",
                      message:
                        typeof result.message === "string"
                          ? result.message
                          : "GitHub connected.",
                    }
                  : current,
              );
              await loadPageData();
              toast.success(
                typeof result.message === "string"
                  ? result.message
                  : "GitHub connected.",
              );
              return;
            }

            throw new Error(
              "GitHub device login returned an unexpected response.",
            );
          } catch (error) {
            const message =
              error instanceof Error
                ? error.message
                : "GitHub device login could not be completed.";
            setGitHubDeviceFlow((current) =>
              current
                ? {
                    ...current,
                    status: "error",
                    message,
                  }
                : current,
            );
            toast.error(message);
          }
        })();
      },
      Math.max(1, githubDeviceFlow.retryAfterSeconds) * 1000,
    );

    return () => window.clearTimeout(timeoutId);
  }, [githubDeviceFlow, loadPageData]);

  useEffect(() => {
    if (
      activeTab !== "ai" ||
      loading ||
      chatModelsLoading ||
      !canFetchChatModels
    ) {
      return;
    }

    if (chatModelsLoadedFor === chatModelFingerprint) {
      return;
    }

    void loadChatModels({ silent: true });
  }, [
    activeTab,
    canFetchChatModels,
    chatModelFingerprint,
    chatModelsLoadedFor,
    chatModelsLoading,
    loadChatModels,
    loading,
  ]);

  async function saveWorkspace() {
    await saveSettingsSection("workspace", {
      name: workspaceName,
      description: workspaceDescription,
      businessProfile: {
        businessType: businessProfile.businessType,
        targetAudience: businessProfile.targetAudience,
        offerSummary: businessProfile.offerSummary,
        valueProposition: businessProfile.valueProposition,
        toneGuidelines: businessProfile.toneGuidelines,
        bookingInstructions: businessProfile.bookingInstructions,
        escalationInstructions: businessProfile.escalationInstructions,
        prohibitedClaims: parseLines(businessProfile.prohibitedClaims),
        supportedLanguages: parseDelimitedList(
          businessProfile.supportedLanguages,
        ),
        timezone: businessProfile.timezone,
      },
    });
  }

  async function saveWhatsApp() {
    const saved = await saveSettingsSection("whatsapp", whatsappForm);
    if (!saved) {
      return;
    }

    setMetaLoadedOnce(false);
    await loadPageData();
  }

  async function saveAI() {
    const saved = await saveSettingsSection("ai", {
      provider: aiForm.provider,
      apiKey: aiForm.apiKey,
      model: aiForm.model,
      chatSystemPrompt: aiForm.chatSystemPrompt,
      followUpPrompt: aiForm.followUpPrompt,
    });
    if (saved) {
      setAiForm((current) => ({
        ...current,
        apiKey: "",
        hasApiKey:
          current.provider === "GITHUB"
            ? current.hasGitHubConnection || Boolean(current.apiKey.trim())
            : current.hasApiKey || Boolean(current.apiKey.trim()),
      }));
      setSavedAiProvider(aiForm.provider);
      setSavedAiHasCredential(
        aiForm.provider === "GITHUB"
          ? aiForm.hasGitHubConnection || Boolean(aiForm.apiKey.trim())
          : aiForm.hasApiKey || Boolean(aiForm.apiKey.trim()),
      );
      setChatModelsLoadedFor("");
      setLlmTestResult(null);
    }
  }

  async function testLlmConnection() {
    setLlmTesting(true);
    setLlmTestResult(null);
    try {
      const response = await fetch("/api/integrations/ai/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: aiForm.provider,
          apiKey: aiForm.apiKey,
          model: aiForm.model,
        }),
      });
      const result = await readJsonResponse<LLMToolTestResult>(
        response,
        "Failed to test LLM connection",
      );

      setLlmTestResult(result);
      if (result.passed) {
        toast.success("LLM and tool-calling test passed.");
      } else {
        toast.error(result.error || "LLM tool-calling test failed.");
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to test LLM connection";
      setLlmTestResult({
        provider: aiForm.provider,
        model: aiForm.model,
        mode: "live",
        passed: false,
        durationMs: 0,
        directChatPreview: "",
        finalReplyPreview: "",
        executedToolNames: [],
        checks: [],
        error: message,
      });
      toast.error(message);
    } finally {
      setLlmTesting(false);
    }
  }

  async function refreshReadinessReport() {
    const response = await fetch("/api/settings/readiness");
    const report = await readJsonResponse<WorkspaceReadinessReport>(
      response,
      "Failed to refresh readiness report",
    );
    setReadiness(report);
  }

  async function saveSettingsSection(
    section: string,
    payload: Record<string, unknown>,
  ) {
    setSaving(section);
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section, ...payload }),
      });
      const result = await readJsonResponse<{
        warning?: string;
        message?: string;
        tokenRenewal?: unknown;
      }>(response, "Failed to save settings");

      if (result.warning) {
        toast.warning(result.warning);
      } else if (result.message) {
        toast.success(result.message);
      } else {
        toast.success("Settings saved");
      }
      await refreshReadinessReport();
      return result;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save");
      return false;
    } finally {
      setSaving(null);
    }
  }

  async function saveCrm() {
    setSaving("crm");
    try {
      const response = await fetch("/api/crm", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(crmForm),
      });
      await readJsonResponse(response, "Failed to save CRM config");
      setCrmForm((current) => ({
        ...current,
        apiKey: "",
        accessToken: "",
        hasApiKey: current.hasApiKey || Boolean(current.apiKey.trim()),
        hasAccessToken:
          current.hasAccessToken || Boolean(current.accessToken.trim()),
      }));
      toast.success("CRM settings saved");
      await refreshReadinessReport();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save CRM",
      );
    } finally {
      setSaving(null);
    }
  }

  async function testCrmConnection() {
    setCrmTesting(true);
    setCrmTestResult(null);
    try {
      const response = await fetch("/api/crm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: crmForm.provider,
          apiKey: crmForm.apiKey,
          instanceUrl: crmForm.instanceUrl || undefined,
          accessToken: crmForm.accessToken || undefined,
        }),
      });
      const result = await readJsonResponse<{
        connected: boolean;
        error?: string;
      }>(response, "Failed to test CRM connection");
      setCrmTestResult(result);
      if (result.connected) {
        toast.success("CRM connection successful");
      } else {
        toast.error(result.error || "CRM connection failed");
      }
    } catch {
      setCrmTestResult({ connected: false, error: "Network error" });
      toast.error("Failed to test CRM connection");
    } finally {
      setCrmTesting(false);
    }
  }

  async function deleteWorkspace() {
    if (deleteConfirmation !== "DELETE WORKSPACE") {
      toast.error('Type "DELETE WORKSPACE" to confirm');
      return;
    }

    setDeletingWorkspace(true);
    try {
      const response = await fetch("/api/workspaces", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          confirmation: deleteConfirmation,
        }),
      });

      const result = await readJsonResponse<{
        nextWorkspaceId?: string | null;
      }>(response, "Failed to delete workspace");

      toast.success("Workspace deleted");
      window.location.href = result.nextWorkspaceId
        ? "/dashboard"
        : "/admin/customers";
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to delete workspace",
      );
      setDeletingWorkspace(false);
    }
  }

  const startEmbeddedSignup = useCallback(async () => {
    setEmbeddedSignupLoading(true);
    try {
      const metaAppId = whatsappForm.metaAppId.trim();
      const appSecret = whatsappForm.webhookSecret.trim();

      if (!metaAppId) {
        toast.error("Enter the workspace Meta App ID first.");
        setEmbeddedSignupLoading(false);
        return;
      }

      if (!appSecret) {
        toast.error("Enter the workspace Meta App Secret/Webhook Secret first.");
        setEmbeddedSignupLoading(false);
        return;
      }

      if (!(window as any).FB) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://connect.facebook.net/en_US/sdk.js";
          script.onload = () => {
            (window as any).FB.init({
              appId: metaAppId,
              cookie: true,
              xfbml: true,
              version: "v21.0",
            });
            resolve();
          };
          script.onerror = reject;
          document.body.appendChild(script);
        });
      }

      (window as any).FB.login(
        async (response: any) => {
          if (!response.authResponse?.code) {
            toast.error("WhatsApp signup was cancelled");
            setEmbeddedSignupLoading(false);
            return;
          }

          try {
            const exchangeResp = await fetch("/api/whatsapp/embedded-signup", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                code: response.authResponse.code,
                metaAppId,
                appSecret,
              }),
            });
            const result = await readJsonResponse<{
              phoneNumberId?: string;
              wabaId?: string;
              displayPhoneNumber?: string;
              verifyToken?: string;
            }>(exchangeResp, "Failed to complete WhatsApp signup");

            toast.success("WhatsApp Business connected successfully");
            setWhatsappForm((current) => ({
              ...current,
              phoneNumberId: result.phoneNumberId || current.phoneNumberId,
              businessAccountId: result.wabaId || current.businessAccountId,
              metaAppId: metaAppId || current.metaAppId,
              displayPhoneNumber:
                result.displayPhoneNumber || current.displayPhoneNumber,
              verifyToken: result.verifyToken || current.verifyToken,
              hasAccessToken: true,
              hasVerifyToken:
                current.hasVerifyToken || Boolean(result.verifyToken),
              embeddedSignupCompleted: true,
            }));
            setMetaLoadedOnce(false);
            await loadPageData();
          } catch (error) {
            toast.error(
              error instanceof Error
                ? error.message
                : "Failed to complete WhatsApp signup",
            );
          } finally {
            setEmbeddedSignupLoading(false);
          }
        },
        {
          response_type: "code",
          override_default_response_type: true,
          extras: {
            setup: {},
            featureType: "",
            sessionInfoVersion: "3",
          },
        },
      );
    } catch {
      toast.error("Failed to start WhatsApp Embedded Signup");
      setEmbeddedSignupLoading(false);
    }
  }, [loadPageData, whatsappForm.metaAppId, whatsappForm.webhookSecret]);

  if (loading) {
    return <div className="h-96 animate-pulse rounded-2xl bg-card" />;
  }

  if (pageError) {
    return (
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Settings</h1>
            <p className="text-sm text-muted-foreground">
              Configure the passive income generator, riding the AI era, for WhatsApp, Vapi, AI
              prompts, and CRM sync.
            </p>
          </div>
          <button
            onClick={() => void loadPageData()}
            className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
        </div>
        <div className="rounded-2xl border bg-card p-8 text-center">
          <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
          <p className="font-medium">Settings could not be loaded</p>
          <p className="mt-1 text-sm text-muted-foreground">{pageError}</p>
        </div>
      </div>
    );
  }

  const workspaceReady = Boolean(
    workspaceName.trim() &&
    businessProfile.businessType.trim() &&
    businessProfile.timezone.trim(),
  );
  const workspaceCanSave = Boolean(workspaceName.trim());
  const whatsappHasAccessToken = Boolean(
    whatsappForm.hasAccessToken || whatsappForm.accessToken.trim(),
  );
  const whatsappHasVerification = Boolean(
    whatsappForm.embeddedSignupCompleted ||
    whatsappForm.hasVerifyToken ||
    whatsappForm.verifyToken.trim(),
  );
  const whatsappHasWebhookSecret = Boolean(
    whatsappForm.hasWebhookSecret || whatsappForm.webhookSecret.trim(),
  );
  const whatsappHasYCloudKey = Boolean(
    whatsappForm.hasYcloudApiKey || whatsappForm.ycloudApiKey.trim(),
  );
  const ycloudWhatsAppReady = Boolean(
    whatsappHasYCloudKey && whatsappForm.ycloudFromPhone.trim(),
  );
  const metaWhatsAppReady = Boolean(
    whatsappHasAccessToken &&
      whatsappHasWebhookSecret &&
      whatsappForm.phoneNumberId.trim() &&
      whatsappForm.businessAccountId.trim() &&
      whatsappHasVerification,
  );
  const whatsappReady = Boolean(
    !whatsappForm.isActive ||
      (whatsappForm.provider === "YCLOUD"
        ? ycloudWhatsAppReady
        : metaWhatsAppReady),
  );
  const whatsappCanSave = Boolean(
    !whatsappForm.isActive ||
      (whatsappForm.provider === "YCLOUD"
        ? ycloudWhatsAppReady
        : metaWhatsAppReady),
  );
  const aiReady = Boolean(
    aiForm.provider &&
    aiForm.model &&
    (aiForm.hasApiKey ||
      aiForm.apiKey.trim() ||
      (aiForm.provider === "GITHUB" && aiForm.hasGitHubConnection)),
  );
  const aiCanSave = aiReady;
  const canTestLlmConnection = Boolean(aiReady && aiForm.model.trim());
  const crmReady = Boolean(
    !crmForm.isActive ||
    (crmForm.provider.trim() &&
      (crmForm.apiKey.trim() ||
        crmForm.accessToken.trim() ||
        crmForm.hasApiKey ||
        crmForm.hasAccessToken)),
  );
  const crmCanSave = Boolean(
    !crmForm.isActive ||
    (crmForm.provider.trim() &&
      (crmForm.apiKey.trim() ||
        crmForm.accessToken.trim() ||
        crmForm.hasApiKey ||
        crmForm.hasAccessToken)),
  );
  const crmCanTest = Boolean(
    crmForm.provider.trim() && (crmForm.apiKey.trim() || crmForm.hasApiKey),
  );

  const renderReadinessTab = () => (
    <div className="space-y-5">
      <div>
        <h3 className="font-semibold">Production Readiness</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          One workspace-level gate for WhatsApp, Priya, workers, routing, knowledge,
          assets, calling, storage, and CRM.
        </p>
      </div>

      {!readiness ? (
        <div className="rounded-2xl border bg-muted/30 p-5 text-sm text-muted-foreground">
          Readiness report is loading.
        </div>
      ) : (
        <>
          <div
            className={`rounded-2xl border p-5 ${
              readiness.productionTrafficAllowed
                ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                : "border-amber-200 bg-amber-50 text-amber-950"
            }`}
          >
            <p className="text-sm font-semibold">
              {readiness.productionTrafficAllowed
                ? "Production traffic allowed"
                : "Production traffic needs attention"}
            </p>
            <p className="mt-1 text-sm">
              {readiness.summary.ready} ready, {readiness.summary.needsAction} need action,
              {" "}{readiness.summary.disabled} disabled.
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {readiness.checks.map((check) => (
              <div key={check.key} className="rounded-2xl border bg-background p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">{check.label}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {check.message}
                    </p>
                  </div>
                  <ReadinessBadge status={check.status} />
                </div>
              </div>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            Last checked {formatDateTimeLabel(readiness.generatedAt)}.
          </p>
        </>
      )}
    </div>
  );

  const renderWorkspaceTab = () => (
          <div className="space-y-5">
            {!workspaceReady ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Complete the workspace name, business type, and timezone so the
                chat, follow-up, and AI calling layers all receive stable business
                context.
              </div>
            ) : null}

            <div>
              <label className="text-sm font-medium text-muted-foreground">
                Workspace Name
              </label>
              <input
                value={workspaceName}
                onChange={(event) => setWorkspaceName(event.target.value)}
                className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm"
              />
            </div>

            <TextAreaField
              label="Business Description"
              value={workspaceDescription}
              rows={4}
              onChange={setWorkspaceDescription}
              placeholder="Short description of the business, services, market, and how you help customers."
            />

            <RouteBlock
              label="Workspace ID"
              value={workspaceId}
              helperText="Useful for debugging integrations, prompt preview, and support."
            />

            <div className="grid gap-4 md:grid-cols-2">
              <Field
                label="Business Type"
                value={businessProfile.businessType}
                onChange={(value) =>
                  setBusinessProfile((current) => ({
                    ...current,
                    businessType: value,
                  }))
                }
              />
              <SelectField
                label="Timezone"
                value={businessProfile.timezone}
                options={mergeCurrentOption(
                  WORKSPACE_TIMEZONE_OPTIONS,
                  businessProfile.timezone,
                )}
                onChange={(value) =>
                  setBusinessProfile((current) => ({
                    ...current,
                    timezone: value,
                  }))
                }
              />
            </div>

            <TextAreaField
              label="Target Audience"
              value={businessProfile.targetAudience}
              rows={3}
              onChange={(value) =>
                setBusinessProfile((current) => ({
                  ...current,
                  targetAudience: value,
                }))
              }
              placeholder="Who the ideal customer is, what role they have, and what they care about."
            />

            <TextAreaField
              label="Offer Summary"
              value={businessProfile.offerSummary}
              rows={3}
              onChange={(value) =>
                setBusinessProfile((current) => ({
                  ...current,
                  offerSummary: value,
                }))
              }
              placeholder="What products or services are being offered."
            />

            <TextAreaField
              label="Value Proposition"
              value={businessProfile.valueProposition}
              rows={3}
              onChange={(value) =>
                setBusinessProfile((current) => ({
                  ...current,
                  valueProposition: value,
                }))
              }
              placeholder="Why customers choose this business and what outcomes it delivers."
            />

            <TextAreaField
              label="Tone Guidelines"
              value={businessProfile.toneGuidelines}
              rows={3}
              onChange={(value) =>
                setBusinessProfile((current) => ({
                  ...current,
                  toneGuidelines: value,
                }))
              }
              placeholder="How the agents should sound in chat, follow-up, and calls."
            />

            <TextAreaField
              label="Booking Instructions"
              value={businessProfile.bookingInstructions}
              rows={3}
              onChange={(value) =>
                setBusinessProfile((current) => ({
                  ...current,
                  bookingInstructions: value,
                }))
              }
              placeholder="Rules for when and how the AI should try to book."
            />

            <TextAreaField
              label="Escalation Instructions"
              value={businessProfile.escalationInstructions}
              rows={3}
              onChange={(value) =>
                setBusinessProfile((current) => ({
                  ...current,
                  escalationInstructions: value,
                }))
              }
              placeholder="When to involve a human or stop autonomous handling."
            />

            <TextAreaField
              label="Prohibited Claims"
              value={businessProfile.prohibitedClaims}
              rows={3}
              onChange={(value) =>
                setBusinessProfile((current) => ({
                  ...current,
                  prohibitedClaims: value,
                }))
              }
              placeholder="One forbidden claim per line."
            />

            <TextAreaField
              label="Supported Languages"
              value={businessProfile.supportedLanguages}
              rows={2}
              onChange={(value) =>
                setBusinessProfile((current) => ({
                  ...current,
                  supportedLanguages: value,
                }))
              }
              placeholder="Comma-separated, for example: English, Hindi"
            />

            <button
              onClick={saveWorkspace}
              disabled={saving === "workspace" || !workspaceCanSave}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {saving === "workspace" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Workspace
            </button>

            <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-5">
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-destructive/10 p-2 text-destructive">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div className="flex-1 space-y-4">
                  <div>
                    <h3 className="font-semibold">Delete Workspace</h3>
                    <p className="text-sm text-muted-foreground">
                      This removes leads, conversations, bookings, sequences,
                      knowledge bases, and integration settings.
                    </p>
                  </div>
                  <input
                    value={deleteConfirmation}
                    onChange={(event) =>
                      setDeleteConfirmation(event.target.value)
                    }
                    placeholder='Type "DELETE WORKSPACE"'
                    className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
                  />
                  <button
                    onClick={deleteWorkspace}
                    disabled={deletingWorkspace}
                    className="inline-flex items-center gap-2 rounded-xl bg-destructive px-4 py-2.5 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
                  >
                    {deletingWorkspace ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                    Delete Workspace
                  </button>
                </div>
              </div>
            </div>
          </div>
  );

  const renderWhatsAppTab = () => (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Wifi className="h-5 w-5 text-emerald-500" />
                  <h3 className="font-semibold">WhatsApp Configuration</h3>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Connect the client WhatsApp number and enable the AI chatbot
                  channel.
                </p>
              </div>
              {isMetaWhatsAppProvider ? (
                <button
                  onClick={startEmbeddedSignup}
                  disabled={embeddedSignupLoading}
                  className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
                >
                  {embeddedSignupLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ExternalLink className="h-4 w-4" />
                  )}
                  Embedded Signup
                </button>
              ) : null}
            </div>

            {whatsappForm.isActive && !whatsappReady ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                {whatsappForm.provider === "YCLOUD"
                  ? "Finish the YCloud API key and sender phone number before leaving this channel active."
                  : "Finish the phone number ID, WhatsApp Business Account ID, access token, webhook secret, and verification setup before leaving this channel active."}
              </div>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2">
              <SelectField
                label="WhatsApp Provider"
                value={whatsappForm.provider}
                options={[
                  { value: "META", label: "Meta Cloud API" },
                  { value: "YCLOUD", label: "YCloud Direct API" },
                ]}
                onChange={(value) =>
                  setWhatsappForm((current) => ({
                    ...current,
                    provider: value,
                  }))
                }
              />
              <Field
                label="Display Number"
                value={whatsappForm.displayPhoneNumber}
                onChange={(value) =>
                  setWhatsappForm((current) => ({
                    ...current,
                    displayPhoneNumber: value,
                  }))
                }
              />
              {whatsappForm.provider === "YCLOUD" ? (
                <>
                  <Field
                    label="YCloud Sender Phone"
                    value={whatsappForm.ycloudFromPhone}
                    placeholder="+919876543210"
                    onChange={(value) =>
                      setWhatsappForm((current) => ({
                        ...current,
                        ycloudFromPhone: value,
                      }))
                    }
                  />
                  <SecretField
                    label="YCloud API Key"
                    value={whatsappForm.ycloudApiKey}
                    placeholder={
                      whatsappForm.hasYcloudApiKey
                        ? "Stored securely. Enter only to replace it."
                        : "Paste the YCloud API key"
                    }
                    shown={showYCloudApiKey}
                    onToggle={() => setShowYCloudApiKey((current) => !current)}
                    onChange={(value) =>
                      setWhatsappForm((current) => ({
                        ...current,
                        ycloudApiKey: value,
                      }))
                    }
                  />
                </>
              ) : (
                <>
              <Field
                label="Phone Number ID"
                value={whatsappForm.phoneNumberId}
                onChange={(value) =>
                  setWhatsappForm((current) => ({
                    ...current,
                    phoneNumberId: value,
                  }))
                }
              />
              <Field
                label="Business Account ID"
                value={whatsappForm.businessAccountId}
                onChange={(value) =>
                  setWhatsappForm((current) => ({
                    ...current,
                    businessAccountId: value,
                  }))
                }
              />
              <Field
                label="Meta App ID"
                value={whatsappForm.metaAppId}
                placeholder="Enter the Meta App ID for this workspace"
                onChange={(value) =>
                  setWhatsappForm((current) => ({
                    ...current,
                    metaAppId: value,
                  }))
                }
              />
              <SecretField
                label="Access Token"
                value={whatsappForm.accessToken}
                placeholder={
                  whatsappForm.hasAccessToken
                    ? "Stored securely. Enter only to replace it."
                    : "Enter the Meta access token"
                }
                shown={showWhatsAppAccessToken}
                onToggle={() =>
                  setShowWhatsAppAccessToken((current) => !current)
                }
                onChange={(value) =>
                  setWhatsappForm((current) => ({
                    ...current,
                    accessToken: value,
                  }))
                }
              />
              <Field
                label="Verify Token"
                value={whatsappForm.verifyToken}
                placeholder={
                  whatsappForm.hasVerifyToken
                    ? "Stored securely. Enter only to replace it."
                    : "Create the verify token you will also paste into Meta"
                }
                onChange={(value) =>
                  setWhatsappForm((current) => ({
                    ...current,
                    verifyToken: value,
                  }))
                }
              />
              <SecretField
                label="Webhook Secret"
                value={whatsappForm.webhookSecret}
                placeholder={
                  whatsappForm.hasWebhookSecret
                    ? "Stored securely. Enter only to replace it."
                    : "Paste the Meta app secret"
                }
                shown={showWhatsAppWebhookSecret}
                onToggle={() =>
                  setShowWhatsAppWebhookSecret((current) => !current)
                }
                onChange={(value) =>
                  setWhatsappForm((current) => ({
                    ...current,
                    webhookSecret: value,
                  }))
                }
              />
                </>
              )}
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={whatsappForm.isActive}
                onChange={(event) =>
                  setWhatsappForm((current) => ({
                    ...current,
                    isActive: event.target.checked,
                  }))
                }
              />
              WhatsApp active
            </label>

            {isMetaWhatsAppProvider ? (
            <div className="space-y-4 rounded-2xl border p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <h4 className="font-medium">Meta Discovery</h4>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Pull phone numbers and approved templates from Meta, then
                    select them here instead of copying IDs by hand.
                  </p>
                </div>
                <button
                  onClick={() => void loadWhatsAppMetadata()}
                  disabled={metaLoading || !canLoadWhatsAppMetadata}
                  className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
                >
                  {metaLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  Load Meta Numbers & Templates
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <SelectField
                  label="Meta Phone Number"
                  value={whatsappForm.phoneNumberId}
                  options={metaPhoneNumberOptions}
                  onChange={(value) => {
                    const phoneNumber = metaPhoneNumbers.find(
                      (item) => item.id === value,
                    );
                    setWhatsappForm((current) => ({
                      ...current,
                      phoneNumberId: value,
                      displayPhoneNumber:
                        phoneNumber?.displayPhoneNumber ||
                        current.displayPhoneNumber,
                    }));
                  }}
                />
                <SelectField
                  label="Meta Template"
                  value={selectedMetaTemplateId}
                  options={metaTemplateOptions}
                  onChange={setSelectedMetaTemplateId}
                />
              </div>

              {metaError ? (
                <p className="text-sm text-destructive">{metaError}</p>
              ) : null}

              {selectedMetaPhoneNumber ? (
                <div className="rounded-xl bg-accent/50 p-4 text-sm">
                  <p className="font-medium">
                    {selectedMetaPhoneNumber.displayPhoneNumber}
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Verified name:{" "}
                    {selectedMetaPhoneNumber.verifiedName || "Not available"}
                  </p>
                  <p className="text-muted-foreground">
                    Quality:{" "}
                    {selectedMetaPhoneNumber.qualityRating || "Unknown"} |
                    Status: {selectedMetaPhoneNumber.status || "Unknown"}
                  </p>
                </div>
              ) : null}

              {selectedMetaTemplate ? (
                <div className="space-y-3 rounded-xl bg-accent/50 p-4 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">
                      {selectedMetaTemplate.name}
                    </span>
                    <span className="rounded-full bg-background px-2 py-1 text-xs">
                      {selectedMetaTemplate.status || "Unknown status"}
                    </span>
                    <span className="rounded-full bg-background px-2 py-1 text-xs">
                      {selectedMetaTemplate.category || "No category"}
                    </span>
                    <span className="rounded-full bg-background px-2 py-1 text-xs">
                      {selectedMetaTemplate.language || "No language"}
                    </span>
                    <span className="rounded-full bg-background px-2 py-1 text-xs">
                      {selectedMetaTemplate.existsLocally
                        ? "Saved in local template library"
                        : "Remote only"}
                    </span>
                  </div>

                  {selectedMetaTemplate.headerText ? (
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Header
                      </p>
                      <p className="mt-1 whitespace-pre-wrap">
                        {selectedMetaTemplate.headerText}
                      </p>
                    </div>
                  ) : null}

                  {selectedMetaTemplate.bodyText ? (
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Body
                      </p>
                      <p className="mt-1 whitespace-pre-wrap">
                        {selectedMetaTemplate.bodyText}
                      </p>
                    </div>
                  ) : null}

                  {selectedMetaTemplate.footerText ? (
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Footer
                      </p>
                      <p className="mt-1 whitespace-pre-wrap">
                        {selectedMetaTemplate.footerText}
                      </p>
                    </div>
                  ) : null}

                  <p className="text-xs text-muted-foreground">
                    Template variables:{" "}
                    {selectedMetaTemplate.variableTokens.length
                      ? selectedMetaTemplate.variableTokens.join(", ")
                      : "None detected"}
                  </p>
                </div>
              ) : null}
            </div>
            ) : null}

            {isMetaWhatsAppProvider ? (
              <>
            <div className="rounded-2xl border border-dashed bg-accent/40 p-4">
              <p className="text-sm font-medium">Meta dashboard values</p>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <RouteBlock
                  label="Webhook URL"
                  value={whatsappWebhookUrl}
                  helperText="Paste this into Meta Developer webhook configuration."
                />
                <RouteBlock
                  label="Verify Token"
                  value="Use the same Verify Token you save below."
                  helperText="Meta will only use this during the webhook verification handshake."
                />
                <RouteBlock
                  label="Webhook Secret"
                  value="Use your Meta app secret here and save the same value below."
                  helperText="This should match your Meta app secret so webhook signatures can be verified."
                />
                <RouteBlock
                  label="Phone Number + WABA IDs"
                  value="Copy the Phone Number ID and Business Account ID from Meta into this form."
                  helperText="You can also use Meta Discovery above once credentials are saved."
                />
              </div>
            </div>

            {whatsappForm.embeddedSignupCompleted ? (
              <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
                Embedded signup completed
              </div>
            ) : null}

            <div className="rounded-2xl border bg-card/60 p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <h4 className="font-medium">Meta Token Renewal</h4>
                  <p className="mt-1 text-sm text-muted-foreground">
                    The backend cron checks the saved token and renews it before
                    Meta reports it close to expiry.
                  </p>
                </div>
                <span
                  className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-xs font-medium ${getTokenRenewalStatusClass(
                    whatsappTokenRenewal?.status,
                  )}`}
                >
                  {getTokenRenewalStatusLabel(whatsappTokenRenewal?.status)}
                </span>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <TokenRenewalStat
                  label="Expires"
                  value={
                    whatsappTokenRenewal?.status === "NON_EXPIRING"
                      ? "No expiry"
                      : formatOptionalDateTime(whatsappTokenRenewal?.expiresAt)
                  }
                />
                <TokenRenewalStat
                  label="Last checked"
                  value={formatOptionalDateTime(
                    whatsappTokenRenewal?.lastCheckedAt,
                  )}
                />
                <TokenRenewalStat
                  label="Last renewed"
                  value={formatOptionalDateTime(
                    whatsappTokenRenewal?.lastRenewedAt,
                  )}
                />
              </div>

              {whatsappTokenRenewal?.error ? (
                <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  {whatsappTokenRenewal.error}
                </p>
              ) : null}

              <div className="mt-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Recent renewal logs
                </p>
                {whatsappTokenRenewal?.logs?.length ? (
                  <div className="mt-2 space-y-2">
                    {whatsappTokenRenewal.logs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-xl bg-background px-3 py-2 text-sm"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium">
                            {getTokenRenewalStatusLabel(log.status)}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {formatDateTimeLabel(log.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 text-muted-foreground">
                          {log.message || formatRenewalAction(log.action)}
                        </p>
                        {log.nextExpiresAt ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            Next expiry: {formatDateTimeLabel(log.nextExpiresAt)}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">
                    No renewal has been logged yet.
                  </p>
                )}
              </div>
            </div>
              </>
            ) : (
              <div className="rounded-2xl border border-dashed bg-accent/40 p-4 text-sm text-muted-foreground">
                YCloud direct send is used for outbound WhatsApp messages. Keep your Meta webhook active separately if inbound messages still arrive through Meta.
              </div>
            )}

            <button
              onClick={saveWhatsApp}
              disabled={saving === "whatsapp" || !whatsappCanSave}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {saving === "whatsapp" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save WhatsApp Config
            </button>
          </div>
  );

  const renderAiTab = () => (
          <div className="space-y-5">
            <div className="flex items-center gap-2">
              <Cpu className="h-5 w-5 text-primary" />
              <h3 className="font-semibold">Priya Provider And Prompt Layers</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Configure the model and the workspace-editable Priya layer. The
              app automatically attaches lead context, compact memory,
              knowledge matches, and the read-only app-bound tool/finalizer
              contract.
            </p>

            {!aiReady ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Choose the provider and model, then connect GitHub Copilot or
                save the provider API key before relying on the WhatsApp AI
                flows.
              </div>
            ) : null}

            <div className="rounded-2xl border bg-card/60 p-4">
              <div className="mb-4">
                <h4 className="text-sm font-semibold">LLM Power</h4>
                <p className="mt-1 text-sm text-muted-foreground">
                  Pick one provider, connect it here, and choose the exact
                  backend model the direct Priya WhatsApp live-tool turn should use.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <SelectField
                  label="LLM Provider"
                  value={aiForm.provider}
                  options={AI_PROVIDER_OPTIONS}
                  onChange={(value) =>
                    setAiForm((current) => ({
                      ...current,
                      provider: value,
                      hasApiKey:
                        value === savedAiProvider
                          ? value === "GITHUB"
                            ? current.hasGitHubConnection ||
                              savedAiHasCredential
                            : savedAiHasCredential
                          : value === "GITHUB"
                            ? current.hasGitHubConnection
                            : false,
                      model: getDefaultChatModelForProvider(value),
                    }))
                  }
                />
                <SelectField
                  label="Model"
                  value={aiForm.model}
                  options={effectiveChatModelOptions}
                  disabled={chatModelsLoading}
                  helperText="Curated production models are shown immediately. Fetch models after connecting to verify what this account can use live."
                  onChange={(value) =>
                    setAiForm((current) => ({ ...current, model: value }))
                  }
                />
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-[1fr,auto,auto] lg:items-end">
                <SecretField
                  label={
                    aiForm.provider === "GITHUB"
                      ? "GitHub Copilot API Key (advanced)"
                      : "LLM API Key"
                  }
                  value={aiForm.apiKey}
                  placeholder={getAiApiKeyPlaceholder(
                    aiForm.provider,
                    aiForm.hasApiKey,
                  )}
                  helperText={getAiApiKeyHelperText(aiForm.provider)}
                  shown={showAiApiKey}
                  onToggle={() => setShowAiApiKey((current) => !current)}
                  onChange={(value) =>
                    setAiForm((current) => ({ ...current, apiKey: value }))
                  }
                />
                <button
                  type="button"
                  onClick={() => void loadChatModels()}
                  disabled={chatModelsLoading || !canFetchChatModels}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
                >
                  {chatModelsLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  Fetch Chat Models
                </button>
                <button
                  type="button"
                  onClick={() => void testLlmConnection()}
                  disabled={llmTesting || !canTestLlmConnection}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
                >
                  {llmTesting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Wifi className="h-4 w-4" />
                  )}
                  Run Priya Dry Run
                </button>
              </div>

              {aiForm.provider === "GITHUB" ? (
                <div className="mt-4 rounded-xl bg-background p-3">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">
                        GitHub Copilot connection
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Use the simple device-code login: start it, copy the
                        short code, open GitHub, paste the code, and approve the
                        account. The app stores the workspace connection and
                        exchanges it for Copilot runtime tokens when the chatbot
                        needs to use tools.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleGitHubConnect}
                        disabled={githubConnectLoading}
                        className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
                      >
                        {githubConnectLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <ExternalLink className="h-4 w-4" />
                        )}
                        {aiForm.hasGitHubConnection
                          ? "Reconnect GitHub"
                          : "Connect GitHub"}
                      </button>
                      {aiForm.hasGitHubConnection ? (
                        <button
                          type="button"
                          onClick={handleGitHubDisconnect}
                          disabled={githubDisconnectLoading}
                          className="inline-flex items-center gap-2 rounded-xl border border-destructive/30 px-4 py-2.5 text-sm font-medium text-destructive hover:bg-destructive/10 disabled:opacity-50"
                        >
                          {githubDisconnectLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                          Remove connection
                        </button>
                      ) : null}
                      {githubDeviceFlow ? (
                        <button
                          type="button"
                          onClick={() => setGitHubDeviceFlow(null)}
                          className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent"
                        >
                          Clear code
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <div className="rounded-xl border bg-card/60 p-3">
                      <p className="text-xs font-medium text-muted-foreground">
                        Status
                      </p>
                      <p className="mt-1 text-sm font-medium">
                        {aiForm.hasGitHubConnection
                          ? aiForm.githubModelsUserLogin
                            ? `Connected as ${aiForm.githubModelsUserLogin}`
                            : "Connected"
                          : "Not connected yet"}
                      </p>
                    </div>
                    <div className="rounded-xl border bg-card/60 p-3">
                      <p className="text-xs font-medium text-muted-foreground">
                        Token handling
                      </p>
                      <p className="mt-1 text-sm font-medium">
                        {aiForm.githubModelsTokenExpiresAt
                          ? `Auto-refreshes around ${formatDateTimeLabel(
                              aiForm.githubModelsTokenExpiresAt,
                            )}`
                          : aiForm.hasGitHubConnection
                            ? "Managed by the saved GitHub connection"
                            : "Device login or advanced token required"}
                      </p>
                    </div>
                  </div>

                  {githubDeviceFlow ? (
                    <div className="mt-3 space-y-3">
                      <RouteBlock
                        label="One-time code"
                        value={githubDeviceFlow.userCode}
                        helperText="Paste this short code on GitHub and keep this page open while the app completes the connection."
                      />
                      <RouteBlock
                        label="Verification URL"
                        value={githubDeviceFlow.verificationUri}
                        helperText={
                          githubDeviceFlow.status === "waiting"
                            ? `Polling automatically until ${formatDateTimeLabel(
                                githubDeviceFlow.expiresAt,
                              )}.`
                            : githubDeviceFlow.message
                        }
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            window.open(
                              githubDeviceFlow.verificationUri,
                              "_blank",
                              "noopener,noreferrer",
                            )
                          }
                          className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent"
                        >
                          <ExternalLink className="h-4 w-4" />
                          Open GitHub
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void navigator.clipboard
                              .writeText(githubDeviceFlow.userCode)
                              .then(() =>
                                toast.success("GitHub device code copied."),
                              )
                              .catch(() =>
                                toast.error("Failed to copy the GitHub code."),
                              )
                          }
                          className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent"
                        >
                          <Copy className="h-4 w-4" />
                          Copy code
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {chatModelsError ? (
                <p className="mt-3 text-sm text-destructive">
                  {chatModelsError}
                </p>
              ) : null}

              {llmTestResult ? (
                <LLMConnectionTestResult result={llmTestResult} />
              ) : null}
            </div>

            <PromptEditorField
              label="Workspace-Editable Priya Layer"
              value={aiForm.chatSystemPrompt}
              rows={8}
              variableGroups={WHATSAPP_PROMPT_VARIABLE_GROUPS}
              helperText="Used for live inbound WhatsApp replies. Keep tone, identity, field collection, and business guidance here. The app-bound JSON/tool/finalizer contract is read-only and shown in Prompt Preview."
              onChange={(value) =>
                setAiForm((current) => ({
                  ...current,
                  chatSystemPrompt: value,
                }))
              }
            />

            <div className="rounded-2xl border bg-muted/30 p-4">
              <p className="text-sm font-semibold">
                Read-only app-bound Priya layer
              </p>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                The app attaches the fixed tool and output contract at runtime:
                lookupLeadContext, lookupKnowledge, requestImageSend,
                requestHumanHandoff, then finalizePriyaWhatsAppTurn.{" "}
                {operatorIsSuperAdmin
                  ? "View the exact rendered layer in Prompt Preview."
                  : "The exact contract is handled by the app, not by the agency workspace."}{" "}
                This layer is not workspace-editable because it protects tenant
                isolation, WhatsApp safety, and app-owned workflow decisions.
              </p>
            </div>

            <PromptEditorField
              label="Follow-up Writer Instructions"
              value={aiForm.followUpPrompt}
              rows={6}
              variableGroups={WHATSAPP_PROMPT_VARIABLE_GROUPS}
              helperText="Used only for automated sequence follow-up messages, not for live inbound WhatsApp replies."
              onChange={(value) =>
                setAiForm((current) => ({
                  ...current,
                  followUpPrompt: value,
                }))
              }
            />
            <button
              onClick={saveAI}
              disabled={saving === "ai" || !aiCanSave}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {saving === "ai" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save AI Config
            </button>
          </div>
  );

  const renderCrmTab = () => (
          <div className="space-y-5">
            <h3 className="font-semibold">CRM Sync</h3>

            {crmForm.isActive && !crmReady ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Add the provider and at least one valid credential before
                keeping CRM sync active.
              </div>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2">
              <Field
                label="Provider"
                value={crmForm.provider}
                onChange={(value) =>
                  setCrmForm((current) => ({ ...current, provider: value }))
                }
              />
              <SecretField
                label="API Key"
                value={crmForm.apiKey}
                placeholder={
                  crmForm.hasApiKey
                    ? "Stored securely. Enter only to replace it."
                    : "Enter the CRM API key"
                }
                shown={showCrmApiKey}
                onToggle={() => setShowCrmApiKey((current) => !current)}
                onChange={(value) =>
                  setCrmForm((current) => ({ ...current, apiKey: value }))
                }
              />
              <Field
                label="Instance URL / Host"
                value={crmForm.instanceUrl}
                onChange={(value) =>
                  setCrmForm((current) => ({
                    ...current,
                    instanceUrl: value,
                  }))
                }
              />
              <SecretField
                label="Access Token / Secret Key"
                value={crmForm.accessToken}
                placeholder={
                  crmForm.hasAccessToken
                    ? "Stored securely. Enter only to replace it."
                    : "Optional access token or secret key"
                }
                shown={showCrmAccessToken}
                onToggle={() => setShowCrmAccessToken((current) => !current)}
                onChange={(value) =>
                  setCrmForm((current) => ({
                    ...current,
                    accessToken: value,
                  }))
                }
              />
              <Field
                label="Minimum Score To Sync"
                type="number"
                value={String(crmForm.minScoreToSync)}
                onChange={(value) =>
                  setCrmForm((current) => ({
                    ...current,
                    minScoreToSync: Number(value) || 0,
                  }))
                }
              />
            </div>

            <div className="space-y-2 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={crmForm.isActive}
                  onChange={(event) =>
                    setCrmForm((current) => ({
                      ...current,
                      isActive: event.target.checked,
                    }))
                  }
                />
                CRM sync active
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={crmForm.syncOnQualify}
                  onChange={(event) =>
                    setCrmForm((current) => ({
                      ...current,
                      syncOnQualify: event.target.checked,
                    }))
                  }
                />
                Sync when a lead is qualified
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={crmForm.syncOnBooked}
                  onChange={(event) =>
                    setCrmForm((current) => ({
                      ...current,
                      syncOnBooked: event.target.checked,
                    }))
                  }
                />
                Sync when a lead is booked
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={testCrmConnection}
                disabled={crmTesting || !crmCanTest}
                className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
              >
                {crmTesting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Test Connection
              </button>

              {crmTestResult ? (
                <span
                  className={`text-sm ${
                    crmTestResult.connected
                      ? "text-emerald-600"
                      : "text-destructive"
                  }`}
                >
                  {crmTestResult.connected
                    ? "Connected"
                    : crmTestResult.error || "Connection failed"}
                </span>
              ) : null}
            </div>

            <button
              onClick={saveCrm}
              disabled={saving === "crm" || !crmCanSave}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {saving === "crm" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save CRM Config
            </button>
          </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Configure the passive income generator, riding the AI era, for WhatsApp, Vapi, AI
            prompts, and CRM sync.
          </p>
        </div>
        <button
          onClick={() => void loadPageData()}
          className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <StatusCard
          label="Production Gate"
          state={
            readiness?.productionTrafficAllowed ? "ready" : "needs_attention"
          }
          detail={
            readiness?.productionTrafficAllowed
              ? "Core production checks are passing."
              : readiness
                ? `${readiness.summary.needsAction} readiness item(s) need action.`
                : "Readiness is loading."
          }
        />
        <StatusCard
          label="Workspace Profile"
          state={workspaceReady ? "ready" : "needs_attention"}
          detail={
            workspaceReady
              ? "Profile basics are set."
              : "Name, business type, or timezone is still missing."
          }
        />
        <StatusCard
          label="WhatsApp Channel"
          state={whatsappReady ? "ready" : "needs_attention"}
          detail={
            whatsappForm.isActive
              ? whatsappReady
                ? `${whatsappForm.provider === "YCLOUD" ? "YCloud" : "Meta"} WhatsApp send settings are configured.`
                : whatsappForm.provider === "YCLOUD"
                  ? "Complete the YCloud API key and sender phone number."
                  : "Complete the number, WABA, token, secret, and verification setup."
              : "Channel is currently inactive."
          }
        />
        <StatusCard
          label="AI Prompt Layer"
          state={aiReady ? "ready" : "needs_attention"}
          detail={
            aiReady
              ? "Provider, model, and key are available."
              : "Primary LLM configuration is incomplete."
          }
        />
        {operatorIsSuperAdmin ? (
          <StatusCard
            label="CRM Sync"
            state={crmReady ? "ready" : "needs_attention"}
            detail={
              crmForm.isActive
                ? crmReady
                  ? "CRM sync can be tested and saved."
                  : "Add credentials before enabling CRM sync."
                : "CRM sync is currently inactive."
            }
          />
        ) : null}
      </div>

      <div className="flex gap-2 border-b">
        {visibleSettingsTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => selectTab(tab.id)}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border bg-card p-6">
        {activeTab === "readiness" && renderReadinessTab()}

        {activeTab === "workspace" && renderWorkspaceTab()}

        {activeTab === "whatsapp" && renderWhatsAppTab()}

        {operatorIsSuperAdmin && activeTab === "architecture" && <AgentArchitecturePanel />}

        {operatorIsSuperAdmin && activeTab === "calling" && <AICallingSettingsPanel />}

        {activeTab === "ai" && renderAiTab()}

        {operatorIsSuperAdmin && activeTab === "crm" && renderCrmTab()}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">
        {label}
      </label>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
      />
    </div>
  );
}

function SecretField({
  label,
  value,
  onChange,
  shown,
  onToggle,
  placeholder,
  helperText,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  shown: boolean;
  onToggle: () => void;
  placeholder?: string;
  helperText?: string;
}) {
  const maskedTextStyle = !shown
    ? ({ WebkitTextSecurity: "disc" } as CSSProperties)
    : undefined;

  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">
        {label}
      </label>
      <div className="relative">
        <input
          type="text"
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          style={maskedTextStyle}
          onChange={(event) => onChange(event.target.value)}
          className="w-full rounded-xl border bg-background px-3 py-2 pr-10 text-sm"
        />
        <button
          type="button"
          onClick={onToggle}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
        >
          {shown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {helperText ? (
        <p className="text-xs text-muted-foreground">{helperText}</p>
      ) : null}
    </div>
  );
}

function getAiApiKeyPlaceholder(provider: string, hasApiKey: boolean) {
  if (hasApiKey) {
    return "Stored securely. Enter only to replace it.";
  }

  if (provider === "GITHUB") {
    return "Use device login below, or paste a Copilot-enabled GitHub token";
  }

  if (provider === "GEMINI") {
    return "Enter the Gemini API key";
  }

  if (provider === "GROQ") {
    return "Enter the Groq API key";
  }

  if (provider === "NVIDIA") {
    return "Enter the NVIDIA NIM API key";
  }

  if (provider === "OPENROUTER") {
    return "Enter the OpenRouter API key";
  }

  return "Enter the primary LLM API key";
}

function getDefaultChatModelForProvider(provider: string) {
  return getDefaultChatModel(getNormalizedChatProvider(provider));
}

function getNormalizedChatProvider(provider: string): ChatProvider {
  return provider === "ANTHROPIC" ||
    provider === "GEMINI" ||
    provider === "GITHUB" ||
    provider === "GITHUB_MODELS" ||
    provider === "GROQ" ||
    provider === "NVIDIA" ||
    provider === "OPENROUTER"
    ? provider
    : "OPENAI";
}

function getAiApiKeyHelperText(provider: string) {
  if (provider === "GITHUB") {
    return "Recommended: use the GitHub Copilot device login in this card. Advanced: paste a Copilot-enabled GitHub token only if you already have one.";
  }

  if (provider === "GEMINI") {
    return "Paste the Gemini API key, then fetch the live model list from Google.";
  }

  if (provider === "GROQ") {
    return "Paste the Groq API key, then fetch the live Groq model list.";
  }

  if (provider === "NVIDIA") {
    return "Paste the NVIDIA API key. The app uses NVIDIA NIM through its OpenAI-compatible chat endpoint.";
  }

  if (provider === "OPENROUTER") {
    return "Paste the OpenRouter API key, then fetch the live cross-provider model list from OpenRouter.";
  }

  return "";
}

function formatDateTimeLabel(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return "soon";
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
}

function formatOptionalDateTime(value?: string | null) {
  return value ? formatDateTimeLabel(value) : "Not checked yet";
}

function getTokenRenewalStatusLabel(status?: string | null) {
  switch (status) {
    case "RENEWED":
      return "Renewed";
    case "VALID":
      return "Valid";
    case "NON_EXPIRING":
      return "No expiry";
    case "MISSING_CREDENTIALS":
      return "Needs app secret";
    case "MISSING_TOKEN":
      return "No token";
    case "INVALID":
      return "Invalid";
    case "FAILED":
      return "Failed";
    case "SKIPPED":
      return "Skipped";
    default:
      return "Not checked";
  }
}

function getTokenRenewalStatusClass(status?: string | null) {
  if (status === "RENEWED" || status === "VALID" || status === "NON_EXPIRING") {
    return "bg-emerald-500/10 text-emerald-600";
  }

  if (status === "FAILED" || status === "INVALID") {
    return "bg-destructive/10 text-destructive";
  }

  if (status === "MISSING_CREDENTIALS" || status === "MISSING_TOKEN") {
    return "bg-amber-500/10 text-amber-700";
  }

  return "bg-muted text-muted-foreground";
}

function formatRenewalAction(action: string) {
  return action
    .split("_")
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function TokenRenewalStat({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl bg-background p-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  );
}

function TextAreaField({
  label,
  value,
  rows,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  rows: number;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">
        {label}
      </label>
      <textarea
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full resize-none rounded-xl border bg-background px-3 py-2 text-sm"
      />
    </div>
  );
}

function SelectField({
  label,
  value,
  options,
  disabled,
  helperText,
  onChange,
}: {
  label: string;
  value: string;
  options: SelectOption[];
  disabled?: boolean;
  helperText?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">
        {label}
      </label>
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border bg-background px-3 py-2 text-sm disabled:opacity-50"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {helperText ? (
        <p className="text-xs text-muted-foreground">{helperText}</p>
      ) : null}
    </div>
  );
}

function LLMConnectionTestResult({
  result,
}: {
  result: LLMToolTestResult;
}) {
  const passed = result.passed;

  return (
    <div
      className={`mt-4 rounded-xl border p-4 ${
        passed
          ? "border-emerald-500/30 bg-emerald-500/10"
          : "border-amber-500/30 bg-amber-500/10"
      }`}
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            {passed ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-600" />
            )}
            <p className="text-sm font-semibold">
              {passed
                ? "LLM production dry run passed"
                : "LLM production dry run failed"}
            </p>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {result.provider} / {result.model} - {result.mode} -{" "}
            {formatDurationMs(result.durationMs)}
          </p>
        </div>
        {result.executedToolNames.length ? (
          <p className="max-w-xl text-xs text-muted-foreground">
            Executed: {result.executedToolNames.join(" -> ")}
          </p>
        ) : null}
      </div>

      {result.error ? (
        <p className="mt-3 rounded-lg border border-amber-500/30 bg-background/70 px-3 py-2 text-xs text-amber-800">
          {result.error}
        </p>
      ) : null}

      <div className="mt-3 grid gap-2 md:grid-cols-2">
        {result.checks.map((check) => (
          <div
            key={check.name}
            className="rounded-lg border bg-background/70 px-3 py-2"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium">{check.label}</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  check.passed
                    ? "bg-emerald-500/10 text-emerald-700"
                    : "bg-amber-500/10 text-amber-700"
                }`}
              >
                {check.passed ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <AlertTriangle className="h-3 w-3" />
                )}
                {check.passed ? "Passed" : "Failed"}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {check.detail}
              {typeof check.durationMs === "number"
                ? ` (${formatDurationMs(check.durationMs)})`
                : ""}
            </p>
          </div>
        ))}
      </div>

      {result.finalReplyPreview ? (
        <div className="mt-3 rounded-lg border bg-background/70 px-3 py-2">
          <p className="text-xs font-medium text-muted-foreground">
            Dry-run WhatsApp reply
          </p>
          <p className="mt-1 text-sm">{result.finalReplyPreview}</p>
        </div>
      ) : null}
    </div>
  );
}

function StatusCard({
  label,
  state,
  detail,
}: {
  label: string;
  state: "ready" | "needs_attention";
  detail: string;
}) {
  const ready = state === "ready";

  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">{label}</p>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
            ready
              ? "bg-emerald-500/10 text-emerald-700"
              : "bg-amber-500/10 text-amber-700"
          }`}
        >
          {ready ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5" />
          )}
          {ready ? "Ready" : "Needs attention"}
        </span>
      </div>
    </div>
  );
}

function ReadinessBadge({ status }: { status: ReadinessStatus }) {
  const styles: Record<ReadinessStatus, string> = {
    ready: "bg-emerald-500/10 text-emerald-700",
    needs_action: "bg-amber-500/10 text-amber-700",
    disabled: "bg-slate-500/10 text-slate-700",
    info: "bg-sky-500/10 text-sky-700",
  };
  const label: Record<ReadinessStatus, string> = {
    ready: "Ready",
    needs_action: "Needs action",
    disabled: "Disabled",
    info: "Info",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]}`}
    >
      {status === "ready" ? (
        <CheckCircle2 className="h-3.5 w-3.5" />
      ) : (
        <AlertTriangle className="h-3.5 w-3.5" />
      )}
      {label[status]}
    </span>
  );
}

function RouteBlock({
  label,
  value,
  helperText,
}: {
  label: string;
  value: string;
  helperText?: string;
}) {
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`Failed to copy ${label.toLowerCase()}`);
    }
  }

  return (
    <div className="rounded-xl bg-background p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-1 text-xs font-medium text-muted-foreground">
            {label}
          </p>
          <code className="block break-all text-[11px]">{value}</code>
          {helperText ? (
            <p className="mt-2 text-xs text-muted-foreground">{helperText}</p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors hover:bg-accent"
        >
          <Copy className="h-3.5 w-3.5" />
          Copy
        </button>
      </div>
    </div>
  );
}

function parseLines(value: string) {
  return value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseDelimitedList(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function mergeCurrentOption(options: SelectOption[], value: string) {
  if (!value) {
    return options;
  }

  if (options.some((option) => option.value === value)) {
    return options;
  }

  return [{ value, label: `${value} (Current)` }, ...options];
}

function buildModelFetchFingerprint(input: {
  provider: string;
  apiKey: string;
  hasStoredKey: boolean;
  hasGitHubConnection: boolean;
}) {
  return [
    input.provider,
    input.apiKey.trim(),
    input.hasStoredKey ? "stored-key" : "no-stored-key",
    input.hasGitHubConnection ? "github-connection" : "no-github-connection",
  ].join("|");
}

function formatDurationMs(value: number) {
  if (!Number.isFinite(value) || value <= 0) {
    return "0ms";
  }

  if (value < 1000) {
    return `${Math.round(value)}ms`;
  }

  return `${(value / 1000).toFixed(1)}s`;
}

function buildModelSelectOptions(
  curatedOptions: SelectOption[],
  liveOptions: SelectOption[],
  currentValue: string,
  emptyLabel: string,
) {
  const merged = [...curatedOptions];
  for (const option of liveOptions) {
    if (!merged.some((entry) => entry.value === option.value)) {
      merged.push(option);
    }
  }

  return buildLiveModelSelectOptions(merged, currentValue, emptyLabel);
}

function buildLiveModelSelectOptions(
  liveOptions: SelectOption[],
  currentValue: string,
  emptyLabel: string,
) {
  const current = currentValue.trim();
  if (!liveOptions.length) {
    return current
      ? [{ value: current, label: `${current} (Current)` }]
      : [{ value: "", label: emptyLabel }];
  }

  return mergeCurrentOption(liveOptions, current);
}

function buildMetaPhoneNumberLabel(phoneNumber: MetaPhoneNumberOption) {
  const detailParts = [
    phoneNumber.verifiedName,
    phoneNumber.status,
    phoneNumber.qualityRating,
  ].filter(Boolean);

  if (!detailParts.length) {
    return phoneNumber.displayPhoneNumber;
  }

  return `${phoneNumber.displayPhoneNumber} (${detailParts.join(" | ")})`;
}

function buildMetaTemplateLabel(template: MetaTemplateOption) {
  const detailParts = [template.language, template.status].filter(Boolean);
  if (!detailParts.length) {
    return template.name;
  }

  return `${template.name} (${detailParts.join(" | ")})`;
}
