const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

function loadPropertyIntentModule() {
  const sourcePath = path.join(
    __dirname,
    "..",
    "src",
    "lib",
    "ai",
    "whatsapp-property-intent.ts"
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

const intent = loadPropertyIntentModule();

test("detects BHK and rental property intent from short WhatsApp replies", () => {
  assert.equal(intent.hasPropertySearchIntent("hello, i need 2 bhk"), true);
  assert.equal(intent.hasPropertySearchIntent("rent 2bhk"), true);
  assert.equal(intent.hasPropertySearchIntent("show options"), true);
  assert.equal(intent.hasPropertySearchIntent("hello"), false);
});

test("property fallback never sends the starter greeting for BHK/rent requests", () => {
  const reply = intent.buildPropertyNeedFallbackReply("rent 2bhk");

  assert.match(reply, /2 BHK/i);
  assert.match(reply, /rent/i);
  assert.match(reply, /area/i);
  assert.match(reply, /budget/i);
  assert.doesNotMatch(reply, /are you looking to buy/i);
});
