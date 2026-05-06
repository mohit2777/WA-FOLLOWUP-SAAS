const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

function loadVapiPhoneModule() {
  const sourcePath = path.join(__dirname, "..", "src", "lib", "vapi-phone.ts");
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
  });

  return module.exports;
}

const phone = loadVapiPhoneModule();

test("normalizes WhatsApp digits into Vapi E.164 customer numbers", () => {
  assert.equal(phone.normalizeVapiCustomerNumber("918936850777"), "+918936850777");
  assert.equal(phone.normalizeVapiCustomerNumber("+91 89368 50777"), "+918936850777");
  assert.equal(phone.normalizeVapiCustomerNumber("0014155550199"), "+14155550199");
});

test("rejects unusable Vapi customer numbers before API calls", () => {
  assert.equal(phone.normalizeVapiCustomerNumber(""), null);
  assert.equal(phone.normalizeVapiCustomerNumber("hello"), null);
  assert.equal(phone.normalizeVapiCustomerNumber("123"), null);
});
