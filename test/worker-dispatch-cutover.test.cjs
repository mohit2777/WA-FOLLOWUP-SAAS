const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

test("worker dispatch uses the app-owned worker path", () => {
  const policy = read("src/lib/automation/whatsapp-queue-policy.ts");
  const dispatch = read("src/lib/automation/dispatch.ts");
  const kick = read("src/lib/automation/queue-kick.ts");
  const workerRoute = read("src/app/api/automation/worker/route.ts");

  assert.match(policy, /return "app_worker";/);
  assert.match(dispatch, /kickAutomationQueueProcessing/);
  assert.match(dispatch, /provider:\s*kicked \? "app_worker" : "none"/);
  assert.match(dispatch, /dispatchAutomationJobsAfterResponse/);
  assert.match(dispatch, /transport:\s*"after_response"/);
  assert.match(dispatch, /jobIds/);
  assert.match(dispatch, /markDispatchMetadata/);
  assert.match(dispatch, /shouldDispatchAutomationJobNow/);
  assert.match(kick, /\/api\/automation\/worker/);
  assert.match(kick, /deferProcessing/);
  assert.match(kick, /shouldUseExternalAutomationWorker/);
  assert.match(workerRoute, /deferProcessing/);
  assert.match(workerRoute, /after\(async \(\) =>/);
  assert.match(workerRoute, /processAutomationJobsByIds/);
  assert.match(workerRoute, /processDueAutomationJobsBatch/);
  assert.doesNotMatch(dispatch, /FALLBACK_DISPATCHED/);
});

test("webhook-created jobs use the shared automation dispatch boundary", () => {
  const whatsapp = read("src/app/api/webhooks/whatsapp/route.ts");
  const vapi = read("src/app/api/webhooks/vapi/route.ts");
  const bolna = read("src/app/api/webhooks/bolna/route.ts");

  assert.match(whatsapp, /dispatchAutomationJobsAfterResponse/);
  assert.match(whatsapp, /after\(callback\)/);
  assert.match(whatsapp, /kickAutomationQueueProcessing/);
  assert.match(whatsapp, /deferProcessing:\s*true/);
  assert.doesNotMatch(whatsapp, /processAutomationJobsAfterResponse/);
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

test("scheduled cron requests deferred app-worker recovery instead of processing automation inline", () => {
  const cron = read("src/app/api/cron/sequences/route.ts");

  assert.match(cron, /kickAutomationQueueProcessing/);
  assert.match(cron, /source:\s*"sequence_cron_get"/);
  assert.match(cron, /deferProcessing:\s*true/);
  assert.match(cron, /automationDispatchRequested/);
});
