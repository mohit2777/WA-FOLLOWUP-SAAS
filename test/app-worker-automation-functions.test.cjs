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
  assert.match(kick, /jobIds/);
  assert.match(kick, /\/api\/automation\/worker/);
  assert.match(runner, /processAutomationJobsByIds/);
  assert.match(runner, /processDueAutomationJobsBatch/);
});
