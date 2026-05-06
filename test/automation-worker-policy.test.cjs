const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

function loadPolicyModule() {
  const sourcePath = path.join(
    __dirname,
    "..",
    "src",
    "lib",
    "automation",
    "worker-policy.ts"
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
    process: { env: {} },
  });

  return module.exports;
}

const policy = loadPolicyModule();

test("automation workers default to simple parallel lead slots", () => {
  assert.equal(policy.getAutomationWorkerConcurrency({}), 20);
  assert.equal(policy.getAutomationJobBatchSize({}), 100);
  assert.equal(policy.getAutomationLeadDrainLimit({}), 5);
  assert.equal(policy.getAutomationWorkerPollMs({}), 150);
  assert.equal(policy.getWhatsAppReplySlaMs({}), 5000);
});

test("automation worker settings remain bounded", () => {
  assert.equal(
    policy.getAutomationWorkerConcurrency({
      AUTOMATION_WORKER_CONCURRENCY: "999",
    }),
    64
  );
  assert.equal(
    policy.getAutomationJobBatchSize({
      AUTOMATION_JOB_BATCH_SIZE: "999",
    }),
    500
  );
  assert.equal(
    policy.getAutomationLeadDrainLimit({
      AUTOMATION_LEAD_DRAIN_LIMIT: "999",
    }),
    10
  );
});

test("queue kicks process at least one full worker wave", () => {
  assert.equal(policy.getAutomationKickLimit(1, {}), 20);
  assert.equal(
    policy.getAutomationKickLimit(2, {
      AUTOMATION_WORKER_CONCURRENCY: "12",
      AUTOMATION_JOB_BATCH_SIZE: "50",
    }),
    12
  );
  assert.equal(
    policy.getAutomationKickLimit(100, {
      AUTOMATION_WORKER_CONCURRENCY: "12",
      AUTOMATION_JOB_BATCH_SIZE: "50",
    }),
    50
  );
});

test("candidate scanning looks beyond a noisy lead's first page", () => {
  assert.equal(policy.getAutomationCandidateScanLimit(8, {}), 64);
  assert.equal(
    policy.getAutomationCandidateScanLimit(8, {
      AUTOMATION_CANDIDATE_SCAN_MULTIPLIER: "20",
    }),
    160
  );
  assert.equal(policy.getAutomationCandidateScanLimit(250, {}), 500);
});
