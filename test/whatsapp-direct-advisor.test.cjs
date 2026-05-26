const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

function loadDirectAdvisorModule() {
  const sourcePath = path.join(
    __dirname,
    "..",
    "src",
    "lib",
    "ai",
    "whatsapp-direct-advisor.ts"
  );
  const source = fs.readFileSync(sourcePath, "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const module = { exports: {} };

  vm.runInNewContext(output.outputText, {
    exports: module.exports,
    module,
    RegExp,
    String,
  });

  return module.exports;
}

const directAdvisor = loadDirectAdvisorModule();

test("normal real-estate questions use the direct advisor path", () => {
  const result = directAdvisor.classifyDirectWhatsAppAdvisorPath({
    messageContent: "I need a 2BHK around Kokapet under 1.5cr",
    conversationHistory: [],
  });

  assert.equal(result.useDirectAdvisor, true);
  assert.equal(result.reason, "normal_advisor_turn");
});

test("visual asset requests stay on direct Priya with live image tools", () => {
  const result = directAdvisor.classifyDirectWhatsAppAdvisorPath({
    messageContent: "send me the brochure",
    conversationHistory: [],
  });

  assert.equal(result.useDirectAdvisor, true);
  assert.equal(result.reason, "direct_priya_image_tool");
});

test("memory continuity questions stay on direct Priya with live memory tools", () => {
  const result = directAdvisor.classifyDirectWhatsAppAdvisorPath({
    messageContent: "what did you send me earlier?",
    conversationHistory: [],
  });

  assert.equal(result.useDirectAdvisor, true);
  assert.equal(result.reason, "direct_priya_memory_tool");
});

test("plural memory continuity questions stay on direct Priya with live memory tools", () => {
  const result = directAdvisor.classifyDirectWhatsAppAdvisorPath({
    messageContent: "do you know our previous conversations",
    conversationHistory: [],
  });

  assert.equal(result.useDirectAdvisor, true);
  assert.equal(result.reason, "direct_priya_memory_tool");
});

test("human handoff requests use direct Priya plus app-owned tool execution", () => {
  const result = directAdvisor.classifyDirectWhatsAppAdvisorPath({
    messageContent: "I want to speak to a human consultant",
    conversationHistory: [],
  });

  assert.equal(result.useDirectAdvisor, true);
  assert.equal(result.reason, "direct_priya_handoff_signal");
});

test("direct advisor prompt is JSON-first with bounded live tools", () => {
  const prompt = directAdvisor.buildDirectWhatsAppAdvisorPrompt({
    basePrompt: "Priya qualifies real-estate leads.",
    workspaceName: "Thinkbig",
    businessProfile: {
      businessType: "Real estate advisory",
      offerSummary: "Premium Hyderabad properties",
    },
  });

  assert.match(prompt, /DIRECT WHATSAPP ADVISOR MODE/);
  assert.match(prompt, /lookupLeadContext/);
  assert.match(prompt, /lookupKnowledge/);
  assert.match(prompt, /requestImageSend/);
  assert.match(prompt, /requestHumanHandoff/);
  assert.match(prompt, /app-bound Priya WhatsApp JSON contract/i);
  assert.doesNotMatch(prompt, /replyToLead/);
  assert.doesNotMatch(prompt, /finalizeConversationTurn/);
  assert.doesNotMatch(prompt, /bookCustomerAppointment/);
});
