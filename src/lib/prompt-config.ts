import type { PromptVariableGroup } from "@/lib/vapi-placeholders";

export type {
  PromptVariableDefinition,
  PromptVariableGroup,
} from "@/lib/vapi-placeholders";
export { VAPI_PROMPT_VARIABLE_GROUPS } from "@/lib/vapi-placeholders";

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
  { value: "GITHUB", label: "GitHub Copilot" },
  { value: "OPENAI", label: "OpenAI" },
  { value: "GROQ", label: "Groq" },
  { value: "GEMINI", label: "Gemini" },
  { value: "OPENROUTER", label: "OpenRouter" },
];

export const EMBEDDING_PROVIDER_OPTIONS: SelectOption[] = [
  { value: "OPENAI", label: "OpenAI" },
  { value: "OPENROUTER", label: "OpenRouter" },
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
