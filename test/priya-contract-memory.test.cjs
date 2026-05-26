const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

function loadModule(relativePath, mocks = {}) {
  const sourcePath = path.join(__dirname, "..", relativePath);
  const source = fs.readFileSync(sourcePath, "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const module = { exports: {} };

  vm.runInNewContext(
    output.outputText,
    {
      exports: module.exports,
      module,
      process,
      require: (id) => {
        if (mocks[id]) return mocks[id];
        return require(id);
      },
      Array,
      Boolean,
      Math,
      Number,
      Object,
      String,
    },
    { filename: sourcePath }
  );

  return module.exports;
}

const qualificationContractMock = {
  buildStructuredQualificationFields: ({ source, message }) => ({
    message,
    intent: source.intent || "UNKNOWN",
    summary: source.summary || "summary",
    dataPoints: source.dataPoints,
    missingDataPoints: source.missingDataPoints,
    askedFor: source.askedFor,
    consultantNextBestAction: source.consultantNextBestAction,
    shouldTriggerCall: Boolean(source.shouldTriggerCall),
  }),
};

test("Priya output normalizer accepts the simplified app-owned contract", () => {
  const priyaContract = loadModule("src/lib/ai/priya-contract.ts", {
    "@/lib/real-estate/qualification-contract": qualificationContractMock,
  });

  const output = priyaContract.normalizePriyaWhatsAppAgentOutput({
    reply: "I can help with that. Which location are you considering?",
    collectedData: {
      budget: "1.5Cr",
      propertyType: "3BHK",
      otherPreferences: ["near ORR"],
    },
    leadSummary: "Lead wants a 3BHK around Hyderabad.",
    scoreSignal: 64.4,
    statusSignal: "INTERESTED",
    confidence: 0.91,
    toolRequest: {
      type: "LOOKUP_DATABASE",
      query: "previous preference",
    },
  });

  assert.equal(
    output.reply,
    "I can help with that. Which location are you considering?"
  );
  assert.equal(output.collectedData.budget, "1.5Cr");
  assert.equal(output.collectedData.propertyType, "3BHK");
  assert.equal(output.scoreSignal, 64);
  assert.equal(output.statusSignal, "INTERESTED");
  assert.equal(output.toolRequests[0].type, "LOOKUP_LEAD_CONTEXT");
});

test("Priya output can adapt into the current QualificationResult without giving Priya call ownership", () => {
  const priyaContract = loadModule("src/lib/ai/priya-contract.ts", {
    "@/lib/real-estate/qualification-contract": qualificationContractMock,
  });

  const output = priyaContract.normalizePriyaWhatsAppAgentOutput({
    reply: "Noted. What timeline should I plan around?",
    collectedData: {
      budget: "1Cr",
      location: "Kokapet",
    },
    leadSummary: "Lead shared budget and location.",
    scoreSignal: 55,
    statusSignal: "QUALIFYING",
    confidence: 0.8,
  });
  const qualification = priyaContract.priyaOutputToQualificationResult(output);

  assert.equal(qualification.suggestedResponse, output.reply);
  assert.equal(qualification.status, "NEEDS_MORE_INFO");
  assert.equal(qualification.score, 55);
  assert.equal(qualification.shouldTriggerCall, false);
  assert.equal(qualification.dataPoints.budget, "1Cr");
  assert.equal(qualification.dataPoints.location, "Kokapet");
  assert.equal(qualification.priyaToolRequests.length, 0);
  assert.equal(qualification.priyaHandoffRequested, false);
  assert.equal(qualification.priyaConfidence, 0.8);
});

test("Priya memory session key is scoped by workspace and hides the raw phone", () => {
  const priyaMemory = loadModule("src/lib/ai/priya-memory.ts");

  const keyA = priyaMemory.buildPriyaMemorySessionKey({
    workspaceId: "workspace_1",
    phone: "+91 98765 43210",
    secret: "test-secret",
  });
  const keyB = priyaMemory.buildPriyaMemorySessionKey({
    workspaceId: "workspace_2",
    phone: "+91 98765 43210",
    secret: "test-secret",
  });

  assert.match(keyA, /^wa:workspace_1:[a-f0-9]{32}$/);
  assert.notEqual(keyA, keyB);
  assert.doesNotMatch(keyA, /98765/);
  assert.doesNotMatch(keyA, /43210/);
});

test("compact Priya memory keeps continuity small and app-owned", () => {
  const priyaMemory = loadModule("src/lib/ai/priya-memory.ts");

  const memory = priyaMemory.buildCompactPriyaMemory(
    {
      leadProfile: {
        status: "QUALIFYING",
        score: 42,
        assignedConsultant: null,
      },
      leadMemory: {
        summary: "Lead wants 3BHK in Kokapet.",
        openQuestions: ["timeline"],
      },
      interactionMemory: {
        durableMemory: {
          extractedFacts: {
            budget: "1.5Cr",
          },
        },
        lastAssistantAction: {
          kind: "image_sent",
          description: "Sent brochure.",
          assetId: "asset_1",
          assetTitle: "Project brochure",
        },
      },
      chatHistory: [
        { role: "user", content: "hi" },
        { role: "assistant", content: "How can I help?" },
        { role: "user", content: "Need 3BHK" },
      ],
    },
    "wa:workspace_1:abc"
  );
  const summary = priyaMemory.summarizeCompactPriyaMemory(memory);
  const promptBlock = priyaMemory.formatPriyaMemoryForPrompt(memory);

  assert.equal(memory.durableSummary, "Lead wants 3BHK in Kokapet.");
  assert.equal(memory.knownPreferences.budget, "1.5Cr");
  assert.equal(memory.recentMessages.length, 3);
  assert.equal(memory.lastAssistantAction.assetId, "asset_1");
  assert.equal(summary.hasDurableSummary, true);
  assert.deepEqual(summary.knownPreferenceKeys, ["budget"]);
  assert.match(promptBlock, /PRIYA SESSION MEMORY/);
  assert.match(promptBlock, /wa:workspace_1:abc/);
  assert.match(promptBlock, /Lead wants 3BHK in Kokapet/);
  assert.doesNotMatch(promptBlock, /asset_1/);
});
