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
    "whatsapp-queue-policy.ts"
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
    Set,
  });

  return module.exports;
}

const policy = loadPolicyModule();

test("WhatsApp webhook does not process inline by default", () => {
  assert.equal(policy.shouldProcessInlineWhatsAppJobs({}), false);
  assert.equal(
    policy.shouldProcessInlineWhatsAppJobs({ NODE_ENV: "development" }),
    false
  );
  assert.equal(
    policy.shouldProcessInlineWhatsAppJobs({ NODE_ENV: "production" }),
    false
  );
});

test("WhatsApp webhook is queue-first when standalone worker mode is active", () => {
  assert.equal(
    policy.shouldProcessInlineWhatsAppJobs({
      AUTOMATION_WORKER_MODE: "true",
    }),
    false
  );
});

test("WhatsApp inline processing is explicit and blocked in production", () => {
  assert.equal(
    policy.shouldProcessInlineWhatsAppJobs({
      NODE_ENV: "development",
      WHATSAPP_WEBHOOK_INLINE_PROCESSING: "true",
    }),
    true
  );
  assert.equal(
    policy.shouldProcessInlineWhatsAppJobs({
      NODE_ENV: "development",
      WHATSAPP_WEBHOOK_INLINE_PROCESSING: "on",
    }),
    true
  );
  assert.equal(
    policy.shouldProcessInlineWhatsAppJobs({
      NODE_ENV: "production",
      WHATSAPP_WEBHOOK_INLINE_PROCESSING: "true",
    }),
    false
  );
  assert.equal(
    policy.shouldProcessInlineWhatsAppJobs({
      WHATSAPP_WEBHOOK_INLINE_PROCESSING: "false",
    }),
    false
  );
  assert.equal(
    policy.shouldProcessInlineWhatsAppJobs({
      WHATSAPP_WEBHOOK_INLINE_PROCESSING: "sometimes",
    }),
    false
  );
});

test("queue-kick inline fallback is explicit and blocked in production", () => {
  assert.equal(policy.shouldFallbackInlineWhenQueueKickFails({}), false);
  assert.equal(
    policy.shouldFallbackInlineWhenQueueKickFails({
      WHATSAPP_WEBHOOK_INLINE_FALLBACK_ON_KICK_FAILURE: "false",
    }),
    false
  );
  assert.equal(
    policy.shouldFallbackInlineWhenQueueKickFails({
      NODE_ENV: "development",
      WHATSAPP_WEBHOOK_INLINE_FALLBACK_ON_KICK_FAILURE: "yes",
    }),
    true
  );
  assert.equal(
    policy.shouldFallbackInlineWhenQueueKickFails({
      NODE_ENV: "production",
      WHATSAPP_WEBHOOK_INLINE_FALLBACK_ON_KICK_FAILURE: "yes",
    }),
    false
  );
  assert.equal(
    policy.shouldFallbackInlineWhenQueueKickFails({
      WHATSAPP_WEBHOOK_INLINE_FALLBACK_ON_KICK_FAILURE: "0",
    }),
    false
  );
});

test("inline queue limits stay bounded when explicitly enabled", () => {
  assert.equal(policy.getInlineWhatsAppJobLimit({}), 1);
  assert.equal(
    policy.getInlineWhatsAppJobLimit({
      WHATSAPP_WEBHOOK_INLINE_JOB_LIMIT: "0",
    }),
    0
  );
  assert.equal(
    policy.getInlineWhatsAppJobLimit({
      WHATSAPP_WEBHOOK_INLINE_JOB_LIMIT: "999",
    }),
    8
  );
  assert.equal(
    policy.getInlineWhatsAppJobLimit({
      WHATSAPP_WEBHOOK_INLINE_JOB_LIMIT: "bad",
    }),
    1
  );
});

test("automation queue dispatch requires a worker or cron secret", () => {
  assert.equal(policy.hasAutomationQueueDispatchSecret({}), false);
  assert.equal(policy.hasAutomationQueueDispatchSecret({ CRON_SECRET: " " }), false);
  assert.equal(
    policy.hasAutomationQueueDispatchSecret({ CRON_SECRET: "secret" }),
    true
  );
  assert.equal(
    policy.hasAutomationQueueDispatchSecret({
      AUTOMATION_WORKER_SECRET: "worker-secret",
    }),
    true
  );
});

test("external automation worker mode is explicit", () => {
  assert.equal(policy.shouldUseExternalAutomationWorker({}), false);
  assert.equal(
    policy.shouldUseExternalAutomationWorker({
      AUTOMATION_EXTERNAL_WORKER_ENABLED: "true",
    }),
    true
  );
  assert.equal(
    policy.shouldUseExternalAutomationWorker({
      AUTOMATION_EXTERNAL_WORKER_ENABLED: "false",
    }),
    false
  );
});

test("automation dispatch provider is the app-owned worker", () => {
  assert.equal(policy.getAutomationDispatchProvider({}), "app_worker");
});

test("inline worker concurrency stays bounded when explicitly enabled", () => {
  assert.equal(policy.getInlineWhatsAppJobConcurrency({}), 1);
  assert.equal(
    policy.getInlineWhatsAppJobConcurrency({
      WHATSAPP_WEBHOOK_INLINE_JOB_CONCURRENCY: "0",
    }),
    1
  );
  assert.equal(
    policy.getInlineWhatsAppJobConcurrency({
      WHATSAPP_WEBHOOK_INLINE_JOB_CONCURRENCY: "9",
    }),
    4
  );
  assert.equal(
    policy.getInlineWhatsAppJobConcurrency({
      WHATSAPP_WEBHOOK_INLINE_JOB_CONCURRENCY: "bad",
    }),
    1
  );
});
