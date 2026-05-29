const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

function loadTsModule(relativePath) {
  const sourcePath = path.join(__dirname, "..", "src", "lib", relativePath);
  const source = fs.readFileSync(sourcePath, "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const module = { exports: {} };

  vm.runInNewContext(
    output.outputText,
    {
      exports: module.exports,
      module,
      require,
      Buffer,
      Object,
      String,
      process,
    },
    { filename: sourcePath }
  );

  return module.exports;
}

const aiCalling = loadTsModule("ai-calling.ts");

function readSrc(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", "src", relativePath), "utf8");
}

function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

test("AI calling route builder exposes all required tool URLs", () => {
  const routes = aiCalling.getAICallingToolRoutes("https://app.example.com/");
  assert.deepEqual(
    plain(routes.map((route) => route.name)),
    [
      "lookupInteractionMemory",
      "lookupKnowledgeBase",
      "bookCustomerAppointment",
      "requestHumanHandoff",
      "updateLeadStatus",
      "finalizeAiCallOutcome",
    ]
  );
  assert.equal(
    routes.at(-1).url,
    "https://app.example.com/api/ai-calling/tools/finalize-call"
  );
});

test("AI calling prompt contract requires the final outcome tool", () => {
  const prompt = aiCalling.buildAICallingPromptToolContract("https://app.example.com");
  assert.match(prompt, /Before ending the call, always call finalizeAiCallOutcome/);
  assert.match(prompt, /lookupInteractionMemory/);
  assert.match(prompt, /lookupKnowledgeBase/);
});

test("Bolna prompt contract uses Bolna-safe snake_case tool names", () => {
  const prompt = aiCalling.buildAICallingPromptToolContract(
    "https://app.example.com",
    { toolNameFormat: "snake" }
  );

  assert.match(prompt, /finalize_ai_call_outcome/);
  assert.match(prompt, /lookup_interaction_memory/);
  assert.doesNotMatch(prompt, /finalizeAiCallOutcome/);
});

test("Bolna custom function templates match Bolna custom-task schema", () => {
  const tools = aiCalling.buildBolnaCustomFunctionTemplates({
    appBaseUrl: "https://app.example.com",
  });
  const finalizeTool = tools.find(
    (tool) => tool.name === "finalize_ai_call_outcome"
  );
  assert.ok(finalizeTool);
  assert.equal(finalizeTool.key, "custom_task");
  assert.equal(finalizeTool.value.method, "POST");
  assert.equal(
    finalizeTool.value.url,
    "https://app.example.com/api/ai-calling/tools/finalize-call"
  );
  assert.equal(finalizeTool.value.api_token, "Bearer <AI_CALLING_TOOL_SECRET>");
  assert.equal(finalizeTool.value.headers["Content-Type"], "application/json");
  assert.equal(finalizeTool.value.param.provider, "BOLNA");

  const bookingTool = tools.find(
    (tool) => tool.name === "book_customer_appointment"
  );
  assert.ok(bookingTool);
  assert.ok(bookingTool.parameters.required.includes("preferredDate"));
  assert.equal(bookingTool.value.param.preferredTime, "%(preferredTime)s");

  const knowledgeTool = tools.find(
    (tool) => tool.name === "lookup_knowledge_base"
  );
  assert.ok(knowledgeTool);
  assert.equal(knowledgeTool.value.param.maxResults, "%(maxResults)i");
});

test("voice status tools do not expose direct booked finality", () => {
  const tools = aiCalling.buildBolnaCustomFunctionTemplates({
    appBaseUrl: "https://app.example.com",
  });
  const statusTool = tools.find((tool) => tool.name === "update_lead_status");
  assert.ok(statusTool);
  assert.ok(
    !statusTool.parameters.properties.status.enum.includes("BOOKED"),
    "Bolna status tool must not let the model mark booked without the booking tool"
  );

  const vapiSource = readSrc("lib/vapi.ts");
  const statusToolBlock = vapiSource.slice(
    vapiSource.indexOf("function buildLeadStatusTool"),
    vapiSource.indexOf("function buildFinalizeCallTool")
  );
  assert.doesNotMatch(statusToolBlock, /"BOOKED"/);
});

test("voice booking tools require a concrete preferred date", () => {
  const operations = readSrc("lib/services/ai-calling-tool-operations.ts");
  const vapiSource = readSrc("lib/vapi.ts");
  const bookingToolBlock = vapiSource.slice(
    vapiSource.indexOf("function buildBookingTool"),
    vapiSource.indexOf("function buildHumanHandoffTool")
  );

  assert.match(operations, /normalizeVoiceBookingRequest/);
  assert.match(
    operations,
    /Booking requires an explicit preferredDate before the app can create a booking/
  );
  assert.match(bookingToolBlock, /required: \["preferredDate"\]/);
  assert.match(bookingToolBlock, /Do not call this tool if the caller has not given a date/);
});

test("Vapi lead-status route delegates to the shared AI-calling operation", () => {
  const route = readSrc("app/api/vapi/tools/lead-status/route.ts");
  assert.match(route, /executeAICallingToolRequestBody\("lead-status"/);
  assert.doesNotMatch(route, /prisma\.lead\.update/);
  assert.doesNotMatch(route, /touchLeadAutomationState/);
});

test("voice outcomes use one provider-neutral app-owned state machine", () => {
  const operations = readSrc("lib/services/ai-calling-tool-operations.ts");
  const policy = readSrc("lib/services/ai-call-outcome-policy.ts");
  const vapiEvents = readSrc("lib/vapi-events.ts");
  const bolnaEvents = readSrc("lib/bolna-events.ts");

  assert.match(operations, /applyVoiceCallOutcome/);
  assert.match(operations, /recordVoiceLeadStatusObservation/);
  assert.doesNotMatch(operations, /requireConfirmedBookingForBookedStatus/);
  assert.doesNotMatch(operations, /prisma\.lead\.update/);
  assert.doesNotMatch(operations, /bookingScheduled \|\| outcome === "BOOKED"\) return "BOOKED"/);

  assert.match(policy, /export async function applyVoiceCallOutcome/);
  assert.match(policy, /export async function recordVoiceLeadStatusObservation/);
  assert.match(policy, /voiceOutcomeStateMachine/);
  assert.match(policy, /BOOKING_REQUESTED_WITHOUT_RECORD/);
  assert.match(policy, /leadStatus: "INTERESTED"/);
  assert.match(policy, /appDecision\.leadStatus/);
  assert.match(policy, /bookLeadUsingCalendar/);
  assert.match(policy, /insufficient_booking_details/);
  assert.match(policy, /if \(!normalized\.preferredDate\)/);

  for (const source of [vapiEvents, bolnaEvents]) {
    assert.match(source, /applyVoiceCallOutcome/);
    assert.doesNotMatch(source, /bookLeadUsingCalendar/);
    assert.doesNotMatch(source, /mapOutcomeToLeadStatus/);
    assert.doesNotMatch(source, /mapOutcomeToAutomationStatus/);
    assert.doesNotMatch(source, /leadAutomationState\.upsert/);
    assert.doesNotMatch(source, /recordLeadTimelineEvent/);
    assert.doesNotMatch(source, /refreshLeadMemory/);
    assert.doesNotMatch(source, /evaluateAndApplyLeadRouting/);
  }

  assert.match(vapiEvents, /customer-did-not-answer[\s\S]*?return "NO_ANSWER"/);
  assert.match(bolnaEvents, /normalizedStatus === "no-answer"[\s\S]*?return "NO_ANSWER"/);
});

test("calling provider normalization is conservative", () => {
  assert.equal(aiCalling.normalizeAICallingProvider("BOLNA"), "BOLNA");
  assert.equal(aiCalling.normalizeAICallingProvider("bolna"), "BOLNA");
  assert.equal(aiCalling.normalizeAICallingProvider("anything"), "VAPI");
  assert.equal(aiCalling.normalizeAICallingProvider(null), "VAPI");
});
