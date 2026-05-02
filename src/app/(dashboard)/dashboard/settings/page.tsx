"use client";

import { useCallback, useEffect, useId, useMemo, useState } from "react";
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
import { VapiSettingsPanel } from "@/components/settings/vapi-settings-panel";
import { readJsonResponse } from "@/lib/http";
import {
  AI_MODEL_OPTIONS_BY_PROVIDER,
  AI_PROVIDER_OPTIONS,
  EMBEDDING_MODEL_OPTIONS_BY_PROVIDER,
  EMBEDDING_PROVIDER_OPTIONS,
  WHATSAPP_PROMPT_VARIABLE_GROUPS,
  WORKSPACE_TIMEZONE_OPTIONS,
  type SelectOption,
} from "@/lib/prompt-config";

type SettingsResponse = {
  id: string;
  name: string;
  description?: string | null;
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
    phoneNumberId: string;
    businessAccountId: string;
    displayPhoneNumber?: string | null;
    embeddedSignupCompleted?: boolean;
    hasAccessToken?: boolean;
    hasVerifyToken?: boolean;
    hasWebhookSecret?: boolean;
    isActive: boolean;
  } | null;
  ai: {
    provider: string;
    model: string;
    embeddingProvider: string;
    embeddingModel: string;
    chatSystemPrompt?: string | null;
    followUpPrompt?: string | null;
    qualificationCriteria?: unknown;
    hasApiKey?: boolean;
    hasEmbeddingApiKey?: boolean;
  } | null;
  aiConnection: {
    githubAppConfigured: boolean;
    githubDeviceFlowConfigured?: boolean;
    githubWebFlowConfigured?: boolean;
    githubCallbackUrl: string;
    githubModelsUserLogin?: string | null;
    githubModelsTokenExpiresAt?: string | null;
    hasGitHubConnection: boolean;
  };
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
  chatModels?: Array<{ id: string; label: string; provider: string }>;
  embeddingModels?: Array<{ id: string; label: string; provider: string }>;
  chatSource?: "live" | "fallback";
  embeddingSource?: "live" | "fallback";
  warnings?: string[];
};

type AIModelCatalogItem = {
  id: string;
  label: string;
  provider: string;
};

type Tab =
  | "workspace"
  | "whatsapp"
  | "architecture"
  | "vapi"
  | "ai"
  | "crm";

const VALID_TABS: Tab[] = [
  "workspace",
  "whatsapp",
  "architecture",
  "vapi",
  "ai",
  "crm",
];

export default function SettingsPage() {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<Tab>("workspace");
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
  const [metaPhoneNumbers, setMetaPhoneNumbers] = useState<MetaPhoneNumberOption[]>([]);
  const [metaTemplates, setMetaTemplates] = useState<MetaTemplateOption[]>([]);
  const [selectedMetaTemplateId, setSelectedMetaTemplateId] = useState("");
  const [pageError, setPageError] = useState("");
  const [showWhatsAppAccessToken, setShowWhatsAppAccessToken] = useState(false);
  const [showWhatsAppWebhookSecret, setShowWhatsAppWebhookSecret] = useState(false);
  const [showAiApiKey, setShowAiApiKey] = useState(false);
  const [showEmbeddingApiKey, setShowEmbeddingApiKey] = useState(false);
  const [showCrmApiKey, setShowCrmApiKey] = useState(false);
  const [showCrmAccessToken, setShowCrmAccessToken] = useState(false);
  const [aiMetadataLoading, setAiMetadataLoading] = useState(false);
  const [aiMetadataError, setAiMetadataError] = useState("");
  const [aiMetadataNotice, setAiMetadataNotice] = useState("");
  const [aiMetadataLoadedFor, setAiMetadataLoadedFor] = useState("");
  const [githubConnectLoading, setGithubConnectLoading] = useState(false);
  const [githubTokenSaving, setGithubTokenSaving] = useState(false);
  const [showGitHubToken, setShowGitHubToken] = useState(false);
  const [githubTokenInput, setGithubTokenInput] = useState("");
  const [githubDeviceFlow, setGitHubDeviceFlow] =
    useState<GitHubDeviceFlowState | null>(null);
  const [aiModelSuggestions, setAiModelSuggestions] = useState<string[]>([]);
  const [aiModelCatalog, setAiModelCatalog] = useState<AIModelCatalogItem[]>([]);
  const [embeddingModelSuggestions, setEmbeddingModelSuggestions] = useState<
    string[]
  >([]);
  const [embeddingModelCatalog, setEmbeddingModelCatalog] = useState<
    AIModelCatalogItem[]
  >([]);
  const [aiModelSource, setAiModelSource] = useState<"live" | "fallback">(
    "fallback"
  );
  const [embeddingModelSource, setEmbeddingModelSource] = useState<
    "live" | "fallback"
  >("fallback");

  const [workspaceName, setWorkspaceName] = useState("");
  const [workspaceDescription, setWorkspaceDescription] = useState("");
  const [savedAiProvider, setSavedAiProvider] = useState("OPENAI");
  const [savedEmbeddingProvider, setSavedEmbeddingProvider] =
    useState("OPENAI");
  const [savedAiHasCredential, setSavedAiHasCredential] = useState(false);
  const [savedEmbeddingHasCredential, setSavedEmbeddingHasCredential] =
    useState(false);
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
  const [whatsappForm, setWhatsappForm] = useState({
    phoneNumberId: "",
    businessAccountId: "",
    accessToken: "",
    verifyToken: "",
    webhookSecret: "",
    displayPhoneNumber: "",
    hasAccessToken: false,
    hasVerifyToken: false,
    hasWebhookSecret: false,
    isActive: true,
    embeddedSignupCompleted: false,
  });
  const [aiForm, setAiForm] = useState({
    provider: "OPENAI",
    apiKey: "",
    model: "gpt-4o",
    embeddingProvider: "OPENAI",
    embeddingApiKey: "",
    embeddingModel: "text-embedding-ada-002",
    chatSystemPrompt: "",
    followUpPrompt: "",
    qualificationCriteria: "",
    hasApiKey: false,
    hasEmbeddingApiKey: false,
    githubAppConfigured: false,
    githubDeviceFlowConfigured: false,
    githubWebFlowConfigured: false,
    githubCallbackUrl: "",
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
    [origin]
  );
  const aiMetadataFingerprint = useMemo(
    () =>
      buildAiMetadataFingerprint({
        provider: aiForm.provider,
        apiKey: aiForm.apiKey,
        hasApiKey: aiForm.hasApiKey,
        embeddingProvider: aiForm.embeddingProvider,
        embeddingApiKey: aiForm.embeddingApiKey,
        hasEmbeddingApiKey: aiForm.hasEmbeddingApiKey,
      }),
    [
      aiForm.apiKey,
      aiForm.embeddingApiKey,
      aiForm.embeddingProvider,
      aiForm.hasApiKey,
      aiForm.hasEmbeddingApiKey,
      aiForm.provider,
    ]
  );
  const aiFallbackSuggestions = useMemo(
    () =>
      buildSuggestionValues(
        (AI_MODEL_OPTIONS_BY_PROVIDER[aiForm.provider] || []).map(
          (option) => option.value
        ),
        [aiForm.model]
      ),
    [aiForm.model, aiForm.provider]
  );
  const embeddingFallbackSuggestions = useMemo(
    () =>
      buildSuggestionValues(
        (
          EMBEDDING_MODEL_OPTIONS_BY_PROVIDER[aiForm.embeddingProvider] || []
        ).map((option) => option.value),
        [aiForm.embeddingModel]
      ),
    [aiForm.embeddingModel, aiForm.embeddingProvider]
  );
  const aiFallbackCatalog = useMemo(
    () =>
      buildFallbackModelCatalog(
        aiForm.provider,
        AI_MODEL_OPTIONS_BY_PROVIDER[aiForm.provider] || [],
        aiForm.model
      ),
    [aiForm.model, aiForm.provider]
  );
  const embeddingFallbackCatalog = useMemo(
    () =>
      buildFallbackModelCatalog(
        aiForm.embeddingProvider,
        EMBEDDING_MODEL_OPTIONS_BY_PROVIDER[aiForm.embeddingProvider] || [],
        aiForm.embeddingModel
      ),
    [aiForm.embeddingModel, aiForm.embeddingProvider]
  );
  const effectiveAiModelSuggestions = useMemo(
    () =>
      buildSuggestionValues(
        aiMetadataLoadedFor === aiMetadataFingerprint && aiModelSuggestions.length
          ? aiModelSuggestions
          : aiFallbackSuggestions,
        [aiForm.model]
      ),
    [
      aiFallbackSuggestions,
      aiForm.model,
      aiMetadataFingerprint,
      aiMetadataLoadedFor,
      aiModelSuggestions,
    ]
  );
  const effectiveEmbeddingModelSuggestions = useMemo(
    () =>
      buildSuggestionValues(
        aiMetadataLoadedFor === aiMetadataFingerprint &&
          embeddingModelSuggestions.length
          ? embeddingModelSuggestions
          : embeddingFallbackSuggestions,
        [aiForm.embeddingModel]
      ),
    [
      aiForm.embeddingModel,
      aiMetadataFingerprint,
      aiMetadataLoadedFor,
      embeddingFallbackSuggestions,
      embeddingModelSuggestions,
    ]
  );
  const effectiveAiModelCatalog = useMemo(
    () =>
      aiMetadataLoadedFor === aiMetadataFingerprint && aiModelCatalog.length
        ? aiModelCatalog
        : aiFallbackCatalog,
    [
      aiFallbackCatalog,
      aiMetadataFingerprint,
      aiMetadataLoadedFor,
      aiModelCatalog,
    ]
  );
  const effectiveEmbeddingModelCatalog = useMemo(
    () =>
      aiMetadataLoadedFor === aiMetadataFingerprint &&
      embeddingModelCatalog.length
        ? embeddingModelCatalog
        : embeddingFallbackCatalog,
    [
      aiMetadataFingerprint,
      aiMetadataLoadedFor,
      embeddingFallbackCatalog,
      embeddingModelCatalog,
    ]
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
        whatsappForm.phoneNumberId
      ),
    [metaPhoneNumbers, whatsappForm.phoneNumberId]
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
    [metaTemplates]
  );
  const selectedMetaPhoneNumber = useMemo(
    () =>
      metaPhoneNumbers.find(
        (phoneNumber) => phoneNumber.id === whatsappForm.phoneNumberId
      ) || null,
    [metaPhoneNumbers, whatsappForm.phoneNumberId]
  );
  const selectedMetaTemplate = useMemo(
    () =>
      metaTemplates.find((template) => template.id === selectedMetaTemplateId) ||
      null,
    [metaTemplates, selectedMetaTemplateId]
  );

  const loadPageData = useCallback(async () => {
    setLoading(true);
    setPageError("");
    try {
      const [settingsResponse, crmResponse] = await Promise.all([
        fetch("/api/settings"),
        fetch("/api/crm"),
      ]);
      const [settings, crm] = await Promise.all([
        readJsonResponse<SettingsResponse>(
          settingsResponse,
          "Failed to load settings"
        ),
        readJsonResponse<CrmConfigResponse>(
          crmResponse,
          "Failed to load CRM settings"
        ),
      ]);

      setWorkspaceName(settings.name || "");
      setWorkspaceDescription(settings.description || "");
      setWorkspaceId(settings.id || "");
      setBusinessProfile({
        businessType: settings.businessProfile?.businessType || "",
        targetAudience: settings.businessProfile?.targetAudience || "",
        offerSummary: settings.businessProfile?.offerSummary || "",
        valueProposition: settings.businessProfile?.valueProposition || "",
        toneGuidelines: settings.businessProfile?.toneGuidelines || "",
        bookingInstructions: settings.businessProfile?.bookingInstructions || "",
        escalationInstructions:
          settings.businessProfile?.escalationInstructions || "",
        prohibitedClaims: Array.isArray(settings.businessProfile?.prohibitedClaims)
          ? settings.businessProfile.prohibitedClaims.join("\n")
          : "",
        supportedLanguages: Array.isArray(settings.businessProfile?.supportedLanguages)
          ? settings.businessProfile.supportedLanguages.join(", ")
          : "",
        timezone: settings.businessProfile?.timezone || "",
      });

      setWhatsappForm((current) => ({
        ...current,
        phoneNumberId: settings.whatsapp?.phoneNumberId || "",
        businessAccountId: settings.whatsapp?.businessAccountId || "",
        displayPhoneNumber: settings.whatsapp?.displayPhoneNumber || "",
        accessToken: "",
        verifyToken: "",
        webhookSecret: "",
        hasAccessToken: settings.whatsapp?.hasAccessToken ?? false,
        hasVerifyToken: settings.whatsapp?.hasVerifyToken ?? false,
        hasWebhookSecret: settings.whatsapp?.hasWebhookSecret ?? false,
        isActive: settings.whatsapp?.isActive ?? true,
        embeddedSignupCompleted:
          settings.whatsapp?.embeddedSignupCompleted ?? false,
      }));

      setAiForm({
        provider: settings.ai?.provider || "OPENAI",
        apiKey: "",
        model: settings.ai?.model || "gpt-4o",
        embeddingProvider: settings.ai?.embeddingProvider || "OPENAI",
        embeddingApiKey: "",
        embeddingModel:
          settings.ai?.embeddingModel || "text-embedding-ada-002",
        chatSystemPrompt: settings.ai?.chatSystemPrompt || "",
        followUpPrompt: settings.ai?.followUpPrompt || "",
        qualificationCriteria:
          typeof settings.ai?.qualificationCriteria === "string"
            ? settings.ai.qualificationCriteria
            : JSON.stringify(settings.ai?.qualificationCriteria || "", null, 2),
        hasApiKey: !!settings.ai?.hasApiKey,
        hasEmbeddingApiKey: !!settings.ai?.hasEmbeddingApiKey,
        githubAppConfigured:
          settings.aiConnection?.githubDeviceFlowConfigured ??
          settings.aiConnection?.githubAppConfigured ??
          false,
        githubDeviceFlowConfigured:
          settings.aiConnection?.githubDeviceFlowConfigured ??
          settings.aiConnection?.githubAppConfigured ??
          false,
        githubWebFlowConfigured:
          settings.aiConnection?.githubWebFlowConfigured ?? false,
        githubCallbackUrl: settings.aiConnection?.githubCallbackUrl || "",
        githubModelsUserLogin:
          settings.aiConnection?.githubModelsUserLogin || "",
        githubModelsTokenExpiresAt:
          settings.aiConnection?.githubModelsTokenExpiresAt || "",
        hasGitHubConnection:
          settings.aiConnection?.hasGitHubConnection ?? false,
      });
      setGitHubDeviceFlow(null);
      setGithubTokenInput("");
      setSavedAiProvider(settings.ai?.provider || "OPENAI");
      setSavedEmbeddingProvider(settings.ai?.embeddingProvider || "OPENAI");
      setSavedAiHasCredential(!!settings.ai?.hasApiKey);
      setSavedEmbeddingHasCredential(!!settings.ai?.hasEmbeddingApiKey);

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
        loadError instanceof Error ? loadError.message : "Failed to load settings"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPageData();
  }, [loadPageData]);

  useEffect(() => {
    const requestedTab = searchParams.get("tab");
    if (
      requestedTab &&
      VALID_TABS.includes(requestedTab as Tab) &&
      requestedTab !== activeTab
    ) {
      setActiveTab(requestedTab as Tab);
    }
  }, [activeTab, searchParams]);

  useEffect(() => {
    const githubStatus = searchParams.get("github");
    if (!githubStatus) {
      return;
    }

    const githubMessage = searchParams.get("github_message");
    if (githubStatus === "connected") {
      toast.success(githubMessage || "GitHub Models connected.");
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
      setMetaLoading(true);
      setMetaError("");
      try {
        const shouldUseDraftCredentials = Boolean(whatsappForm.accessToken.trim());
        const response = await fetch("/api/integrations/whatsapp/metadata", {
          method: shouldUseDraftCredentials ? "POST" : "GET",
          headers: shouldUseDraftCredentials
            ? { "Content-Type": "application/json" }
            : undefined,
          body: shouldUseDraftCredentials
            ? JSON.stringify({
                accessToken: whatsappForm.accessToken,
                businessAccountId: whatsappForm.businessAccountId,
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
          if (current && nextTemplates.some((template) => template.id === current)) {
            return current;
          }
          return nextTemplates[0]?.id || "";
        });
        setWhatsappForm((current) => {
          const matchingPhoneNumber = nextPhoneNumbers.find(
            (phoneNumber) =>
              phoneNumber.id ===
              (current.phoneNumberId || result.currentPhoneNumberId || "")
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
          error instanceof Error ? error.message : "Failed to load Meta metadata";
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
      whatsappForm.accessToken,
      whatsappForm.businessAccountId,
    ]
  );

  useEffect(() => {
    if (activeTab !== "whatsapp" || loading || metaLoading || metaLoadedOnce) {
      return;
    }

    if (!whatsappForm.businessAccountId && !whatsappForm.phoneNumberId) {
      return;
    }

    void loadWhatsAppMetadata({ silent: true });
  }, [
    activeTab,
    loadWhatsAppMetadata,
    loading,
    metaLoadedOnce,
    metaLoading,
    whatsappForm.businessAccountId,
    whatsappForm.phoneNumberId,
  ]);

  const loadAiMetadata = useCallback(
    async ({ silent = false }: { silent?: boolean } = {}) => {
      setAiMetadataLoading(true);
      setAiMetadataError("");
      try {
        const response = await fetch("/api/integrations/ai/metadata", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: aiForm.provider,
            apiKey: aiForm.apiKey,
            model: aiForm.model,
            embeddingProvider: aiForm.embeddingProvider,
            embeddingApiKey: aiForm.embeddingApiKey,
            embeddingModel: aiForm.embeddingModel,
          }),
        });
        const result = await readJsonResponse<AIModelMetadataResponse>(
          response,
          "Failed to load AI model metadata"
        );

        const nextAiSuggestions = Array.isArray(result.chatModels)
          ? result.chatModels
              .map((model) => model.id?.trim())
              .filter(Boolean)
          : [];
        const nextAiCatalog = Array.isArray(result.chatModels)
          ? result.chatModels.filter(
              (model): model is AIModelCatalogItem =>
                Boolean(model?.id?.trim() && model?.label?.trim())
            )
          : [];
        const nextEmbeddingSuggestions = Array.isArray(result.embeddingModels)
          ? result.embeddingModels
              .map((model) => model.id?.trim())
              .filter(Boolean)
          : [];
        const nextEmbeddingCatalog = Array.isArray(result.embeddingModels)
          ? result.embeddingModels.filter(
              (model): model is AIModelCatalogItem =>
                Boolean(model?.id?.trim() && model?.label?.trim())
            )
          : [];

        setAiModelSuggestions(nextAiSuggestions);
        setAiModelCatalog(nextAiCatalog);
        setEmbeddingModelSuggestions(nextEmbeddingSuggestions);
        setEmbeddingModelCatalog(nextEmbeddingCatalog);
        setAiModelSource(result.chatSource || "fallback");
        setEmbeddingModelSource(result.embeddingSource || "fallback");
        setAiMetadataNotice(
          Array.isArray(result.warnings) && result.warnings.length
            ? result.warnings.join(" ")
            : ""
        );
        setAiMetadataLoadedFor(aiMetadataFingerprint);
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Failed to load AI model metadata";
        setAiMetadataError(message);
        setAiMetadataLoadedFor(aiMetadataFingerprint);
        if (!silent) {
          toast.error(message);
        }
      } finally {
        setAiMetadataLoading(false);
      }
    },
    [
      aiForm.apiKey,
      aiForm.embeddingModel,
      aiForm.embeddingApiKey,
      aiForm.embeddingProvider,
      aiForm.model,
      aiForm.provider,
      aiMetadataFingerprint,
    ]
  );

  const handleGitHubConnect = useCallback(() => {
    if (!aiForm.githubDeviceFlowConfigured) {
      toast.error(
        "GitHub device login is not configured on this deployment yet. Use token import below or add GITHUB_APP_CLIENT_ID."
      );
      return;
    }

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
        void navigator.clipboard.writeText(result.userCode).catch(() => undefined);
        window.open(result.verificationUri, "_blank", "noopener,noreferrer");
        toast.success("GitHub device login started. The one-time code was copied.");
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "GitHub device login could not be started."
        );
      } finally {
        setGithubConnectLoading(false);
      }
    })();
  }, [aiForm.githubDeviceFlowConfigured]);

  const handleGitHubTokenSave = useCallback(() => {
    if (!githubTokenInput.trim()) {
      toast.error("Enter a GitHub token first.");
      return;
    }

    setGithubTokenSaving(true);
    void (async () => {
      try {
        const response = await fetch("/api/integrations/github/token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: githubTokenInput }),
        });
        const result = await readJsonResponse<{
          message?: string;
          githubModelsUserLogin?: string;
        }>(response, "Failed to verify the GitHub token");

        await loadPageData();
        toast.success(result.message || "GitHub token saved.");
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "GitHub token could not be saved."
        );
      } finally {
        setGithubTokenSaving(false);
      }
    })();
  }, [githubTokenInput, loadPageData]);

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
          : current
      );
      return;
    }

    const timeoutId = window.setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch("/api/integrations/github/device/poll", {
            method: "POST",
          });
          const result = await response.json();

          if (!response.ok) {
            throw new Error(
              typeof result?.error === "string"
                ? result.error
                : "GitHub device login could not be completed."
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
                : current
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
                : current
            );
            await loadPageData();
            toast.success(
              typeof result.message === "string"
                ? result.message
                : "GitHub connected."
            );
            return;
          }

          throw new Error("GitHub device login returned an unexpected response.");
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
              : current
          );
          toast.error(message);
        }
      })();
    }, Math.max(1, githubDeviceFlow.retryAfterSeconds) * 1000);

    return () => window.clearTimeout(timeoutId);
  }, [githubDeviceFlow, loadPageData]);

  useEffect(() => {
    if (activeTab !== "ai" || loading || aiMetadataLoading) {
      return;
    }

    if (aiMetadataLoadedFor === aiMetadataFingerprint) {
      return;
    }

    void loadAiMetadata({ silent: true });
  }, [
    activeTab,
    aiMetadataFingerprint,
    aiMetadataLoadedFor,
    aiMetadataLoading,
    loadAiMetadata,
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
        supportedLanguages: parseDelimitedList(businessProfile.supportedLanguages),
        timezone: businessProfile.timezone,
      },
    });
  }

  async function saveWhatsApp() {
    const saved = await saveSettingsSection("whatsapp", whatsappForm);
    if (!saved) {
      return;
    }

    setWhatsappForm((current) => ({
      ...current,
      accessToken: "",
      verifyToken: "",
      webhookSecret: "",
      hasAccessToken: current.hasAccessToken || Boolean(current.accessToken.trim()),
      hasVerifyToken: current.hasVerifyToken || Boolean(current.verifyToken.trim()),
      hasWebhookSecret:
        current.hasWebhookSecret || Boolean(current.webhookSecret.trim()),
    }));
  }

  async function saveAI() {
    const saved = await saveSettingsSection("ai", {
      provider: aiForm.provider,
      apiKey: aiForm.apiKey,
      model: aiForm.model,
      embeddingProvider: aiForm.embeddingProvider,
      embeddingApiKey: aiForm.embeddingApiKey,
      embeddingModel: aiForm.embeddingModel,
      chatSystemPrompt: aiForm.chatSystemPrompt,
      followUpPrompt: aiForm.followUpPrompt,
      qualificationCriteria: parseQualificationCriteria(aiForm.qualificationCriteria),
    });
    if (saved) {
      setAiForm((current) => ({
        ...current,
        apiKey: "",
        embeddingApiKey: "",
        hasApiKey:
          current.provider === "GITHUB"
            ? current.hasGitHubConnection || Boolean(current.apiKey.trim())
            : true,
        hasEmbeddingApiKey:
          current.embeddingProvider === "GITHUB"
            ? current.hasGitHubConnection ||
              Boolean(current.embeddingApiKey.trim())
            : current.hasEmbeddingApiKey ||
              Boolean(current.embeddingApiKey.trim()),
      }));
      setSavedAiProvider(aiForm.provider);
      setSavedEmbeddingProvider(aiForm.embeddingProvider);
      setSavedAiHasCredential(
        aiForm.provider === "GITHUB"
          ? aiForm.hasGitHubConnection || Boolean(aiForm.apiKey.trim())
          : true
      );
      setSavedEmbeddingHasCredential(
        aiForm.embeddingProvider === "GITHUB"
          ? aiForm.hasGitHubConnection || Boolean(aiForm.embeddingApiKey.trim())
          : aiForm.hasEmbeddingApiKey || Boolean(aiForm.embeddingApiKey.trim())
      );
      setAiMetadataLoadedFor("");
    }
  }

  async function saveSettingsSection(section: string, payload: Record<string, unknown>) {
    setSaving(section);
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section, ...payload }),
      });
      const result = await readJsonResponse<{ warning?: string; message?: string }>(
        response,
        "Failed to save settings"
      );

      if (result.warning) {
        toast.warning(result.warning);
      } else if (result.message) {
        toast.success(result.message);
      } else {
        toast.success("Settings saved");
      }
      return true;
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
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save CRM");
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

      const result = await readJsonResponse<{ nextWorkspaceId?: string | null }>(
        response,
        "Failed to delete workspace"
      );

      toast.success("Workspace deleted");
      window.location.href = result.nextWorkspaceId ? "/dashboard" : "/admin/customers";
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete workspace");
      setDeletingWorkspace(false);
    }
  }

  const startEmbeddedSignup = useCallback(async () => {
    setEmbeddedSignupLoading(true);
    try {
      const configResp = await fetch("/api/whatsapp/embedded-signup");
      const configData = await readJsonResponse<{
        metaAppId?: string;
        appId?: string;
        configId?: string;
      }>(configResp, "Failed to load WhatsApp signup configuration");
      const metaAppId = configData.metaAppId || configData.appId;

      if (!metaAppId) {
        toast.error("META_APP_ID is not configured.");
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
              body: JSON.stringify({ code: response.authResponse.code }),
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
              displayPhoneNumber:
                result.displayPhoneNumber || current.displayPhoneNumber,
              verifyToken: result.verifyToken || current.verifyToken,
              hasAccessToken: true,
              hasVerifyToken:
                current.hasVerifyToken || Boolean(result.verifyToken),
              embeddedSignupCompleted: true,
            }));
          } catch (error) {
            toast.error(
              error instanceof Error
                ? error.message
                : "Failed to complete WhatsApp signup"
            );
          } finally {
            setEmbeddedSignupLoading(false);
          }
        },
        {
          config_id: configData.configId,
          response_type: "code",
          override_default_response_type: true,
          extras: {
            setup: {},
            featureType: "",
            sessionInfoVersion: "3",
          },
        }
      );
    } catch {
      toast.error("Failed to start WhatsApp Embedded Signup");
      setEmbeddedSignupLoading(false);
    }
  }, []);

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
              Configure the internal orchestration tool for WhatsApp, Vapi, AI prompts, and CRM sync.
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
      businessProfile.timezone.trim()
  );
  const workspaceCanSave = Boolean(workspaceName.trim());
  const whatsappHasAccessToken = Boolean(
    whatsappForm.hasAccessToken || whatsappForm.accessToken.trim()
  );
  const whatsappHasVerification = Boolean(
    whatsappForm.embeddedSignupCompleted ||
      whatsappForm.hasVerifyToken ||
      whatsappForm.verifyToken.trim()
  );
  const whatsappHasWebhookSecret = Boolean(
    whatsappForm.hasWebhookSecret || whatsappForm.webhookSecret.trim()
  );
  const whatsappReady = Boolean(
    !whatsappForm.isActive ||
      (whatsappHasAccessToken &&
        whatsappHasWebhookSecret &&
        whatsappForm.phoneNumberId.trim() &&
        whatsappForm.businessAccountId.trim() &&
        whatsappHasVerification)
  );
  const whatsappCanSave = Boolean(
    !whatsappForm.isActive ||
      (whatsappHasAccessToken &&
        whatsappHasWebhookSecret &&
        whatsappForm.phoneNumberId.trim() &&
        whatsappForm.businessAccountId.trim() &&
        whatsappHasVerification)
  );
  const aiReady = Boolean(
    aiForm.provider && aiForm.model && (aiForm.hasApiKey || aiForm.apiKey.trim())
  );
  const aiCanSave = Boolean(
    aiForm.provider && aiForm.model && (aiForm.hasApiKey || aiForm.apiKey.trim())
  );
  const crmReady = Boolean(
    !crmForm.isActive ||
      (crmForm.provider.trim() &&
        (crmForm.apiKey.trim() ||
          crmForm.accessToken.trim() ||
          crmForm.hasApiKey ||
          crmForm.hasAccessToken))
  );
  const crmCanSave = Boolean(
    !crmForm.isActive ||
      (crmForm.provider.trim() &&
        (crmForm.apiKey.trim() ||
          crmForm.accessToken.trim() ||
          crmForm.hasApiKey ||
          crmForm.hasAccessToken))
  );
  const crmCanTest = Boolean(crmForm.provider.trim() && (crmForm.apiKey.trim() || crmForm.hasApiKey));

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Configure the internal orchestration tool for WhatsApp, Vapi, AI prompts, and CRM sync.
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

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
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
                ? "Core WhatsApp fields are configured."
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
      </div>

      <div className="flex gap-2 border-b">
        {[
          { id: "workspace", label: "Workspace" },
          { id: "whatsapp", label: "WhatsApp" },
          { id: "architecture", label: "Architecture" },
          { id: "vapi", label: "Vapi AI" },
          { id: "ai", label: "AI Prompts" },
          { id: "crm", label: "CRM Sync" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => selectTab(tab.id as Tab)}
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
        {activeTab === "workspace" && (
          <div className="space-y-5">
            {!workspaceReady ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Complete the workspace name, business type, and timezone so the chat, follow-up, and Vapi layers all receive stable business context.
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
                  setBusinessProfile((current) => ({ ...current, businessType: value }))
                }
              />
              <SelectField
                label="Timezone"
                value={businessProfile.timezone}
                options={mergeCurrentOption(
                  WORKSPACE_TIMEZONE_OPTIONS,
                  businessProfile.timezone
                )}
                onChange={(value) =>
                  setBusinessProfile((current) => ({ ...current, timezone: value }))
                }
              />
            </div>

            <TextAreaField
              label="Target Audience"
              value={businessProfile.targetAudience}
              rows={3}
              onChange={(value) =>
                setBusinessProfile((current) => ({ ...current, targetAudience: value }))
              }
              placeholder="Who the ideal customer is, what role they have, and what they care about."
            />

            <TextAreaField
              label="Offer Summary"
              value={businessProfile.offerSummary}
              rows={3}
              onChange={(value) =>
                setBusinessProfile((current) => ({ ...current, offerSummary: value }))
              }
              placeholder="What products or services are being offered."
            />

            <TextAreaField
              label="Value Proposition"
              value={businessProfile.valueProposition}
              rows={3}
              onChange={(value) =>
                setBusinessProfile((current) => ({ ...current, valueProposition: value }))
              }
              placeholder="Why customers choose this business and what outcomes it delivers."
            />

            <TextAreaField
              label="Tone Guidelines"
              value={businessProfile.toneGuidelines}
              rows={3}
              onChange={(value) =>
                setBusinessProfile((current) => ({ ...current, toneGuidelines: value }))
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
                      This removes leads, conversations, bookings, sequences, knowledge bases, and integration settings.
                    </p>
                  </div>
                  <input
                    value={deleteConfirmation}
                    onChange={(event) => setDeleteConfirmation(event.target.value)}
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
        )}

        {activeTab === "whatsapp" && (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Wifi className="h-5 w-5 text-emerald-500" />
                  <h3 className="font-semibold">WhatsApp Configuration</h3>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Connect the client WhatsApp number and enable the AI chatbot channel.
                </p>
              </div>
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
            </div>

            {whatsappForm.isActive && !whatsappReady ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Finish the phone number ID, WhatsApp Business Account ID, access token, webhook secret, and verification setup before leaving this channel active.
              </div>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2">
              <Field
                label="Phone Number ID"
                value={whatsappForm.phoneNumberId}
                onChange={(value) =>
                  setWhatsappForm((current) => ({ ...current, phoneNumberId: value }))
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
            </div>

            <div className="space-y-4 rounded-2xl border p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <h4 className="font-medium">Meta Discovery</h4>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Pull phone numbers and approved templates from Meta, then select
                    them here instead of copying IDs by hand.
                  </p>
                </div>
                <button
                  onClick={() => void loadWhatsAppMetadata()}
                  disabled={metaLoading || !whatsappForm.businessAccountId.trim()}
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
                      (item) => item.id === value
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
                    Verified name: {selectedMetaPhoneNumber.verifiedName || "Not available"}
                  </p>
                  <p className="text-muted-foreground">
                    Quality: {selectedMetaPhoneNumber.qualityRating || "Unknown"} | Status:{" "}
                    {selectedMetaPhoneNumber.status || "Unknown"}
                  </p>
                </div>
              ) : null}

              {selectedMetaTemplate ? (
                <div className="space-y-3 rounded-xl bg-accent/50 p-4 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{selectedMetaTemplate.name}</span>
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

            {whatsappForm.embeddedSignupCompleted ? (
              <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
                Embedded signup completed
              </div>
            ) : null}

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
        )}

        {activeTab === "architecture" && <AgentArchitecturePanel />}

        {activeTab === "vapi" && <VapiSettingsPanel />}

        {activeTab === "ai" && (
          <div className="space-y-5">
            <div className="flex items-center gap-2">
              <Cpu className="h-5 w-5 text-primary" />
              <h3 className="font-semibold">AI Prompt Configuration</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Keep WhatsApp chatbot behavior separate from the Vapi voice agent prompt.
            </p>

            {!aiReady ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Choose the provider and model, then save a primary LLM API key before relying on the WhatsApp AI flows.
              </div>
            ) : null}

            <div className="rounded-2xl border bg-card/60 p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <h4 className="text-sm font-semibold">Live Provider Metadata</h4>
                  <p className="mt-1 text-sm text-muted-foreground">
                    The provider pickers stay scoped to the chat and embedding runtimes this app already supports, but the model fields below can now load live options and still accept any exact model ID manually.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadAiMetadata()}
                  disabled={aiMetadataLoading}
                  className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
                >
                  {aiMetadataLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  Fetch Available Models
                </button>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div className="rounded-xl bg-background p-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    Chat model source
                  </p>
                  <p className="mt-1 text-sm font-medium">
                    {aiModelSource === "live" ? "Live provider API" : "Built-in fallback"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {effectiveAiModelCatalog.length} chat models visible
                  </p>
                </div>
                <div className="rounded-xl bg-background p-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    Embedding model source
                  </p>
                  <p className="mt-1 text-sm font-medium">
                    {embeddingModelSource === "live"
                      ? "Live provider API"
                      : "Built-in fallback"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {effectiveEmbeddingModelCatalog.length} embedding models visible
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-4 xl:grid-cols-2">
                <ModelCatalogCard
                  title="Available Chat Models"
                  models={effectiveAiModelCatalog}
                  selectedModel={aiForm.model}
                  source={aiModelSource}
                  helperText="Click any model to apply it to the chat model field below."
                  onSelect={(value) =>
                    setAiForm((current) => ({ ...current, model: value }))
                  }
                />
                <ModelCatalogCard
                  title="Available Embedding Models"
                  models={effectiveEmbeddingModelCatalog}
                  selectedModel={aiForm.embeddingModel}
                  source={embeddingModelSource}
                  helperText="Click any model to apply it to the embedding model field below."
                  onSelect={(value) =>
                    setAiForm((current) => ({
                      ...current,
                      embeddingModel: value,
                    }))
                  }
                />
              </div>

              {aiMetadataNotice ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  {aiMetadataNotice}
                </p>
              ) : null}
              {aiMetadataError ? (
                <p className="mt-3 text-sm text-destructive">{aiMetadataError}</p>
              ) : null}
            </div>

            <div className="rounded-2xl border bg-card/60 p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <h4 className="text-sm font-semibold">GitHub Models Access</h4>
                  <p className="mt-1 text-sm text-muted-foreground">
                    In this app, GitHub Copilot-hosted usage means GitHub Models API access to GitHub-hosted models such as <code>openai/gpt-5-mini</code>. Use the simpler token-first path or start a GitHub device login from the dashboard. The app does not borrow your IDE&apos;s private Copilot session.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGitHubConnect}
                    disabled={
                      !aiForm.githubDeviceFlowConfigured || githubConnectLoading
                    }
                    className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
                  >
                    {githubConnectLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ExternalLink className="h-4 w-4" />
                    )}
                    {aiForm.hasGitHubConnection
                      ? "Reconnect with device login"
                      : "Start device login"}
                  </button>
                  {githubDeviceFlow ? (
                    <button
                      type="button"
                      onClick={() => setGitHubDeviceFlow(null)}
                      className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent"
                    >
                      Clear session
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div className="rounded-xl bg-background p-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    Connection
                  </p>
                  <p className="mt-1 text-sm font-medium">
                    {aiForm.hasGitHubConnection
                      ? aiForm.githubModelsUserLogin
                        ? `Connected as ${aiForm.githubModelsUserLogin}`
                        : "Connected"
                      : "Not connected yet"}
                  </p>
                </div>
                <div className="rounded-xl bg-background p-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    Access token
                  </p>
                  <p className="mt-1 text-sm font-medium">
                    {aiForm.githubModelsTokenExpiresAt
                      ? `Expires ${formatDateTimeLabel(
                          aiForm.githubModelsTokenExpiresAt
                        )}`
                      : aiForm.hasGitHubConnection
                        ? "Managed by the saved GitHub connection"
                        : "No GitHub connection saved"}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-[1.1fr,0.9fr]">
                <div className="rounded-xl bg-background p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">
                        Token import
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Paste a GitHub token if you want the simplest path. Good fits are fine-grained <code>github_pat_</code> tokens with GitHub Models access, or app-issued <code>gho_</code> / <code>ghu_</code> user tokens created through the GitHub login flows below.
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-3 sm:grid-cols-[1fr,auto] sm:items-end">
                    <SecretField
                      label="GitHub token"
                      value={githubTokenInput}
                      placeholder="github_pat_..., gho_..., or ghu_..."
                      helperText="The app verifies the token before saving it. Existing OpenAI, Anthropic, Gemini, and OpenRouter keys still remain available."
                      shown={showGitHubToken}
                      onToggle={() => setShowGitHubToken((current) => !current)}
                      onChange={setGithubTokenInput}
                    />
                    <button
                      type="button"
                      onClick={handleGitHubTokenSave}
                      disabled={githubTokenSaving || !githubTokenInput.trim()}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                    >
                      {githubTokenSaving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      Save token
                    </button>
                  </div>
                </div>

                <div className="rounded-xl bg-background p-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    Device login
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    This official GitHub App device flow only needs <code>GITHUB_APP_CLIENT_ID</code>. Enable device flow in the GitHub App and give it the <code>Models</code> account permission set to <code>Read-only</code>. It avoids client-secret and callback friction for the normal dashboard connect path.
                  </p>
                  <div className="mt-3 space-y-3">
                    {githubDeviceFlow ? (
                      <>
                        <RouteBlock
                          label="One-time code"
                          value={githubDeviceFlow.userCode}
                          helperText="Open the verification URL in GitHub, paste this code, and keep this page open while the app polls."
                        />
                        <RouteBlock
                          label="Verification URL"
                          value={githubDeviceFlow.verificationUri}
                          helperText={
                            githubDeviceFlow.status === "waiting"
                              ? `Polling automatically until ${formatDateTimeLabel(
                                  githubDeviceFlow.expiresAt
                                )}.`
                              : githubDeviceFlow.message
                          }
                        />
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        No device login is running right now.
                      </p>
                    )}

                    {!aiForm.githubDeviceFlowConfigured ? (
                      <p className="text-sm text-amber-700">
                        Add `GITHUB_APP_CLIENT_ID` to the deployment to enable device login. Token import works without it.
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>

              {aiForm.githubWebFlowConfigured ? (
                <div className="mt-4">
                  <RouteBlock
                    label="Legacy callback URL"
                    value={
                      aiForm.githubCallbackUrl ||
                      `${origin}/api/integrations/github/callback`
                    }
                    helperText="Optional older web callback flow. Keep it only if you still want classic redirect-based GitHub auth."
                  />
                </div>
              ) : null}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <SelectField
                label="Primary Provider"
                value={aiForm.provider}
                options={AI_PROVIDER_OPTIONS}
                onChange={(value) =>
                  setAiForm((current) => ({
                    ...current,
                    provider: value,
                    hasApiKey:
                      value === savedAiProvider
                        ? value === "GITHUB"
                          ? current.hasGitHubConnection || savedAiHasCredential
                          : savedAiHasCredential
                        : value === "GITHUB"
                          ? current.hasGitHubConnection
                          : false,
                    model:
                      AI_MODEL_OPTIONS_BY_PROVIDER[value]?.[0]?.value ||
                      current.model,
                    }))
                }
              />
              <SuggestionField
                label="Model"
                value={aiForm.model}
                placeholder="gpt-4o"
                suggestions={effectiveAiModelSuggestions}
                helperText="Not locked to the fallback list. Paste any supported model ID if your provider already exposes it."
                onChange={(value) =>
                  setAiForm((current) => ({ ...current, model: value }))
                }
              />
              <SecretField
                label="LLM API Key"
                value={aiForm.apiKey}
                placeholder={getAiApiKeyPlaceholder(aiForm.provider, aiForm.hasApiKey)}
                helperText={getAiApiKeyHelperText(aiForm.provider)}
                shown={showAiApiKey}
                onToggle={() => setShowAiApiKey((current) => !current)}
                onChange={(value) =>
                  setAiForm((current) => ({ ...current, apiKey: value }))
                }
              />
            </div>

            <div className="rounded-2xl border bg-card/60 p-4">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-primary" />
                <h4 className="text-sm font-semibold">Knowledge Base Embeddings</h4>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                These settings control document indexing and RAG retrieval. Changing the embedding provider or model will reindex existing knowledge-base documents for this workspace.
              </p>

              <div className="mt-4 grid gap-4 md:grid-cols-3">
                <SelectField
                  label="Embedding Provider"
                  value={aiForm.embeddingProvider}
                  options={EMBEDDING_PROVIDER_OPTIONS}
                  onChange={(value) =>
                    setAiForm((current) => ({
                      ...current,
                      embeddingProvider: value,
                      hasEmbeddingApiKey:
                        value === savedEmbeddingProvider
                          ? value === "GITHUB"
                            ? current.hasGitHubConnection ||
                              savedEmbeddingHasCredential
                            : savedEmbeddingHasCredential
                          : value === "GITHUB"
                            ? current.hasGitHubConnection
                            : false,
                      embeddingModel:
                        EMBEDDING_MODEL_OPTIONS_BY_PROVIDER[value]?.[0]?.value ||
                        current.embeddingModel,
                    }))
                  }
                />
                <SuggestionField
                  label="Embedding Model"
                  value={aiForm.embeddingModel}
                  placeholder="text-embedding-3-small"
                  suggestions={effectiveEmbeddingModelSuggestions}
                  helperText="OpenAI, OpenRouter, and GitHub Models embedding IDs can all be entered directly if they are newer than the fallback list."
                  onChange={(value) =>
                    setAiForm((current) => ({
                      ...current,
                      embeddingModel: value,
                    }))
                  }
                />
                <SecretField
                  label="Embedding API Key"
                  value={aiForm.embeddingApiKey}
                  placeholder={
                    aiForm.hasEmbeddingApiKey
                      ? "Stored securely. Enter only to replace it."
                      : aiForm.embeddingProvider === "GITHUB"
                        ? "Enter the GitHub Models token"
                      : aiForm.embeddingProvider === "OPENROUTER"
                        ? "Enter the OpenRouter API key"
                        : "Enter the embedding API key"
                  }
                  shown={showEmbeddingApiKey}
                  onToggle={() =>
                    setShowEmbeddingApiKey((current) => !current)
                  }
                  onChange={(value) =>
                    setAiForm((current) => ({
                      ...current,
                      embeddingApiKey: value,
                    }))
                  }
                />
              </div>

              <p className="mt-3 text-xs text-muted-foreground">
                OpenRouter is still available for models like <code>nvidia/llama-nemotron-embed-vl-1b-v2:free</code>, and GitHub Models can now cover both chat and embeddings when you want a single-token setup.
              </p>
            </div>

            <PromptEditorField
              label="WhatsApp Chat Prompt"
              value={aiForm.chatSystemPrompt}
              rows={8}
              variableGroups={WHATSAPP_PROMPT_VARIABLE_GROUPS}
              helperText="These workspace-level variables are rendered by the app before the prompt is sent to the LLM. Lead memory, timeline, assets, and knowledge base context are already attached automatically."
              onChange={(value) =>
                setAiForm((current) => ({
                  ...current,
                  chatSystemPrompt: value,
                }))
              }
            />

            <PromptEditorField
              label="WhatsApp Follow-up Prompt"
              value={aiForm.followUpPrompt}
              rows={6}
              variableGroups={WHATSAPP_PROMPT_VARIABLE_GROUPS}
              helperText="Use the picker for stable workspace placeholders like business type, offer summary, timezone, and current date."
              onChange={(value) =>
                setAiForm((current) => ({
                  ...current,
                  followUpPrompt: value,
                }))
              }
            />

            <TextAreaField
              label="Qualification Criteria"
              value={aiForm.qualificationCriteria}
              rows={4}
              onChange={(value) =>
                setAiForm((current) => ({
                  ...current,
                  qualificationCriteria: value,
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
        )}

        {activeTab === "crm" && (
          <div className="space-y-5">
            <h3 className="font-semibold">CRM Sync</h3>

            {crmForm.isActive && !crmReady ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Add the provider and at least one valid credential before keeping CRM sync active.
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
                    crmTestResult.connected ? "text-emerald-600" : "text-destructive"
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
        )}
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
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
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
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      <div className="relative">
        <input
          type={shown ? "text" : "password"}
          value={value}
          placeholder={placeholder}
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
    return "Enter a GitHub token or use the GitHub access card above";
  }

  if (provider === "OPENROUTER") {
    return "Enter the OpenRouter API key";
  }

  return "Enter the primary LLM API key";
}

function getAiApiKeyHelperText(provider: string) {
  if (provider === "GITHUB") {
    return "Use a fine-grained GitHub PAT with GitHub Models access, or a GitHub App user token saved from the access card above. Then choose model IDs like openai/gpt-5-mini or other live catalog entries loaded from GitHub.";
  }

  if (provider === "OPENROUTER") {
    return "OpenRouter exposes a broad cross-provider catalog. You can keep using direct provider keys elsewhere and switch this workspace to OpenRouter only when you want that wider model surface.";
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
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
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
  onChange,
}: {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function SuggestionField({
  label,
  value,
  onChange,
  suggestions,
  placeholder,
  helperText,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  placeholder?: string;
  helperText?: string;
}) {
  const listId = useId();

  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      <input
        type="text"
        list={suggestions.length ? listId : undefined}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
      />
      {suggestions.length ? (
        <datalist id={listId}>
          {suggestions.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>
      ) : null}
      {helperText ? (
        <p className="text-xs text-muted-foreground">{helperText}</p>
      ) : null}
    </div>
  );
}

function ModelCatalogCard({
  title,
  models,
  selectedModel,
  source,
  helperText,
  onSelect,
}: {
  title: string;
  models: AIModelCatalogItem[];
  selectedModel: string;
  source: "live" | "fallback";
  helperText?: string;
  onSelect: (value: string) => void;
}) {
  return (
    <div className="rounded-xl bg-background p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">{title}</p>
          {helperText ? (
            <p className="mt-1 text-xs text-muted-foreground">{helperText}</p>
          ) : null}
        </div>
        <span className="rounded-full border px-2 py-1 text-[11px] font-medium text-muted-foreground">
          {source === "live" ? "Live" : "Fallback"}
        </span>
      </div>

      {models.length ? (
        <div className="mt-3 max-h-72 space-y-2 overflow-auto pr-1">
          {models.map((model) => {
            const isSelected = model.id === selectedModel;
            const label = model.label.trim() || model.id;

            return (
              <button
                key={`${model.provider}:${model.id}`}
                type="button"
                onClick={() => onSelect(model.id)}
                className={`flex w-full flex-col rounded-xl border px-3 py-2 text-left transition-colors ${
                  isSelected
                    ? "border-primary bg-primary/5"
                    : "hover:bg-accent"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium">{label}</span>
                  {isSelected ? (
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                      Selected
                    </span>
                  ) : null}
                </div>
                {label !== model.id ? (
                  <code className="mt-1 break-all text-[11px] text-muted-foreground">
                    {model.id}
                  </code>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          No models are visible for this provider yet.
        </p>
      )}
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
          {ready ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
          {ready ? "Ready" : "Needs attention"}
        </span>
      </div>
    </div>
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
          <p className="mb-1 text-xs font-medium text-muted-foreground">{label}</p>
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

function parseQualificationCriteria(input: string) {
  if (!input.trim()) {
    return null;
  }

  try {
    return JSON.parse(input);
  } catch {
    return input;
  }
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

function buildSuggestionValues(primary: string[], currentValues: string[] = []) {
  const seen = new Set<string>();
  return [...currentValues, ...primary]
    .map((value) => value.trim())
    .filter(Boolean)
    .filter((value) => {
      if (seen.has(value)) {
        return false;
      }
      seen.add(value);
      return true;
    });
}

function buildFallbackModelCatalog(
  provider: string,
  options: SelectOption[],
  currentValue: string
) {
  const currentOption = currentValue.trim()
    ? [{ value: currentValue.trim(), label: currentValue.trim() }]
    : [];

  return dedupeModelCatalog(
    [...currentOption, ...options].map((option) => ({
      id: option.value,
      label: option.label || option.value,
      provider,
    }))
  );
}

function dedupeModelCatalog(models: AIModelCatalogItem[]) {
  const seen = new Set<string>();
  return models.filter((model) => {
    const id = model.id.trim();
    if (!id || seen.has(id)) {
      return false;
    }
    seen.add(id);
    return true;
  });
}

function buildAiMetadataFingerprint(input: {
  provider: string;
  apiKey: string;
  hasApiKey: boolean;
  embeddingProvider: string;
  embeddingApiKey: string;
  hasEmbeddingApiKey: boolean;
}) {
  return [
    input.provider,
    input.apiKey.trim(),
    input.hasApiKey ? "stored-chat-key" : "no-stored-chat-key",
    input.embeddingProvider,
    input.embeddingApiKey.trim(),
    input.hasEmbeddingApiKey ? "stored-embedding-key" : "no-stored-embedding-key",
  ].join("|");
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
