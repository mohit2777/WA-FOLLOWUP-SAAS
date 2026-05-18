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

test("Bolna custom function templates point at direct tool endpoints", () => {
  const tools = aiCalling.buildBolnaCustomFunctionTemplates({
    appBaseUrl: "https://app.example.com",
  });
  const finalizeTool = tools.find(
    (tool) => tool.name === "finalizeAiCallOutcome"
  );
  assert.ok(finalizeTool);
  assert.equal(finalizeTool.value.method, "POST");
  assert.equal(
    finalizeTool.value.url,
    "https://app.example.com/api/ai-calling/tools/finalize-call"
  );
  assert.equal(finalizeTool.value.param.provider, "BOLNA");
});

test("calling provider normalization is conservative", () => {
  assert.equal(aiCalling.normalizeAICallingProvider("BOLNA"), "BOLNA");
  assert.equal(aiCalling.normalizeAICallingProvider("bolna"), "BOLNA");
  assert.equal(aiCalling.normalizeAICallingProvider("anything"), "VAPI");
  assert.equal(aiCalling.normalizeAICallingProvider(null), "VAPI");
});
