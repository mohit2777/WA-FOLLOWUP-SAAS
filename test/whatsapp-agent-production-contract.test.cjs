const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

function loadWhatsAppToolModule() {
  const sourcePath = path.join(
    __dirname,
    "..",
    "src",
    "lib",
    "ai",
    "chat-agent-tools.ts"
  );
  const source = fs.readFileSync(sourcePath, "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const module = { exports: {} };
  const dataPointKeys = [
    "budget",
    "timeline",
    "location",
    "propertyType",
    "purpose",
    "loanApproval",
  ];
  const mocks = {
    "@/lib/db": { prisma: {} },
    "@/lib/ai/rag": {
      formatKnowledgeMatches: () => "",
      searchKnowledgeBaseDetailed: async () => [],
    },
    "@/lib/business-assets": {
      listWorkspaceAssetCatalog: async () => [],
    },
    "@/lib/lead-interaction-memory": {
      formatLeadInteractionMemoryForPrompt: () => "",
      getLeadInteractionMemory: async () => ({
        totals: {},
        lastAssistantAction: null,
        durableMemory: null,
      }),
    },
    "@/lib/automation/jobs": {
      touchLeadAutomationState: async () => null,
    },
    "@/lib/automation/memory": {
      recordLeadTimelineEvent: async () => null,
      refreshLeadMemory: async () => null,
    },
    "@/lib/services/lead-routing": {
      cancelDeterministicRoutingJobsForLead: async () => null,
    },
    "@/lib/logging": {
      createLogger: () => ({
        info: () => null,
        warn: () => null,
        error: () => null,
      }),
    },
    "@/lib/real-estate/profile": {
      normalizeRealEstateProfile: (value) =>
        value && typeof value === "object" && !Array.isArray(value) ? value : {},
    },
    "@/lib/real-estate/qualification-contract": {
      REAL_ESTATE_DATA_POINT_KEYS: dataPointKeys,
      REAL_ESTATE_INTENTS: [
        "BUY",
        "RENT",
        "INVEST",
        "SELL",
        "PROPERTY_MANAGEMENT",
        "BOOK_CALL",
        "SITE_VISIT",
        "ASK_PROJECT_DETAILS",
        "NOT_INTERESTED",
        "UNKNOWN",
      ],
      buildStructuredQualificationFields: ({ source, message }) => {
        const raw = source && typeof source === "object" ? source : {};
        const points = raw.dataPoints && typeof raw.dataPoints === "object"
          ? raw.dataPoints
          : {};
        return {
          message,
          intent: raw.intent || "UNKNOWN",
          summary: raw.summary || "summary",
          dataPoints: Object.fromEntries(
            dataPointKeys.map((key) => [key, points[key] || null])
          ),
          missingDataPoints: Array.isArray(raw.missingDataPoints)
            ? raw.missingDataPoints
            : [],
          askedFor: Array.isArray(raw.askedFor) ? raw.askedFor : [],
          consultantNextBestAction:
            raw.consultantNextBestAction || "Review lead.",
          shouldTriggerCall: Boolean(raw.shouldTriggerCall),
        };
      },
    },
  };

  vm.runInNewContext(
    output.outputText,
    {
      exports: module.exports,
      module,
      require: (id) => {
        if (mocks[id]) return mocks[id];
        throw new Error(`Unexpected require in test: ${id}`);
      },
      Array,
      Boolean,
      Math,
      Number,
      Object,
      Set,
      String,
    },
    { filename: sourcePath }
  );

  return module.exports;
}

test("WhatsApp runtime records latency spans around the critical reply path", () => {
  const source = read("src/lib/services/whatsapp-agent.ts");

  assert.match(source, /createLatencyTrace\(\)/);
  assert.match(source, /"build_context\.initial"/);
  assert.match(source, /"agent_execution\.direct_advisor"/);
  assert.match(source, /"agent_execution\.tool_agent"/);
  assert.match(source, /"whatsapp_reply_send"/);
  assert.match(source, /"deterministic_routing"/);
  assert.match(source, /handleIncomingMessage\.latencyTrace/);
  assert.match(source, /latency: latencyTrace\.snapshot\(\)/);
});

test("transient WhatsApp AI failures prepare a fallback reply instead of throwing before reply send", () => {
  const source = read("src/lib/services/whatsapp-agent.ts");

  assert.doesNotMatch(
    source,
    /Transient AI runtime failure while processing WhatsApp turn/
  );
  assert.match(
    source,
    /const transientAiFailure =\s*isTransientAiRuntimeFailure\(agentExecutionErrorMessage\)\s*\|\|/
  );
  assert.match(
    source,
    /usedTechnicalFallback = true;\s*qualification = buildFailureFallbackQualificationResult/s
  );
  assert.match(source, /handleIncomingMessage\.agentFallbackReplyPrepared/);
  assert.match(source, /transientAiFailure/);
  assert.match(source, /I have received it and will follow up with the right details shortly/);
});

test("transient direct advisor failures do not fall through to the slower tool agent", () => {
  const source = read("src/lib/services/whatsapp-agent.ts");

  assert.match(
    source,
    /directAdvisorPath\.useDirectAdvisor &&\s*isTransientAiRuntimeFailure\(directAdvisorErrorMessage\)/
  );
  assert.match(
    source,
    /handleIncomingMessage\.directAdvisorTransientFallbackUsed/
  );
  assert.match(
    source,
    /directAdvisorTransientFallbackUsed[\s\S]*if \(!agentRun\) \{[\s\S]*"agent_execution\.tool_agent"/
  );
});

test("qualification fallback never sends raw mixed JSON content to WhatsApp", () => {
  const source = read("src/lib/ai/qualify.ts");

  assert.match(source, /extractJsonObjectFromText\(response\.content\)/);
  assert.match(source, /findFirstBalancedJsonObject\(trimmed\)/);
  assert.match(source, /buildSafeUnparsedSuggestedResponse/);
  assert.match(source, /containsInternalQualificationFields/);
  assert.doesNotMatch(source, /suggestedResponse:\s*response\.content/);
  assert.doesNotMatch(source, /message:\s*response\.content/);
});

test("direct qualification appends the JSON contract outside the reusable base prompt", () => {
  const source = read("src/lib/ai/qualify.ts");
  const defaultPromptMatch = source.match(
    /export const DEFAULT_QUALIFICATION_SYSTEM_PROMPT = `([\s\S]*?)`;\s*\n\s*export const QUALIFICATION_JSON_RESPONSE_CONTRACT/
  );

  assert.ok(defaultPromptMatch);
  assert.match(source, /export const QUALIFICATION_JSON_RESPONSE_CONTRACT/);
  assert.match(source, /\$\{QUALIFICATION_JSON_RESPONSE_CONTRACT\}/);
  assert.doesNotMatch(defaultPromptMatch[1], /RESPONSE FORMAT/);
  assert.doesNotMatch(defaultPromptMatch[1], /"scoreSignal": <0-100>/);
  assert.match(source, /PRIYA_WHATSAPP_JSON_RESPONSE_CONTRACT/);
  assert.match(source, /looksLikePriyaWhatsAppAgentOutput/);
});

test("WhatsApp lead replies strip embedded qualification JSON before send", () => {
  const source = read("src/lib/services/whatsapp-agent.ts");

  assert.match(source, /findFirstBalancedJsonObject\(trimmed\)/);
  assert.match(source, /safeParseQualificationCandidate\(candidate\)/);
  assert.match(source, /stripInternalJsonFromLeadReply/);
  assert.match(
    source,
    /const parsedFromRawReply = parseQualificationJsonFromText\(rawReply\)/
  );
  assert.match(source, /dataPoints\|missingDataPoints\|consultantNextBestAction/);
});

test("post-send persistence and routing failures do not retry a delivered WhatsApp reply", () => {
  const source = read("src/lib/services/whatsapp-agent.ts");

  assert.match(source, /postReplyFailedAfterWhatsAppSend/);
  assert.match(source, /textReplyPersistenceFailedAfterSend/);
  assert.match(source, /assetConfirmationPersistenceFailedAfterSend/);
  assert.match(
    source,
    /let finalAutomationStatus = mapQualificationToAutomationStatus\(qualification\)/
  );
});

test("plural previous-conversation questions route to interaction memory", () => {
  const source = read("src/lib/services/whatsapp-agent.ts");

  assert.match(source, /previous conversations\?/);
  assert.match(source, /past conversations\?/);
  assert.match(source, /older conversations\?/);
});

test("inbound automation marks provider events failed before retrying unrecovered WhatsApp jobs", () => {
  const source = read("src/lib/automation/process.ts");

  assert.match(
    source,
    /case "PROCESS_INBOUND_MESSAGE"[\s\S]*try \{[\s\S]*handleIncomingMessage/
  );
  assert.match(
    source,
    /catch \(error\) \{[\s\S]*markProviderEventFailed\(providerEventId, error\);[\s\S]*throw error;/
  );
});

test("post-reply routing timeout recovery is durable through automation jobs", () => {
  const whatsappSource = read("src/lib/services/whatsapp-agent.ts");
  const processSource = read("src/lib/automation/process.ts");
  const schemaSource = read("prisma/schema.prisma");

  assert.match(whatsappSource, /enqueueRoutingRecoveryIfDeferred/);
  assert.match(whatsappSource, /routingRecoveryQueued/);
  assert.match(processSource, /case "APPLY_LEAD_ROUTING"/);
  assert.match(processSource, /processLeadRoutingEvaluationJob\(payload\)/);
  assert.match(schemaSource, /APPLY_LEAD_ROUTING/);
});

test("direct Priya executes bounded live tools instead of post-output tool requests", () => {
  const whatsappSource = read("src/lib/services/whatsapp-agent.ts");
  const executorSource = read("src/lib/services/priya-whatsapp-tools.ts");
  const contractSource = read("src/lib/ai/priya-contract.ts");

  assert.match(whatsappSource, /createPriyaWhatsAppLiveTools/);
  assert.match(whatsappSource, /runToolAgent<QualificationResult>/);
  assert.match(whatsappSource, /toolChoice: "auto"/);
  assert.match(whatsappSource, /parallelToolCalls: false/);
  assert.match(whatsappSource, /finalizePriyaWhatsAppTurn/);
  assert.doesNotMatch(whatsappSource, /executePriyaWhatsAppToolRequests/);
  assert.doesNotMatch(whatsappSource, /"agent_execution\.priya_tool_requests"/);
  assert.doesNotMatch(whatsappSource, /handleIncomingMessage\.priyaToolRequestsExecuted/);
  assert.match(contractSource, /priyaToolRequests: priyaOutput\.toolRequests/);
  assert.match(executorSource, /name: "lookupLeadContext"/);
  assert.match(executorSource, /name: "lookupKnowledge"/);
  assert.match(executorSource, /name: "requestImageSend"/);
  assert.match(executorSource, /name: "requestHumanHandoff"/);
  assert.match(executorSource, /name: "finalizePriyaWhatsAppTurn"/);
  assert.match(executorSource, /image_url_not_allowed_without_workspace_asset/);
  assert.match(executorSource, /cancelDeterministicRoutingJobsForLead/);
});

test("direct Priya receives n8n-style session memory before replying", () => {
  const whatsappSource = read("src/lib/services/whatsapp-agent.ts");
  const memorySource = read("src/lib/ai/priya-memory.ts");
  const qualifySource = read("src/lib/ai/qualify.ts");

  assert.match(memorySource, /export function formatPriyaMemoryForPrompt/);
  assert.match(memorySource, /PRIYA SESSION MEMORY/);
  assert.match(memorySource, /The session key is internal/);
  assert.match(whatsappSource, /formatPriyaMemoryForPrompt/);
  assert.match(whatsappSource, /APP DATABASE CONTEXT/);
  assert.match(whatsappSource, /priyaMemorySessionKey/);
  assert.match(qualifySource, /APP-PRELOADED CONTEXT/);
  assert.doesNotMatch(qualifySource, /KNOWLEDGE BASE CONTEXT:/);
});

test("direct Priya prompt carries the structured qualification contract", () => {
  const source = read("src/lib/ai/whatsapp-direct-advisor.ts");

  assert.match(source, /You are Priya, the WhatsApp real-estate advisor/);
  assert.match(source, /reply, collectedData, leadSummary, scoreSignal/);
  assert.match(
    source,
    /budget, timeline, location, propertyType, purpose, loanApproval/
  );
  assert.match(source, /The app computes durable score and durable lead status/);
  assert.match(source, /Do not output shouldTriggerCall/);
});

test("WhatsApp tool prompt keeps reply text and structured finalization separate", () => {
  const source = read("src/lib/ai/chat-agent-tools.ts");

  assert.match(source, /TOOL: replyToLead \(REQUIRED\)/);
  assert.match(source, /TOOL: finalizeConversationTurn \(REQUIRED\)/);
  assert.match(source, /Call replyToLead before finalizeConversationTurn/);
  assert.match(source, /DATA POINTS: budget, timeline, location, propertyType, purpose, loanApproval/);
  assert.match(source, /shouldTriggerCall means the app should call this lead only if WhatsApp follow-up gets no reply/);
});

test("WhatsApp tools require reply before structured finalization", async () => {
  const { createWhatsAppChatAgentTools } = loadWhatsAppToolModule();
  const tools = createWhatsAppChatAgentTools({
    workspaceId: "workspace_1",
    leadId: "lead_1",
    conversationId: "conversation_1",
    architecture: {
      orchestration: {
        useLeadMemory: false,
        useKnowledgeBase: false,
        useBusinessAssets: false,
      },
      whatsappQualification: {
        allowKnowledgeBaseLookup: false,
        allowAssetSelection: false,
        allowHumanHandoff: false,
      },
    },
    availableBusinessAssets: [],
  });
  const replyTool = tools.find((tool) => tool.name === "replyToLead");
  const finalizeTool = tools.find(
    (tool) => tool.name === "finalizeConversationTurn"
  );

  assert.ok(replyTool);
  assert.ok(finalizeTool);

  const rejected = await finalizeTool.execute({
    score: 35,
    status: "NEEDS_MORE_INFO",
    reasoning: "Need budget.",
    extractedInfo: {},
    intent: "BUY",
    summary: "Lead is exploring.",
    dataPoints: {
      budget: "",
      timeline: "",
      location: "Hyderabad",
      propertyType: "",
      purpose: "Buy",
      loanApproval: "",
    },
    missingDataPoints: ["budget", "timeline", "propertyType", "loanApproval"],
    askedFor: ["budget"],
    consultantNextBestAction: "Ask for budget.",
    shouldTriggerCall: true,
    nextAction: "ASK_MORE",
  });

  assert.equal(rejected.result.accepted, false);
  assert.equal(rejected.stop, undefined);

  const reply = await replyTool.execute({
    message: "What budget range should I keep in mind?",
  });
  const accepted = await finalizeTool.execute({
    score: 45,
    status: "NEEDS_MORE_INFO",
    reasoning: "Lead needs budget qualification.",
    extractedInfo: {},
    intent: "BUY",
    summary: "Lead wants to buy in Hyderabad but budget is missing.",
    dataPoints: {
      budget: "",
      timeline: "",
      location: "Hyderabad",
      propertyType: "",
      purpose: "Buy",
      loanApproval: "",
    },
    missingDataPoints: ["budget", "timeline", "propertyType", "loanApproval"],
    askedFor: ["budget"],
    consultantNextBestAction: "Collect budget before calling.",
    shouldTriggerCall: true,
    nextAction: "ASK_MORE",
  });

  assert.equal(reply.result.accepted, true);
  assert.equal(accepted.stop, true);
  assert.equal(
    accepted.finalPayload.message,
    "What budget range should I keep in mind?"
  );
  assert.equal(accepted.finalPayload.suggestedResponse, accepted.finalPayload.message);
  assert.equal(accepted.finalPayload.dataPoints.location, "Hyderabad");
  assert.deepEqual(accepted.finalPayload.askedFor, ["budget"]);
  assert.equal(accepted.finalPayload.shouldTriggerCall, true);
});
