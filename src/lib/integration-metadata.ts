const META_GRAPH_URL = "https://graph.facebook.com/v21.0";
const VAPI_API_BASE = "https://api.vapi.ai";

export type MetaPhoneNumberSummary = {
  id: string;
  displayPhoneNumber: string;
  verifiedName?: string;
  qualityRating?: string;
  nameStatus?: string;
  status?: string;
};

export type MetaTemplateSummary = {
  id: string;
  name: string;
  status?: string;
  category?: string;
  language?: string;
  bodyText?: string;
  headerText?: string;
  footerText?: string;
  variableTokens: string[];
};

type MetaTemplateComponent = {
  type?: string;
  text?: string;
};

type MetaTemplatePage = {
  data?: Array<{
    id: string;
    name: string;
    status?: string;
    category?: string;
    language?: string;
    components?: MetaTemplateComponent[];
  }>;
  paging?: { next?: string };
};

export type VapiPhoneNumberSummary = {
  id: string;
  number?: string;
  name?: string;
  status?: string;
  provider?: string;
  assistantId?: string;
};

export async function listMetaPhoneNumbers(input: {
  accessToken: string;
  businessAccountId: string;
}) {
  const result = await metaFetchJson<{
    data?: Array<{
      id: string;
      display_phone_number?: string;
      verified_name?: string;
      quality_rating?: string;
      name_status?: string;
      status?: string;
    }>;
  }>(
    `${META_GRAPH_URL}/${input.businessAccountId}/phone_numbers?fields=id,display_phone_number,verified_name,quality_rating,name_status,status`,
    input.accessToken
  );

  return (result.data || []).map((item) => ({
    id: item.id,
    displayPhoneNumber: item.display_phone_number || item.id,
    verifiedName: item.verified_name,
    qualityRating: item.quality_rating,
    nameStatus: item.name_status,
    status: item.status,
  })) satisfies MetaPhoneNumberSummary[];
}

export async function listMetaTemplates(input: {
  accessToken: string;
  businessAccountId: string;
}) {
  const templates: MetaTemplateSummary[] = [];
  let nextUrl:
    | string
    | null = `${META_GRAPH_URL}/${input.businessAccountId}/message_templates?fields=id,name,status,category,language,components&limit=200`;

  while (nextUrl) {
    const page: MetaTemplatePage = await metaFetchJson<MetaTemplatePage>(
      nextUrl,
      input.accessToken
    );

    for (const item of page.data || []) {
      const components = item.components || [];
      const headerText =
        components.find(
          (component: MetaTemplateComponent) => component.type === "HEADER"
        )?.text || "";
      const bodyText =
        components.find(
          (component: MetaTemplateComponent) => component.type === "BODY"
        )?.text || "";
      const footerText =
        components.find(
          (component: MetaTemplateComponent) => component.type === "FOOTER"
        )?.text || "";

      templates.push({
        id: item.id,
        name: item.name,
        status: item.status,
        category: item.category,
        language: item.language,
        headerText,
        bodyText,
        footerText,
        variableTokens: extractTemplateTokens(
          [headerText, bodyText, footerText].filter(Boolean).join("\n")
        ),
      });
    }

    nextUrl = page.paging?.next || null;
  }

  return templates;
}

export async function listVapiPhoneNumbers(apiKey: string) {
  const result = await vapiFetchJson<Array<Record<string, unknown>>>(
    "/phone-number",
    apiKey
  );

  return result.map((item) => ({
    id: String(item.id || ""),
    number: item.number ? String(item.number) : undefined,
    name: item.name ? String(item.name) : undefined,
    status: item.status ? String(item.status) : undefined,
    provider: item.provider ? String(item.provider) : undefined,
    assistantId: item.assistantId ? String(item.assistantId) : undefined,
  })) satisfies VapiPhoneNumberSummary[];
}

async function metaFetchJson<T>(url: string, accessToken: string) {
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  const result = await response.json();
  if (!response.ok) {
    const message =
      result?.error?.message || `Meta request failed (${response.status})`;
    throw new Error(message);
  }

  return result as T;
}

async function vapiFetchJson<T>(path: string, apiKey: string) {
  const response = await fetch(`${VAPI_API_BASE}${path}`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  const result = await response.json();
  if (!response.ok) {
    const message =
      result?.message ||
      result?.error ||
      `Vapi request failed (${response.status})`;
    throw new Error(typeof message === "string" ? message : JSON.stringify(message));
  }

  return result as T;
}

function extractTemplateTokens(text: string) {
  const matches = Array.from(text.matchAll(/{{\s*([^}]+?)\s*}}/g)).map(
    (match) => match[1].trim()
  );

  return Array.from(new Set(matches));
}
