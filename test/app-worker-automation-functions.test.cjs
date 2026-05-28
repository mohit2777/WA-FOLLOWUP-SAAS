const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

test("app worker route leases exact jobs and keeps due-batch recovery available", () => {
  const source = read("src/app/api/automation/worker/route.ts");
  const kick = read("src/lib/automation/queue-kick.ts");
  const runner = read("src/lib/automation/runner.ts");

  assert.match(source, /getAutomationQueueDispatchSecret/);
  assert.match(source, /processAutomationJobsByIds/);
  assert.match(source, /processDueAutomationJobsBatch/);
  assert.match(source, /normalizeJobIds/);
  assert.match(source, /mode: "app_worker"/);
  assert.match(source, /drainLeadQueue = !input\.deferProcessing/);
  assert.match(source, /Math\.min\(input\.limit, input\.concurrency\)/);
  assert.match(kick, /jobIds/);
  assert.match(kick, /\/api\/automation\/worker/);
  assert.match(runner, /processAutomationJobsByIds/);
  assert.match(runner, /processDueAutomationJobsBatch/);
  assert.match(runner, /drainLeadQueue: input\?\.drainLeadQueue/);
});

test("whatsapp post-reply maintenance gets a separate deferred exact worker kick", () => {
  const source = read("src/lib/services/whatsapp-post-reply-maintenance.ts");

  assert.match(source, /requestPostReplyMaintenanceWorker\(job, input\)/);
  assert.match(source, /jobIds: \[job\.id\]/);
  assert.match(source, /source: "whatsapp_post_reply_queued"/);
  assert.match(source, /deferProcessing: true/);
});

test("standalone automation worker has a Linux-safe request timeout", () => {
  const source = read("scripts/automation-worker.mjs");
  const compose = read("docker-compose.linux-worker.yml");

  assert.match(source, /AUTOMATION_WORKER_REQUEST_TIMEOUT_MS/);
  assert.match(source, /requestTimeoutMs/);
  assert.doesNotMatch(source, /AbortSignal\.timeout\(60000\)/);
  assert.match(compose, /AUTOMATION_WORKER_REQUEST_TIMEOUT_MS/);
});
