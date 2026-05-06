const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

function loadSimulatorAuthModule() {
  const sourcePath = path.join(
    __dirname,
    "..",
    "src",
    "lib",
    "vapi-simulator-auth.ts"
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
    Error,
    process: { env: {} },
  });

  return module.exports;
}

const auth = loadSimulatorAuthModule();

test("simulator prepares a mock Vapi secret for local callback tests", () => {
  const env = { NODE_ENV: "development" };

  assert.equal(auth.resolveSimulatorVapiServerSecret(env), "mock_vapi_secret");
  assert.equal(env.VAPI_SERVER_SECRET, "mock_vapi_secret");
});

test("simulator reuses configured Vapi secret", () => {
  const env = {
    NODE_ENV: "development",
    VAPI_SERVER_SECRET: "real_secret",
  };

  assert.equal(auth.resolveSimulatorVapiServerSecret(env), "real_secret");
});

test("production simulator callbacks fail closed without Vapi secret", () => {
  assert.throws(
    () => auth.resolveSimulatorVapiServerSecret({ NODE_ENV: "production" }),
    /VAPI_SERVER_SECRET is required/
  );
});
