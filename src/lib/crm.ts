export type CrmProvider = 'SALESFORCE' | 'HUBSPOT' | 'LEADSQUARED';

import axios, { AxiosError } from "axios";
import { shouldUseMockService } from "@/lib/mock-mode";

function extractErrorMessage(err: unknown): string {
  if (err instanceof AxiosError) {
    const axErr = err as AxiosError<{ message?: string; ExceptionMessage?: string; Message?: string }>;
    const data = axErr.response?.data;
    return data?.message || data?.ExceptionMessage || data?.Message || axErr.message;
  }
  return err instanceof Error ? err.message : String(err);
}

// ─── SSRF Protection ──────────────────────────────────────────

const ALLOWED_CRM_DOMAINS: Record<CrmProvider, RegExp[]> = {
  SALESFORCE: [/^https:\/\/[a-z0-9-]+\.(salesforce\.com|force\.com|my\.salesforce\.com)$/i],
  HUBSPOT: [], // HubSpot uses API key, no instanceUrl
  LEADSQUARED: [/^https:\/\/[a-z0-9-]+\.leadsquared\.com$/i],
};

function validateCrmUrl(url: string, provider: CrmProvider): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Invalid CRM instance URL");
  }

  // Must be HTTPS
  if (parsed.protocol !== "https:") {
    throw new Error("CRM instance URL must use HTTPS");
  }

  // Block private/internal IP ranges
  const hostname = parsed.hostname;
  const privatePatterns = [
    /^localhost$/i,
    /^127\./,
    /^10\./,
    /^172\.(1[6-9]|2\d|3[01])\./,
    /^192\.168\./,
    /^169\.254\./,  // AWS metadata
    /^0\./,
    /^\[::1\]$/,
    /^\[fd/i,       // IPv6 private
    /^\[fe80:/i,    // IPv6 link-local
    /^metadata\.google\.internal$/i,
  ];

  for (const pattern of privatePatterns) {
    if (pattern.test(hostname)) {
      throw new Error("CRM instance URL cannot point to internal/private addresses");
    }
  }

  // Validate against allowed domain patterns for the provider
  const allowedPatterns = ALLOWED_CRM_DOMAINS[provider];
  if (allowedPatterns && allowedPatterns.length > 0) {
    const origin = parsed.origin;
    const isAllowed = allowedPatterns.some((p) => p.test(origin));
    if (!isAllowed) {
      throw new Error(`CRM instance URL must be a valid ${provider} domain`);
    }
  }
}

// ─── TYPES ────────────────────────────────────────────────────

export interface CrmLeadData {
  name?: string;
  email?: string;
  phone: string;
  company?: string;
  score?: number;
  status?: string;
  tags?: string[];
  metadata?: Record<string, unknown>;
  source?: string;
}

export interface CrmSyncResult {
  success: boolean;
  crmRecordId?: string;
  error?: string;
  rawResponse?: unknown;
}

interface CrmClient {
  createLead(data: CrmLeadData, fieldMapping?: Record<string, string>): Promise<CrmSyncResult>;
  updateLead(crmRecordId: string, data: Partial<CrmLeadData>, fieldMapping?: Record<string, string>): Promise<CrmSyncResult>;
  testConnection(): Promise<{ connected: boolean; error?: string }>;
}

// ─── SALESFORCE ───────────────────────────────────────────────

function createSalesforceClient(instanceUrl: string, accessToken: string): CrmClient {
  const api = axios.create({
    baseURL: `${instanceUrl}/services/data/v59.0`,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    timeout: 15000,
  });

  function mapFields(data: CrmLeadData, fieldMapping?: Record<string, string>): Record<string, unknown> {
    const defaults: Record<string, unknown> = {
      LastName: data.name || "Unknown",
      Email: data.email,
      Phone: data.phone,
      Company: data.company || "Not Provided",
      LeadSource: data.source || "LeadFlow AI",
      Description: data.metadata ? JSON.stringify(data.metadata) : undefined,
    };

    if (data.score !== undefined) {
      defaults.Rating = data.score >= 80 ? "Hot" : data.score >= 50 ? "Warm" : "Cold";
    }

    if (fieldMapping) {
      const mapped: Record<string, unknown> = {};
      for (const [lfField, sfField] of Object.entries(fieldMapping)) {
        if ((data as any)[lfField] !== undefined) {
          mapped[sfField] = (data as any)[lfField];
        }
      }
      return { ...defaults, ...mapped };
    }

    return defaults;
  }

  return {
    async createLead(data, fieldMapping) {
      try {
        const payload = mapFields(data, fieldMapping);
        const res = await api.post("/sobjects/Lead", payload);
        return { success: true, crmRecordId: res.data.id, rawResponse: res.data };
      } catch (err) {
        const msg = extractErrorMessage(err);
        return { success: false, error: msg };
      }
    },

    async updateLead(crmRecordId, data, fieldMapping) {
      try {
        const payload = mapFields(data as CrmLeadData, fieldMapping);
        await api.patch(`/sobjects/Lead/${crmRecordId}`, payload);
        return { success: true, crmRecordId };
      } catch (err) {
        const msg = extractErrorMessage(err);
        return { success: false, error: msg };
      }
    },

    async testConnection() {
      try {
        await api.get("/sobjects/Lead/describe");
        return { connected: true };
      } catch (err) {
        const msg = extractErrorMessage(err);
        return { connected: false, error: msg };
      }
    },
  };
}

// ─── HUBSPOT ──────────────────────────────────────────────────

function createHubSpotClient(apiKey: string): CrmClient {
  const api = axios.create({
    baseURL: "https://api.hubapi.com",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    timeout: 15000,
  });

  function mapFields(data: CrmLeadData, fieldMapping?: Record<string, string>): Record<string, unknown> {
    const defaults: Record<string, unknown> = {
      firstname: data.name?.split(" ")[0] || "",
      lastname: data.name?.split(" ").slice(1).join(" ") || "Unknown",
      email: data.email,
      phone: data.phone,
      company: data.company,
      hs_lead_status: data.status || "NEW",
      leadsource: data.source || "LeadFlow AI",
    };

    if (data.score !== undefined) {
      defaults.hubspotscore = data.score;
    }

    if (fieldMapping) {
      const mapped: Record<string, unknown> = {};
      for (const [lfField, hsField] of Object.entries(fieldMapping)) {
        if ((data as any)[lfField] !== undefined) {
          mapped[hsField] = (data as any)[lfField];
        }
      }
      return { ...defaults, ...mapped };
    }

    return defaults;
  }

  return {
    async createLead(data, fieldMapping) {
      try {
        const properties = mapFields(data, fieldMapping);
        const res = await api.post("/crm/v3/objects/contacts", { properties });
        return { success: true, crmRecordId: res.data.id, rawResponse: res.data };
      } catch (err) {
        return { success: false, error: extractErrorMessage(err) };
      }
    },

    async updateLead(crmRecordId, data, fieldMapping) {
      try {
        const properties = mapFields(data as CrmLeadData, fieldMapping);
        await api.patch(`/crm/v3/objects/contacts/${crmRecordId}`, { properties });
        return { success: true, crmRecordId };
      } catch (err) {
        return { success: false, error: extractErrorMessage(err) };
      }
    },

    async testConnection() {
      try {
        await api.get("/crm/v3/objects/contacts?limit=1");
        return { connected: true };
      } catch (err) {
        return { connected: false, error: extractErrorMessage(err) };
      }
    },
  };
}

// ─── LEADSQUARED ──────────────────────────────────────────────

function createLeadSquaredClient(host: string, accessKey: string, secretKey: string): CrmClient {
  const api = axios.create({
    baseURL: `https://${host}/v2`,
    params: {
      accessKey,
      secretKey,
    },
    headers: { "Content-Type": "application/json" },
    timeout: 15000,
  });

  function mapFields(data: CrmLeadData, fieldMapping?: Record<string, string>): Array<{ Attribute: string; Value: unknown }> {
    const defaults: Array<{ Attribute: string; Value: unknown }> = [
      { Attribute: "FirstName", Value: data.name?.split(" ")[0] || "" },
      { Attribute: "LastName", Value: data.name?.split(" ").slice(1).join(" ") || "Unknown" },
      { Attribute: "EmailAddress", Value: data.email || "" },
      { Attribute: "Phone", Value: data.phone },
      { Attribute: "Company", Value: data.company || "" },
      { Attribute: "Source", Value: data.source || "LeadFlow AI" },
    ];

    if (data.score !== undefined) {
      defaults.push({ Attribute: "Score", Value: data.score });
    }

    if (fieldMapping) {
      for (const [lfField, lsAttr] of Object.entries(fieldMapping)) {
        if ((data as any)[lfField] !== undefined) {
          defaults.push({ Attribute: lsAttr, Value: (data as any)[lfField] });
        }
      }
    }

    return defaults;
  }

  return {
    async createLead(data, fieldMapping) {
      try {
        const payload = mapFields(data, fieldMapping);
        const res = await api.post("/LeadManagement.svc/Lead.Create", payload);
        const recordId = res.data?.Message?.Id || res.data?.Message?.AliasId;
        return { success: true, crmRecordId: recordId, rawResponse: res.data };
      } catch (err) {
        return { success: false, error: extractErrorMessage(err) };
      }
    },

    async updateLead(crmRecordId, data, fieldMapping) {
      try {
        const payload = mapFields(data as CrmLeadData, fieldMapping);
        await api.post(`/LeadManagement.svc/Lead.Update?leadId=${crmRecordId}`, payload);
        return { success: true, crmRecordId };
      } catch (err) {
        return { success: false, error: extractErrorMessage(err) };
      }
    },

    async testConnection() {
      try {
        await api.get("/LeadManagement.svc/Leads.GetByFilter?fromDate=2024-01-01&toDate=2024-01-02");
        return { connected: true };
      } catch (err) {
        return { connected: false, error: extractErrorMessage(err) };
      }
    },
  };
}

// ─── FACTORY ──────────────────────────────────────────────────

export interface CrmConfigData {
  provider: CrmProvider;
  apiKey: string;
  instanceUrl?: string;
  accessToken?: string;
}

export function createCrmClient(config: CrmConfigData): CrmClient {
  if (shouldUseMockService(config.apiKey)) {
    return {
      async createLead(data) {
        return {
          success: true,
          crmRecordId: `mock_crm_${Date.now()}`,
          rawResponse: { simulated: true, action: "create", data },
        };
      },
      async updateLead(crmRecordId, data) {
        return {
          success: true,
          crmRecordId,
          rawResponse: { simulated: true, action: "update", data },
        };
      },
      async testConnection() {
        return { connected: true };
      },
    };
  }

  switch (config.provider) {
    case "SALESFORCE":
      if (!config.instanceUrl || !config.accessToken) {
        throw new Error("Salesforce requires instanceUrl and accessToken");
      }
      validateCrmUrl(config.instanceUrl, "SALESFORCE");
      return createSalesforceClient(config.instanceUrl, config.accessToken);

    case "HUBSPOT":
      return createHubSpotClient(config.apiKey);

    case "LEADSQUARED": {
      if (!config.instanceUrl) {
        throw new Error("LeadSquared requires instance host URL");
      }
      validateCrmUrl(config.instanceUrl, "LEADSQUARED");
      // For LeadSquared, apiKey = accessKey, and we store secretKey in accessToken field
      const secretKey = config.accessToken || "";
      return createLeadSquaredClient(config.instanceUrl, config.apiKey, secretKey);
    }

    default:
      throw new Error(`Unsupported CRM provider: ${config.provider}`);
  }
}
