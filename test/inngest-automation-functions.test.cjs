const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

test("Inngest automation functions include event dispatch and scheduled queue sweep", () => {
  const source = read("src/lib/inngest/functions/automation.ts");

  assert.match(source, /processQueuedAutomationJob/);
  assert.match(source, /AUTOMATION_JOB_QUEUED_EVENT/);
  assert.match(source, /id:\s*"sweep-due-automation-jobs"/);
  assert.match(source, /cron:\s*process\.env\.INNGEST_AUTOMATION_SWEEP_CRON \|\| "\* \* \* \* \*"/);
  assert.match(source, /processDueAutomationJobsBatch/);
  assert.match(source, /source:\s*INNGEST_AUTOMATION_SWEEP_SOURCE/);
  assert.match(source, /concurrency:\s*1/);
  assert.match(source, /processQueuedAutomationJob,\s*sweepDueAutomationJobs/s);
});
