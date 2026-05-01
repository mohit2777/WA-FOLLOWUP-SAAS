export type PromptVariableDefinition = {
  token: string;
  label: string;
  description: string;
};

export type PromptVariableGroup = {
  id: string;
  label: string;
  variables: PromptVariableDefinition[];
};

export type SelectOption = {
  value: string;
  label: string;
};

export const WORKSPACE_TIMEZONE_OPTIONS: SelectOption[] = [
  { value: "UTC", label: "UTC" },
  { value: "Asia/Kolkata", label: "India (Asia/Kolkata)" },
  { value: "Asia/Dubai", label: "Dubai (Asia/Dubai)" },
  { value: "Asia/Singapore", label: "Singapore (Asia/Singapore)" },
  { value: "Asia/Tokyo", label: "Tokyo (Asia/Tokyo)" },
  { value: "Europe/London", label: "London (Europe/London)" },
  { value: "Europe/Berlin", label: "Berlin (Europe/Berlin)" },
  { value: "America/New_York", label: "New York (America/New_York)" },
  { value: "America/Chicago", label: "Chicago (America/Chicago)" },
  { value: "America/Denver", label: "Denver (America/Denver)" },
  { value: "America/Los_Angeles", label: "Los Angeles (America/Los_Angeles)" },
  { value: "Australia/Sydney", label: "Sydney (Australia/Sydney)" },
];

export const AI_PROVIDER_OPTIONS: SelectOption[] = [
  { value: "OPENAI", label: "OpenAI" },
  { value: "ANTHROPIC", label: "Anthropic" },
  { value: "GEMINI", label: "Gemini" },
  { value: "GITHUB", label: "GitHub Models / Copilot-hosted" },
  { value: "OPENROUTER", label: "OpenRouter" },
];

export const EMBEDDING_PROVIDER_OPTIONS: SelectOption[] = [
  { value: "OPENAI", label: "OpenAI" },
  { value: "OPENROUTER", label: "OpenRouter" },
  { value: "GITHUB", label: "GitHub Models" },
];

export const AI_MODEL_OPTIONS_BY_PROVIDER: Record<string, SelectOption[]> = {
  OPENAI: [
    { value: "gpt-5.5", label: "gpt-5.5" },
    { value: "gpt-5.4", label: "gpt-5.4" },
    { value: "gpt-5.4-mini", label: "gpt-5.4-mini" },
    { value: "gpt-5.4-nano", label: "gpt-5.4-nano" },
    { value: "gpt-5-mini", label: "gpt-5-mini" },
    { value: "gpt-5.2", label: "gpt-5.2" },
    { value: "gpt-5", label: "gpt-5" },
    { value: "gpt-4o", label: "gpt-4o" },
    { value: "gpt-4o-mini", label: "gpt-4o-mini" },
    { value: "gpt-4.1", label: "gpt-4.1" },
    { value: "gpt-4.1-mini", label: "gpt-4.1-mini" },
  ],
  ANTHROPIC: [
    { value: "claude-opus-4-7", label: "claude-opus-4-7" },
    { value: "claude-sonnet-4-6", label: "claude-sonnet-4-6" },
    { value: "claude-haiku-4-5", label: "claude-haiku-4-5" },
    { value: "claude-opus-4-20250514", label: "claude-opus-4-20250514" },
    { value: "claude-sonnet-4-20250514", label: "claude-sonnet-4-20250514" },
    { value: "claude-3-5-sonnet-latest", label: "claude-3-5-sonnet-latest" },
  ],
  GEMINI: [
    { value: "gemini-2.5-pro", label: "gemini-2.5-pro" },
    { value: "gemini-2.5-flash", label: "gemini-2.5-flash" },
    { value: "gemini-2.5-flash-lite", label: "gemini-2.5-flash-lite" },
    { value: "gemini-2.0-flash", label: "gemini-2.0-flash" },
    { value: "gemini-1.5-pro", label: "gemini-1.5-pro" },
    { value: "gemini-pro", label: "gemini-pro" },
  ],
  GITHUB: [
    { value: "openai/gpt-5-mini", label: "openai/gpt-5-mini" },
    { value: "openai/gpt-5.2", label: "openai/gpt-5.2" },
    { value: "openai/gpt-4.1", label: "openai/gpt-4.1" },
    {
      value: "anthropic/claude-sonnet-4-6",
      label: "anthropic/claude-sonnet-4-6",
    },
    { value: "google/gemini-2.5-pro", label: "google/gemini-2.5-pro" },
  ],
  OPENROUTER: [
    { value: "openai/gpt-5-mini", label: "openai/gpt-5-mini" },
    { value: "openai/gpt-5.4-mini", label: "openai/gpt-5.4-mini" },
    { value: "openai/gpt-4.1", label: "openai/gpt-4.1" },
    {
      value: "anthropic/claude-sonnet-4-6",
      label: "anthropic/claude-sonnet-4-6",
    },
    { value: "google/gemini-2.5-pro", label: "google/gemini-2.5-pro" },
  ],
};

export const EMBEDDING_MODEL_OPTIONS_BY_PROVIDER: Record<string, SelectOption[]> = {
  OPENAI: [
    { value: "text-embedding-ada-002", label: "text-embedding-ada-002" },
    { value: "text-embedding-3-small", label: "text-embedding-3-small" },
    { value: "text-embedding-3-large", label: "text-embedding-3-large" },
  ],
  OPENROUTER: [
    {
      value: "nvidia/llama-nemotron-embed-vl-1b-v2:free",
      label: "nvidia/llama-nemotron-embed-vl-1b-v2:free",
    },
    { value: "openai/text-embedding-3-small", label: "openai/text-embedding-3-small" },
    { value: "openai/text-embedding-3-large", label: "openai/text-embedding-3-large" },
  ],
  GITHUB: [
    { value: "openai/text-embedding-3-small", label: "openai/text-embedding-3-small" },
    { value: "openai/text-embedding-3-large", label: "openai/text-embedding-3-large" },
  ],
};

export const VAPI_MODEL_PROVIDER_OPTIONS: SelectOption[] = [
  { value: "openai", label: "OpenAI" },
  { value: "anthropic", label: "Anthropic" },
  { value: "google", label: "Google" },
  { value: "groq", label: "Groq" },
  { value: "openrouter", label: "OpenRouter / OpenAI-compatible" },
];

export const VAPI_MODEL_OPTIONS_BY_PROVIDER: Record<string, SelectOption[]> = {
  openai: [
    { value: "gpt-5.2", label: "gpt-5.2" },
    { value: "gpt-5", label: "gpt-5" },
    { value: "gpt-4o", label: "gpt-4o" },
    { value: "gpt-4o-mini", label: "gpt-4o-mini" },
    { value: "gpt-4.1", label: "gpt-4.1" },
    { value: "gpt-4.1-mini", label: "gpt-4.1-mini" },
  ],
  anthropic: [
    { value: "claude-opus-4-7", label: "claude-opus-4-7" },
    { value: "claude-sonnet-4-6", label: "claude-sonnet-4-6" },
    { value: "claude-haiku-4-5", label: "claude-haiku-4-5" },
    { value: "claude-sonnet-4-20250514", label: "claude-sonnet-4-20250514" },
    { value: "claude-3-5-sonnet-latest", label: "claude-3-5-sonnet-latest" },
  ],
  google: [
    { value: "gemini-2.5-pro", label: "gemini-2.5-pro" },
    { value: "gemini-2.5-flash", label: "gemini-2.5-flash" },
    { value: "gemini-2.5-flash-lite", label: "gemini-2.5-flash-lite" },
    { value: "gemini-2.0-flash", label: "gemini-2.0-flash" },
    { value: "gemini-1.5-pro", label: "gemini-1.5-pro" },
  ],
  groq: [
    { value: "llama-3.3-70b-versatile", label: "llama-3.3-70b-versatile" },
    { value: "mixtral-8x7b-32768", label: "mixtral-8x7b-32768" },
  ],
  openrouter: [
    { value: "openai/gpt-4o", label: "openai/gpt-4o" },
    { value: "anthropic/claude-3.5-sonnet", label: "anthropic/claude-3.5-sonnet" },
  ],
};

export const VAPI_VOICE_PROVIDER_OPTIONS: SelectOption[] = [
  { value: "vapi", label: "Vapi Voices" },
  { value: "11labs", label: "ElevenLabs" },
  { value: "openai", label: "OpenAI" },
  { value: "cartesia", label: "Cartesia" },
  { value: "playht", label: "PlayHT" },
  { value: "deepgram", label: "Deepgram" },
];

export const VAPI_VOICE_ID_SUGGESTIONS_BY_PROVIDER: Record<string, string[]> = {
  vapi: [
    "Elliot",
    "Savannah",
    "Rohan",
    "Emma New",
    "Clara New",
    "Nico New",
    "Kai New",
    "Sagar New",
    "Godfrey New",
    "Neil New",
    "Leo",
    "Zoe",
    "Mia",
    "Jess",
    "Zac",
    "Dan",
    "Leah",
    "Tara",
  ],
};

export const VAPI_TRANSCRIBER_PROVIDER_OPTIONS: SelectOption[] = [
  { value: "deepgram", label: "Deepgram" },
  { value: "assembly-ai", label: "AssemblyAI" },
  { value: "azure", label: "Azure" },
  { value: "google", label: "Google" },
  { value: "gladia", label: "Gladia" },
  { value: "speechmatics", label: "Speechmatics" },
  { value: "openai", label: "OpenAI" },
];

export const VAPI_TRANSCRIBER_MODEL_OPTIONS_BY_PROVIDER: Record<
  string,
  SelectOption[]
> = {
  deepgram: [
    { value: "nova-3", label: "nova-3" },
    { value: "nova-3-general", label: "nova-3-general" },
    { value: "nova-3-medical", label: "nova-3-medical" },
    { value: "flux-general-en", label: "flux-general-en" },
    { value: "nova-2", label: "nova-2" },
  ],
  "assembly-ai": [
    {
      value: "universal-streaming-english",
      label: "universal-streaming-english",
    },
    {
      value: "universal-streaming-multilingual",
      label: "universal-streaming-multilingual",
    },
  ],
  azure: [{ value: "default", label: "default" }],
  google: [{ value: "default", label: "default" }],
  gladia: [{ value: "default", label: "default" }],
  speechmatics: [{ value: "default", label: "default" }],
  openai: [{ value: "gpt-4o-transcribe", label: "gpt-4o-transcribe" }],
};

export const VAPI_LANGUAGE_OPTIONS: SelectOption[] = [
  { value: "en", label: "English (en)" },
  { value: "en-US", label: "English US (en-US)" },
  { value: "hi", label: "Hindi (hi)" },
  { value: "multi", label: "Multilingual auto-detect (multi)" },
  { value: "ar", label: "Arabic (ar)" },
  { value: "ur", label: "Urdu (ur)" },
  { value: "tl", label: "Tagalog (tl)" },
];

export const WHATSAPP_PROMPT_VARIABLE_GROUPS: PromptVariableGroup[] = [
  {
    id: "workspace",
    label: "Workspace",
    variables: [
      {
        token: "{{workspace_name}}",
        label: "Workspace name",
        description: "The current workspace or business name.",
      },
      {
        token: "{{business_description}}",
        label: "Business description",
        description: "The long-form business description from workspace settings.",
      },
      {
        token: "{{business_type}}",
        label: "Business type",
        description: "The type of business configured in workspace settings.",
      },
      {
        token: "{{target_audience}}",
        label: "Target audience",
        description: "Who the business serves and what kind of customer it targets.",
      },
      {
        token: "{{offer_summary}}",
        label: "Offer summary",
        description: "The main products or services the business offers.",
      },
      {
        token: "{{value_proposition}}",
        label: "Value proposition",
        description: "Why customers choose this business.",
      },
    ],
  },
  {
    id: "guidance",
    label: "Guidance",
    variables: [
      {
        token: "{{tone_guidelines}}",
        label: "Tone guidelines",
        description: "How the assistant should sound.",
      },
      {
        token: "{{booking_instructions}}",
        label: "Booking instructions",
        description: "Rules for when and how booking should happen.",
      },
      {
        token: "{{escalation_instructions}}",
        label: "Escalation instructions",
        description: "When to hand off to a human or stop autonomous handling.",
      },
      {
        token: "{{supported_languages}}",
        label: "Supported languages",
        description: "Comma-separated supported languages from workspace settings.",
      },
      {
        token: "{{prohibited_claims}}",
        label: "Prohibited claims",
        description: "Claims the assistant must avoid making.",
      },
      {
        token: "{{workspace_timezone}}",
        label: "Workspace timezone",
        description: "The timezone saved on the workspace business profile.",
      },
    ],
  },
  {
    id: "time",
    label: "Time",
    variables: [
      {
        token: "{{current_date}}",
        label: "Current date",
        description: "Rendered in the workspace timezone.",
      },
      {
        token: "{{current_datetime}}",
        label: "Current datetime",
        description: "Rendered in the workspace timezone.",
      },
    ],
  },
];

export const VAPI_PROMPT_VARIABLE_GROUPS: PromptVariableGroup[] = [
  {
    id: "defaults",
    label: "Built-in",
    variables: [
      {
        token: "{{now}}",
        label: "Current UTC datetime",
        description:
          "Built into Vapi. It is filled automatically in UTC at runtime.",
      },
    ],
  },
  {
    id: "workspace",
    label: "Workspace",
    variables: [
      {
        token: "{{workspaceName}}",
        label: "Workspace name",
        description: "The workspace or business name.",
      },
      {
        token: "{{businessDescription}}",
        label: "Business description",
        description: "Long-form business description from workspace settings.",
      },
      {
        token: "{{businessType}}",
        label: "Business type",
        description: "Structured business type from workspace settings.",
      },
      {
        token: "{{targetAudience}}",
        label: "Target audience",
        description: "Who the business serves.",
      },
      {
        token: "{{offerSummary}}",
        label: "Offer summary",
        description: "Main products or services offered.",
      },
      {
        token: "{{valueProposition}}",
        label: "Value proposition",
        description: "Why customers choose the business.",
      },
      {
        token: "{{toneGuidelines}}",
        label: "Tone guidelines",
        description: "How the voice agent should sound.",
      },
      {
        token: "{{bookingInstructions}}",
        label: "Booking instructions",
        description: "Rules for when and how booking should happen.",
      },
      {
        token: "{{escalationInstructions}}",
        label: "Escalation instructions",
        description: "When to hand off to a human or stop autonomous handling.",
      },
      {
        token: "{{prohibitedClaims}}",
        label: "Prohibited claims",
        description: "Claims the assistant should avoid making.",
      },
      {
        token: "{{supportedLanguages}}",
        label: "Supported languages",
        description: "Languages supported by the business.",
      },
      {
        token: "{{workspaceTimezone}}",
        label: "Workspace timezone",
        description: "Timezone configured on the workspace.",
      },
    ],
  },
  {
    id: "lead",
    label: "Lead",
    variables: [
      {
        token: "{{leadName}}",
        label: "Lead name",
        description: "Lead's name or WhatsApp display name.",
      },
      {
        token: "{{leadCompany}}",
        label: "Lead company",
        description: "Lead company if known.",
      },
      {
        token: "{{leadPhone}}",
        label: "Lead phone",
        description: "Lead phone number.",
      },
      {
        token: "{{leadEmail}}",
        label: "Lead email",
        description: "Lead email if known.",
      },
      {
        token: "{{leadStatus}}",
        label: "Lead status",
        description: "Current lead status in the CRM pipeline.",
      },
      {
        token: "{{leadScore}}",
        label: "Lead score",
        description: "Qualification score stored for the lead.",
      },
      {
        token: "{{leadTags}}",
        label: "Lead tags",
        description: "Any tags currently assigned to the lead.",
      },
    ],
  },
  {
    id: "time",
    label: "Time and memory",
    variables: [
      {
        token: "{{currentDate}}",
        label: "Current date",
        description: "Current date in the workspace timezone.",
      },
      {
        token: "{{currentDateTime}}",
        label: "Current datetime",
        description: "Current datetime in the workspace timezone.",
      },
      {
        token: "{{lastInboundAt}}",
        label: "Last inbound timestamp",
        description: "When the lead last messaged the business.",
      },
      {
        token: "{{lastOutboundAt}}",
        label: "Last outbound timestamp",
        description: "When the business last sent a message.",
      },
      {
        token: "{{lastCallAt}}",
        label: "Last call timestamp",
        description: "When the lead last received an AI call.",
      },
      {
        token: "{{lastCallOutcome}}",
        label: "Last call outcome",
        description: "Latest known call outcome summary.",
      },
      {
        token: "{{daysSinceLastInbound}}",
        label: "Days since last inbound",
        description: "Whole days since the lead last sent a message.",
      },
      {
        token: "{{daysSinceLastOutbound}}",
        label: "Days since last outbound",
        description: "Whole days since the business last sent a message.",
      },
      {
        token: "{{daysSinceLastCall}}",
        label: "Days since last call",
        description: "Whole days since the last AI call.",
      },
      {
        token: "{{nextBestAction}}",
        label: "Next best action",
        description: "Current suggested next action from lead memory.",
      },
    ],
  },
  {
    id: "knowledge",
    label: "Knowledge",
    variables: [
      {
        token: "{{knowledgeCatalog}}",
        label: "Knowledge catalog",
        description: "List of knowledge base labels and guides available to the agent.",
      },
      {
        token: "{{conversationSummary}}",
        label: "Conversation summary",
        description: "Recent WhatsApp and voice context summary prepared by the app.",
      },
    ],
  },
];
