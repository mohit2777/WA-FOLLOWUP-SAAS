const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

function loadFastPathModule() {
  const sourcePath = path.join(
    __dirname,
    "..",
    "src",
    "lib",
    "ai",
    "whatsapp-fast-path.ts"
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
    require: () => ({}),
  });

  return module.exports;
}

const fastPath = loadFastPathModule();

test("affirmative reply to property-intent prompt asks for the missing choice", () => {
  const result = fastPath.buildContextualShortReplyQualificationResult("Yes", [
    {
      role: "assistant",
      content:
        "Hi Mohit, thanks for reaching out. Are you looking to buy, rent/lease, or need property-management help in Hyderabad?",
    },
  ]);

  assert.equal(result.status, "NEEDS_MORE_INFO");
  assert.equal(result.nextAction, "ASK_MORE");
  assert.match(result.suggestedResponse, /buying, rent\/lease, or property-management/i);
});

test("affirmative reply without the property-intent prompt is not intercepted", () => {
  const result = fastPath.buildContextualShortReplyQualificationResult("Yes", [
    {
      role: "assistant",
      content: "Would tomorrow afternoon work for a site visit?",
    },
  ]);

  assert.equal(result, null);
});

test("repeated greeting to property-intent prompt asks for the missing choice", () => {
  const result = fastPath.buildContextualShortReplyQualificationResult("Helllo", [
    {
      role: "assistant",
      content:
        "Got it. Which one should I help with first: buying, rent/lease, or property-management?",
    },
  ]);

  assert.equal(result.status, "NEEDS_MORE_INFO");
  assert.equal(result.nextAction, "ASK_MORE");
  assert.match(result.suggestedResponse, /buying, rent\/lease, or property-management/i);
});
