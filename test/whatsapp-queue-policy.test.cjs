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

test("WhatsApp webhook processes inline by default when no worker is active", () => {
  assert.equal(policy.shouldProcessInlineWhatsAppJobs({}), true);
  assert.equal(
    policy.shouldProcessInlineWhatsAppJobs({ NODE_ENV: "development" }),
    true
  );
  assert.equal(
    policy.shouldProcessInlineWhatsAppJobs({ NODE_ENV: "production" }),
    true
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

test("WhatsApp inline processing honors valid overrides and falls back safely", () => {
  assert.equal(
    policy.shouldProcessInlineWhatsAppJobs({
      WHATSAPP_WEBHOOK_INLINE_PROCESSING: "true",
    }),
    true
  );
  assert.equal(
    policy.shouldProcessInlineWhatsAppJobs({
      WHATSAPP_WEBHOOK_INLINE_PROCESSING: "on",
    }),
    true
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
    true
  );
});

test("queue-kick inline fallback is enabled by default for fresh inbound replies", () => {
  assert.equal(policy.shouldFallbackInlineWhenQueueKickFails({}), true);
  assert.equal(
    policy.shouldFallbackInlineWhenQueueKickFails({
      WHATSAPP_WEBHOOK_INLINE_FALLBACK_ON_KICK_FAILURE: "false",
    }),
    false
  );
  assert.equal(
    policy.shouldFallbackInlineWhenQueueKickFails({
      WHATSAPP_WEBHOOK_INLINE_FALLBACK_ON_KICK_FAILURE: "yes",
    }),
    true
  );
  assert.equal(
    policy.shouldFallbackInlineWhenQueueKickFails({
      WHATSAPP_WEBHOOK_INLINE_FALLBACK_ON_KICK_FAILURE: "0",
    }),
    false
  );
});

test("inline queue limits stay bounded when explicitly enabled", () => {
  assert.equal(policy.getInlineWhatsAppJobLimit({}), 3);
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
    3
  );
});

test("inline worker concurrency stays bounded when explicitly enabled", () => {
  assert.equal(policy.getInlineWhatsAppJobConcurrency({}), 2);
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
    2
  );
});
