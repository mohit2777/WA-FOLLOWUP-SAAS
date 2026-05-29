const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

test("WhatsApp runtime records latency spans around the critical reply path", () => {
  const source = read("src/lib/services/whatsapp-agent.ts");
  const postReplySource = read("src/lib/services/whatsapp-post-reply-maintenance.ts");

  assert.match(source, /createLatencyTrace\(\)/);
  assert.match(source, /"build_context\.initial"/);
  assert.match(source, /"agent_execution\.direct_priya_live_tools"/);
  assert.doesNotMatch(source, /"agent_execution\.tool_agent"/);
  assert.doesNotMatch(source, /"agent_execution\.direct_fallback"/);
  assert.match(source, /"whatsapp_reply_send"/);
  assert.match(postReplySource, /"deterministic_routing"/);
  assert.match(source, /handleIncomingMessage\.latencyTrace/);
  assert.match(source, /latency: latencyTrace\.snapshot\(\)/);
});

test("WhatsApp runtime writes durable trace progress breadcrumbs", () => {
  const whatsappSource = read("src/lib/services/whatsapp-agent.ts");
  const processSource = read("src/lib/automation/process.ts");
  const traceSource = read("src/lib/ai/turn-trace.ts");
  const traceDetail = read("src/components/ai-traces/trace-detail-client.tsx");

  assert.match(traceSource, /export async function recordAgentTurnTraceProgress/);
  assert.match(traceSource, /TRACE_PROGRESS_LIMIT = 80/);
  assert.match(traceSource, /progress,\s*\n\s*lastProgress: entry/);
  assert.match(traceSource, /mergeTraceDiagnostics/);

  assert.match(processSource, /worker_received/);
  assert.match(processSource, /worker_invoking_whatsapp_agent/);
  assert.match(processSource, /worker_completed_whatsapp_agent/);
  assert.match(processSource, /worker_failed_whatsapp_agent/);

  assert.match(whatsappSource, /whatsapp_agent_received/);
  assert.match(whatsappSource, /workspace_config_loaded/);
  assert.match(whatsappSource, /context_built/);
  assert.match(whatsappSource, /runtime_prepared/);
  assert.match(whatsappSource, /priya_live_tools_model_call/);
  assert.match(whatsappSource, /priya_tool_executed/);
  assert.match(whatsappSource, /whatsapp_reply_send/);
  assert.match(whatsappSource, /post_reply_maintenance/);
  assert.match(whatsappSource, /enqueueWhatsAppPostReplyMaintenanceJob/);
  assert.match(whatsappSource, /post_reply_maintenance_enqueue/);

  assert.match(traceDetail, /Execution Progress/);
  assert.match(traceDetail, /readTraceProgress/);
  assert.match(traceDetail, /progressStatusClass/);
});

test("normal WhatsApp runtime does not keep the old tool-agent fallback branch", () => {
  const source = read("src/lib/services/whatsapp-agent.ts");

  assert.match(source, /directPriyaLiveToolPathUsed/);
  assert.match(source, /directPriyaLiveToolPathFailed/);
  assert.match(source, /throw error;/);
  assert.doesNotMatch(source, /usedProviderRecoveryReply/);
  assert.doesNotMatch(source, /buildProviderRecoveryQualificationResult/);
  assert.doesNotMatch(source, /createWhatsAppChatAgentTools/);
  assert.doesNotMatch(source, /buildWhatsAppChatAgentToolGuidance/);
  assert.doesNotMatch(source, /replyToLead/);
  assert.doesNotMatch(source, /finalizeConversationTurn/);
  assert.doesNotMatch(source, /lookupInteractionMemory/);
  assert.doesNotMatch(source, /lookupKnowledgeBase/);
  assert.doesNotMatch(source, /agentFallbackReplyPrepared/);
  assert.doesNotMatch(source, /directAdvisorTransientFallbackUsed/);
  assert.doesNotMatch(source, /buildFailureFallbackQualificationResult/);
});

test("WhatsApp decision diagnostics use active Priya tool names", () => {
  const decision = read("src/lib/ai/agent-decision.ts");
  const attribution = read("src/lib/ai/trace-attribution.ts");

  assert.match(decision, /requestHumanHandoff/);
  assert.match(decision, /lookupKnowledge/);
  assert.match(decision, /lookupLeadContext/);
  assert.doesNotMatch(decision, /enrollDefaultFollowUpSequence/);
  assert.doesNotMatch(decision, /lookupKnowledgeBase/);

  assert.match(attribution, /finalizepriyawhatsappturn/);
  assert.match(attribution, /lookupknowledgebase/);
  assert.doesNotMatch(attribution, /bookCustomerAppointment/);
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
  const assetSource = read("src/lib/business-assets.ts");
  const postReplySource = read("src/lib/services/whatsapp-post-reply-maintenance.ts");
  const processSource = read("src/lib/automation/process.ts");
  const schemaSource = read("prisma/schema.prisma");

  assert.match(source, /textReplyPersistenceFailedAfterSend/);
  assert.match(source, /assetConfirmationPersistenceFailedAfterSend/);
  assert.match(
    source,
    /Durable lead maintenance was queued after the WhatsApp reply/
  );
  assert.match(source, /PROCESS_WHATSAPP_POST_REPLY|enqueueWhatsAppPostReplyMaintenanceJob/);
  assert.match(source, /refreshMemory: false/);
  assert.match(assetSource, /refreshMemory\?: boolean/);
  assert.match(assetSource, /input\.refreshMemory !== false/);
  assert.doesNotMatch(source, /postReplyFailedAfterWhatsAppSend/);
  assert.doesNotMatch(source, /applyWhatsAppPostReplyAutomationDecision/);
  assert.doesNotMatch(source, /applyWhatsAppPostTurnLeadDecision/);
  assert.match(postReplySource, /applyWhatsAppPostReplyAutomationDecision/);
  assert.match(postReplySource, /applyWhatsAppPostTurnLeadDecision/);
  assert.match(processSource, /case "PROCESS_WHATSAPP_POST_REPLY"/);
  assert.match(schemaSource, /PROCESS_WHATSAPP_POST_REPLY/);
});

test("WhatsApp chatbot replies are idempotent per inbound Meta message", () => {
  const whatsappSource = read("src/lib/services/whatsapp-agent.ts");
  const outboundSource = read("src/lib/automation/outbound.ts");
  const schemaSource = read("prisma/schema.prisma");

  assert.match(schemaSource, /dedupeKey\s+String\?\s+@unique/);
  assert.match(outboundSource, /buildOutboundDedupeKey/);
  assert.match(outboundSource, /claimOutboundMessageDispatch/);
  assert.match(outboundSource, /completeOutboundMessageDispatch/);
  assert.match(whatsappSource, /purpose: "whatsapp_chatbot_reply"/);
  assert.match(whatsappSource, /replyToInboundExternalMessageId/);
  assert.match(whatsappSource, /already_answered_inbound_message/);
  assert.match(whatsappSource, /replyDispatchSkippedByDedupe/);
});

test("post-Priya workflow decisions are app-owned without synthetic WhatsApp booking repair", () => {
  const whatsappSource = read("src/lib/services/whatsapp-agent.ts");
  const decisionSource = read("src/lib/services/whatsapp-post-turn-decision.ts");
  const postReplySource = read("src/lib/services/whatsapp-post-reply-maintenance.ts");

  assert.match(whatsappSource, /enqueueWhatsAppPostReplyMaintenanceJob/);
  assert.doesNotMatch(whatsappSource, /applyWhatsAppPostTurnLeadDecision/);
  assert.doesNotMatch(whatsappSource, /applyWhatsAppPostReplyAutomationDecision/);
  assert.match(postReplySource, /"app_post_turn_decision"/);
  assert.match(postReplySource, /appPostTurnDecision: input\.postTurnDecision/);
  assert.match(postReplySource, /reason: postTurnDecision\.routing\.reason/);

  assert.match(decisionSource, /whatsapp_app_post_turn_decision/);
  assert.match(decisionSource, /buildRealEstateLeadUpdate/);
  assert.match(decisionSource, /activeFutureBooking/);
  assert.match(decisionSource, /BOOKING_POLICY_PENDING/);
  assert.match(decisionSource, /recordWhatsAppPostTurnDecisionTimeline/);
  assert.match(decisionSource, /lastAiDecision: input\.decision/);

  assert.doesNotMatch(whatsappSource, /booking_auto_repair/);
  assert.doesNotMatch(whatsappSource, /repairMissingWhatsAppBookingToolResult/);
  assert.doesNotMatch(whatsappSource, /createAutomaticBookingToolRecord/);
  assert.doesNotMatch(whatsappSource, /shouldAutoBookFromQualification/);
  assert.doesNotMatch(whatsappSource, /bookCustomerAppointment/);
  assert.doesNotMatch(whatsappSource, /enrollDefaultFollowUpSequence/);
  assert.doesNotMatch(whatsappSource, /bookLeadUsingCalendar/);
  assert.doesNotMatch(whatsappSource, /formatBookingReply/);
  assert.doesNotMatch(whatsappSource, /mapQualificationToAutomationStatus/);
});

test("plural previous-conversation questions route to interaction memory", () => {
  const source = read("src/lib/services/whatsapp-agent.ts");

  assert.match(source, /previous conversations\?/);
  assert.match(source, /past conversations\?/);
  assert.match(source, /older conversations\?/);
});

test("simple temporal questions use a deterministic fast path", () => {
  const source = read("src/lib/services/whatsapp-agent.ts");

  assert.match(source, /buildTemporalQuestionQualificationResult/);
  assert.match(source, /classifySimpleTemporalQuestion/);
  assert.match(source, /Fast path used for a simple calendar day\/date question/);
  assert.match(source, /isSimpleTemporalQuestion\(message\)/);
});

test("WhatsApp runtime does not hardcode broad identity or property replies", () => {
  const source = read("src/lib/services/whatsapp-agent.ts");

  assert.doesNotMatch(source, /buildShortContinuityQualificationResult/);
  assert.doesNotMatch(source, /isSimpleIdentityQuestion/);
  assert.doesNotMatch(source, /isSimpleAvailabilityQuestion/);
  assert.doesNotMatch(source, /Fast path used for a repeated greeting/);
  assert.doesNotMatch(source, /Fast path used for a short property-intent message/);
  assert.doesNotMatch(source, /buildProviderRecoveryQualificationResult/);
});

test("WhatsApp webhook marks accepted messages read without showing typing", () => {
  const source = read("src/app/api/webhooks/whatsapp/route.ts");

  assert.match(source, /inboundReceiptDeferred/);
  assert.match(source, /inboundAcceptedMarkedRead/);
  assert.match(source, /aiJobsDispatchDeferred/);
  assert.match(source, /dispatchAutomationJobsAfterResponse/);
  assert.match(source, /after\(callback\)/);
  assert.match(source, /kickAutomationQueueProcessing/);
  assert.match(source, /deferProcessing:\s*true/);
  assert.doesNotMatch(source, /typing_indicator/);
  assert.doesNotMatch(source, /markInboundMessageAsReadSafely/);
  assert.doesNotMatch(source, /markAsReadSucceeded/);
  assert.doesNotMatch(source, /return NextResponse\.json\(\{ status: "error" \}, \{ status: 503 \}\)/);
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
  const postReplySource = read("src/lib/services/whatsapp-post-reply-maintenance.ts");
  const processSource = read("src/lib/automation/process.ts");
  const schemaSource = read("prisma/schema.prisma");

  assert.match(whatsappSource, /enqueueWhatsAppPostReplyMaintenanceJob/);
  assert.match(postReplySource, /enqueueRoutingRecoveryIfDeferred/);
  assert.match(postReplySource, /routingRecoveryQueued/);
  assert.match(processSource, /case "PROCESS_WHATSAPP_POST_REPLY"/);
  assert.match(processSource, /case "APPLY_LEAD_ROUTING"/);
  assert.match(processSource, /processLeadRoutingEvaluationJob\(payload\)/);
  assert.match(schemaSource, /APPLY_LEAD_ROUTING/);
  assert.match(schemaSource, /PROCESS_WHATSAPP_POST_REPLY/);
});

test("direct Priya executes bounded live tools instead of post-output tool requests", () => {
  const whatsappSource = read("src/lib/services/whatsapp-agent.ts");
  const executorSource = read("src/lib/services/priya-whatsapp-tools.ts");
  const contractSource = read("src/lib/ai/priya-contract.ts");

  assert.match(whatsappSource, /createPriyaWhatsAppLiveTools/);
  assert.match(whatsappSource, /runToolAgent<PriyaWhatsAppAgentOutput>/);
  assert.match(whatsappSource, /chatCompletion/);
  assert.match(whatsappSource, /buildDirectPriyaJsonOnlySystemPrompt/);
  assert.match(whatsappSource, /parsePriyaJsonOnlyCompletion/);
  assert.match(whatsappSource, /priyaOutputToQualificationResult/);
  assert.match(whatsappSource, /needsLiveTools/);
  assert.match(whatsappSource, /toolChoice: "auto"/);
  assert.match(whatsappSource, /parallelToolCalls: false/);
  assert.match(whatsappSource, /finalizePriyaWhatsAppTurn/);
  assert.match(whatsappSource, /assertPriyaLiveTurnFinalized/);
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

test("short WhatsApp turns do not rebuild rich interaction context before Priya", () => {
  const whatsappSource = read("src/lib/services/whatsapp-agent.ts");

  assert.match(whatsappSource, /shouldUseLightContextForFastPath/);
  assert.match(whatsappSource, /enableKnowledgeSearch: false/);
  assert.match(whatsappSource, /includeInteractionMemory: false/);
  assert.match(whatsappSource, /recentMessageLimit:/);
  assert.doesNotMatch(whatsappSource, /build_context\.rich_rebuild/);
  assert.doesNotMatch(whatsappSource, /richContextRebuilt/);
});

test("WhatsApp Priya tool catalog is selected per turn", () => {
  const whatsappSource = read("src/lib/services/whatsapp-agent.ts");
  const toolsSource = read("src/lib/services/priya-whatsapp-tools.ts");
  const promptSource = read("src/lib/ai/priya-live-tool-prompt.ts");

  assert.match(whatsappSource, /selectPriyaLiveToolNamesForTurn/);
  assert.match(whatsappSource, /shouldExposeKnowledgeToolForTurn/);
  assert.match(whatsappSource, /detectHumanHandoffIntent/);
  assert.match(whatsappSource, /images\?/);
  assert.match(whatsappSource, /normalizeVisualAssetTerm/);
  assert.match(whatsappSource, /enabledToolNames: liveToolNames/);
  assert.match(toolsSource, /enabledToolNames/);
  assert.match(toolsSource, /finalizePriyaWhatsAppTurn/);
  assert.match(promptSource, /Available app-owned tools for this turn/);
  assert.match(promptSource, /No lookup, image, or handoff tool is available/);
});

test("WhatsApp lead-facing replies cannot leak internal Priya tool syntax", () => {
  const whatsappSource = read("src/lib/services/whatsapp-agent.ts");

  assert.match(whatsappSource, /containsLeakedToolCallText/);
  assert.match(whatsappSource, /stripLeakedToolCallText/);
  assert.match(whatsappSource, /buildToolLeakFallbackReply/);
  assert.match(whatsappSource, /Never write app tool syntax in the reply/);
  assert.match(whatsappSource, /requestImageSend\(\.\.\.\)/);
});

test("app guards unsupported booking-confirmation wording before WhatsApp send", () => {
  const whatsappSource = read("src/lib/services/whatsapp-agent.ts");

  assert.match(whatsappSource, /guardUnsupportedBookingConfirmationReply/);
  assert.match(whatsappSource, /claimsConfirmedBooking/);
  assert.match(whatsappSource, /hasFutureConfirmedBookingForLead/);
  assert.match(whatsappSource, /no future confirmed booking exists/);
  assert.match(whatsappSource, /unsupportedBookingClaimGuarded/);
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

test("Priya live mode makes the finalizer a hard completion requirement", () => {
  const whatsappSource = read("src/lib/services/whatsapp-agent.ts");
  const agentRuntimeSource = read("src/lib/ai/chat-agent.ts");

  assert.match(
    whatsappSource,
    /tool\.name === "finalizePriyaWhatsAppTurn"/
  );
  assert.match(
    whatsappSource,
    /model did not call finalizePriyaWhatsAppTurn/
  );
  assert.doesNotMatch(agentRuntimeSource, /tryBuildToolBackedFallbackResult/);
  assert.match(agentRuntimeSource, /finish by calling \$\{terminalTool\}/);
});

test("production WhatsApp traces use target Priya tool names only", () => {
  const source = read("src/lib/services/whatsapp-agent.ts");

  assert.match(source, /name: "lookupLeadContext"/);
  assert.match(source, /buildSyntheticToolRecord\(\s*"requestImageSend"/);
  assert.match(source, /createPriyaWhatsAppLiveTools/);
  assert.doesNotMatch(source, /name: "lookupInteractionMemory"/);
  assert.doesNotMatch(source, /buildSyntheticToolRecord\("replyToLead"/);
  assert.doesNotMatch(source, /buildSyntheticToolRecord\("finalizeConversationTurn"/);
});
