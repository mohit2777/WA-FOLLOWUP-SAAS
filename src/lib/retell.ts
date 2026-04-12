import Retell from "retell-sdk";

export interface RetellCallConfig {
  agentId: string;
  fromNumber: string;
  customerNumber: string;
  metadata?: Record<string, string>;
  retellLlmDynamicVariables?: Record<string, string>;
}

export class RetellClient {
  private client: Retell;

  constructor(apiKey: string) {
    this.client = new Retell({ apiKey });
  }

  async createPhoneCall(config: RetellCallConfig) {
    const call = await this.client.call.createPhoneCall({
      from_number: config.fromNumber,
      to_number: config.customerNumber,
      override_agent_id: config.agentId,
      metadata: config.metadata,
      retell_llm_dynamic_variables: config.retellLlmDynamicVariables,
    });
    return call;
  }

  async getCall(callId: string) {
    return this.client.call.retrieve(callId);
  }

  async listCalls(filters?: { agent_id?: string; limit?: number }) {
    return this.client.call.list({
      filter_criteria: filters?.agent_id
        ? { agent_id: [filters.agent_id] }
        : undefined,
      limit: filters?.limit || 50,
    });
  }

  async createAgent(config: {
    agentName: string;
    voiceId?: string;
    prompt?: string;
  }) {
    return this.client.agent.create({
      agent_name: config.agentName,
      voice_id: config.voiceId || "11labs-Adrian",
      response_engine: {
        type: "retell-llm",
        llm_id: "",
      },
    });
  }

  /**
   * List phone numbers available in the Retell account.
   */
  async listPhoneNumbers() {
    return this.client.phoneNumber.list();
  }

  /**
   * Purchase a new phone number from Retell.
   * Area code helps provision a local number for the user's region.
   */
  async purchasePhoneNumber(params: {
    areaCode?: number;
    nickname?: string;
  }) {
    return this.client.phoneNumber.create({
      area_code: params.areaCode,
      nickname: params.nickname,
    });
  }

  /**
   * Update a phone number to assign it to an agent.
   */
  async assignAgentToNumber(phoneNumberId: string, agentId: string) {
    return this.client.phoneNumber.update(phoneNumberId, {
      inbound_agent_id: agentId,
    });
  }

  /**
   * Import a Twilio phone number into Retell.
   * Uses Retell's BYOC (Bring Your Own Carrier) via Twilio credentials.
   */
  async importTwilioNumber(params: {
    phoneNumber: string;
    twilioAccountSid: string;
    twilioAuthToken: string;
    nickname?: string;
  }) {
    return this.client.phoneNumber.import({
      phone_number: params.phoneNumber,
      telephony_provider: "twilio",
      telephony_credentials: {
        twilio_account_sid: params.twilioAccountSid,
        twilio_auth_token: params.twilioAuthToken,
      },
      nickname: params.nickname,
    } as any);
  }

  static verifyWebhook(payload: string, apiKey: string, signature: string): boolean {
    try {
      Retell.verify(payload, apiKey, signature);
      return true;
    } catch {
      return false;
    }
  }
}

export function createRetellClient(apiKey: string) {
  return new RetellClient(apiKey);
}

export interface RetellWebhookEvent {
  event: "call_started" | "call_ended" | "call_analyzed";
  call: {
    call_id: string;
    agent_id: string;
    call_status: string;
    start_timestamp?: number;
    end_timestamp?: number;
    transcript?: string;
    call_analysis?: {
      call_summary?: string;
      user_sentiment?: string;
      custom_analysis_data?: Record<string, any>;
    };
    recording_url?: string;
    metadata?: Record<string, string>;
  };
}

export function buildCallContext(leadInfo: {
  name?: string;
  company?: string;
  previousMessages: string[];
  qualificationScore: number;
  interests?: string[];
}) {
  return {
    lead_name: leadInfo.name || "there",
    lead_company: leadInfo.company || "their company",
    qualification_score: String(leadInfo.qualificationScore),
    conversation_summary: leadInfo.previousMessages.slice(-5).join("\n"),
    interests: (leadInfo.interests || []).join(", "),
  };
}

/**
 * Builds an enriched context for Retell AI calls using the unified
 * context — includes KB, full chat history summary, and call outcomes.
 */
export function buildEnrichedCallContext(unified: {
  leadProfile: { name: string; company: string; score: number; tags: string[] };
  chatHistory: Array<{ role: string; content: string }>;
  callContext: string;
  knowledgeContext: string;
  conversationSummary?: string;
}) {
  const vars: Record<string, string> = {
    lead_name: unified.leadProfile.name,
    lead_company: unified.leadProfile.company,
    qualification_score: String(unified.leadProfile.score),
    lead_tags: unified.leadProfile.tags.join(", "),
  };

  // Use summary if available, otherwise last 10 messages
  if (unified.conversationSummary) {
    vars.conversation_summary = unified.conversationSummary;
  } else {
    vars.conversation_summary = unified.chatHistory
      .slice(-10)
      .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
      .join("\n");
  }

  if (unified.callContext) {
    vars.previous_call_outcomes = unified.callContext;
  }

  if (unified.knowledgeContext) {
    // Trim KB to fit Retell's variable limits (~4000 chars)
    vars.knowledge_base = unified.knowledgeContext.slice(0, 4000);
  }

  return vars;
}
