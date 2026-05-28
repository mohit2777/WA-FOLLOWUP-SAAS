const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

test("worker dispatch defaults to one Inngest-primary path with cron as fallback", () => {
  const policy = read("src/lib/automation/whatsapp-queue-policy.ts");
  const dispatch = read("src/lib/automation/dispatch.ts");

  assert.match(policy, /return "inngest";/);
  assert.match(dispatch, /dispatchQueuedAutomationJobsWithInngest/);
  assert.match(dispatch, /kickAutomationQueueProcessing/);
  assert.match(dispatch, /selectedProvider/);
  assert.match(dispatch, /FALLBACK_DISPATCHED/);
  assert.match(dispatch, /markDispatchMetadata/);
  assert.match(dispatch, /shouldDispatchAutomationJobNow/);
});

test("webhook-created jobs use the shared automation dispatch boundary", () => {
  const whatsapp = read("src/app/api/webhooks/whatsapp/route.ts");
  const vapi = read("src/app/api/webhooks/vapi/route.ts");
  const bolna = read("src/app/api/webhooks/bolna/route.ts");

  assert.match(whatsapp, /dispatchAutomationJobsImmediately/);
  assert.doesNotMatch(whatsapp, /dispatchQueuedAutomationJobsWithInngest/);
  assert.doesNotMatch(whatsapp, /kickAutomationQueueProcessing/);
  assert.match(vapi, /dispatchAutomationJobImmediately/);
  assert.match(bolna, /dispatchAutomationJobImmediately/);
});

test("due routing jobs dispatch immediately without pulling future jobs forward", () => {
  const routing = read("src/lib/services/lead-routing.ts");

  assert.match(routing, /dispatchDueRoutingJob/);
  assert.match(routing, /shouldDispatchAutomationJobNow/);
  assert.match(routing, /lead_routing_\$\{type\.toLowerCase\(\)\}_immediate/);
});

test("worker run metadata powers dashboard and health visibility", () => {
  const runner = read("src/lib/automation/runner.ts");
  const jobs = read("src/lib/automation/jobs.ts");
  const runtimeStatus = read("src/lib/automation/runtime-status.ts");
  const dashboardApi = read("src/app/api/dashboard/route.ts");
  const healthApi = read("src/app/api/automation/health/route.ts");
  const dashboardPage = read("src/app/(dashboard)/dashboard/page.tsx");

  assert.match(runner, /recordAutomationJobWorkerRun/);
  assert.match(jobs, /worker:/);
  assert.match(runtimeStatus, /lastDispatch/);
  assert.match(runtimeStatus, /lastRecoverySweep/);
  assert.match(dashboardApi, /getAutomationWorkerRuntimeStatus/);
  assert.match(healthApi, /getReliabilityControlRoom/);
  assert.match(dashboardPage, /Worker mode:/);
  assert.match(dashboardPage, /Last worker run:/);
  assert.match(dashboardPage, /Last recovery sweep:/);
});
