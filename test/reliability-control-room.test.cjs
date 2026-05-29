const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

function loadModule(relativePath, mocks = {}) {
  const sourcePath = path.join(__dirname, "..", relativePath);
  const source = fs.readFileSync(sourcePath, "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const module = { exports: {} };

  vm.runInNewContext(
    output.outputText,
    {
      exports: module.exports,
      module,
      require: (id) => mocks[id] || require(id),
      Array,
      Boolean,
      Date,
      Error,
      JSON,
      Map,
      Math,
      Number,
      Object,
      Promise,
      Set,
      String,
    },
    { filename: sourcePath }
  );

  return module.exports;
}

function createLoggerMock() {
  return {
    createLogger: () => ({
      warn() {},
      info() {},
      debug() {},
      error() {},
      startTimer() {
        return {
          success() {},
          fail() {},
        };
      },
    }),
  };
}

function baseJob(overrides = {}) {
  const now = new Date("2026-05-27T10:00:00.000Z");
  return {
    id: "job_1",
    workspaceId: "workspace_1",
    leadId: "lead_1",
    type: "PROCESS_INBOUND_MESSAGE",
    status: "DEAD_LETTER",
    priority: 20,
    runAt: now,
    leaseExpiresAt: null,
    attempts: 6,
    maxAttempts: 6,
    dedupeKey: "dedupe_1",
    payload: {
      providerEventId: "event_1",
      traceId: "trace_1",
    },
    lastError: "Provider timeout",
    createdAt: now,
    updatedAt: now,
    lead: {
      id: "lead_1",
      name: "Lead",
      whatsappName: null,
      whatsappPhone: "+919999999999",
      status: "INTERESTED",
      score: 62,
    },
    ...overrides,
  };
}

function loadRecoveryWithState(state) {
  const prisma = {
    automationJob: {
      findFirst: async (query) => {
        state.findFirstQueries.push(query);
        return state.findFirstJob;
      },
      updateMany: async (query) => {
        state.updateManyCalls.push(query);
        return { count: state.updateManyCount ?? 1 };
      },
      findUnique: async (query) => {
        state.findUniqueQueries.push(query);
        return state.findUniqueJob || state.updatedJob || state.findFirstJob;
      },
      update: async (query) => {
        state.updateCalls.push(query);
        return { ...state.findFirstJob, ...query.data };
      },
    },
    providerEvent: {
      findFirst: async (query) => {
        state.providerEventFindFirstQueries.push(query);
        return state.providerEvent;
      },
      update: async (query) => {
        state.providerEventUpdates.push(query);
        return { ...state.providerEvent, ...query.data };
      },
      updateMany: async (query) => {
        state.providerEventUpdateManyCalls.push(query);
        return { count: 1 };
      },
    },
    agentTurnTrace: {
      updateMany: async (query) => {
        state.traceUpdates.push(query);
        return { count: 1 };
      },
      findMany: async () => [],
    },
    lead: {
      findMany: async () => [],
    },
  };

  return loadModule("src/lib/automation/recovery.ts", {
    "@prisma/client": {
      Prisma: {},
    },
    "@/lib/db": { prisma },
    "@/lib/logging": createLoggerMock(),
    "@/lib/redaction": { redactSensitiveText: (value) => value },
    "@/lib/automation/dispatch": {
      dispatchAutomationJobImmediately: async (input) => {
        state.dispatches.push(input);
        return {
          provider: "app_worker",
          dispatched: true,
          fallbackUsed: false,
          reason: null,
        };
      },
    },
    "@/lib/automation/jobs": {
      enqueueAutomationJob: async (input) => {
        state.enqueuedJobs.push(input);
        return state.enqueuedJob;
      },
      markProviderEventFailed: async (eventId, error) => {
        state.providerEventFailures.push({ eventId, error });
      },
    },
    "@/lib/automation/memory": {
      recordLeadTimelineEvent: async (input) => {
        state.timelineEvents.push(input);
        return { id: "timeline_1" };
      },
    },
    "@/lib/automation/runtime-status": {
      getAutomationWorkerRuntimeStatus: async () => ({
        mode: "app_worker",
        status: "ready",
        appWorkerConfigured: true,
        cronFallbackConfigured: true,
        lastDispatch: null,
        lastWorkerRun: null,
        lastRecoverySweep: null,
      }),
    },
    "@/lib/automation/worker-policy": {
      getWhatsAppReplySlaMs: () => 5000,
    },
    "@/lib/ai/turn-trace": {
      recordAgentTurnTraceDiagnostics: async (input) => {
        state.traceDiagnostics.push(input);
      },
    },
  });
}

test("reliability control room is super-admin-gated and wired to real recovery routes", () => {
  const utils = read("src/app/api/automation/recovery/_utils.ts");
  const healthRoute = read("src/app/api/automation/health/route.ts");
  const listRoute = read("src/app/api/automation/recovery/route.ts");
  const retryRoute = read("src/app/api/automation/jobs/[jobId]/retry/route.ts");
  const cancelRoute = read("src/app/api/automation/jobs/[jobId]/cancel/route.ts");
  const replayRoute = read(
    "src/app/api/automation/provider-events/[eventId]/replay/route.ts"
  );
  const component = read("src/components/dashboard/reliability-control-room.tsx");
  const dashboard = read("src/app/(dashboard)/dashboard/page.tsx");
  const audit = read("src/lib/audit.ts");

  assert.match(utils, /getWorkspaceMembershipWithRole\(\s*user\.id!,\s*"ADMIN"\s*\)/);
  assert.match(utils, /requireSuperAdminApiAccess/);
  assert.match(healthRoute, /requireSuperAdminApiAccess/);
  assert.match(listRoute, /getReliabilityControlRoom/);
  assert.match(retryRoute, /retryAutomationJob/);
  assert.match(retryRoute, /automation\.job_retry/);
  assert.match(cancelRoute, /cancelAutomationJob/);
  assert.match(cancelRoute, /automation\.job_cancel/);
  assert.match(replayRoute, /replayProviderEvent/);
  assert.match(replayRoute, /provider_event\.replay/);
  assert.match(audit, /"automation\.job_retry"/);
  assert.match(audit, /"automation\.job_cancel"/);
  assert.match(audit, /"provider_event\.replay"/);
  assert.match(component, /\/api\/automation\/recovery/);
  assert.match(component, /\/api\/automation\/jobs\/\$\{encodeURIComponent\(jobId\)\}\/retry/);
  assert.match(component, /\/api\/automation\/provider-events\/\$\{encodeURIComponent\(eventId\)\}\/replay/);
  assert.match(dashboard, /ReliabilityControlRoom/);
  assert.match(dashboard, /Last worker run:/);
});

test("legacy dead-letter summary helper is removed from active health path", () => {
  const healthRoute = read("src/app/api/automation/health/route.ts");
  const jobs = read("src/lib/automation/jobs.ts");

  assert.match(healthRoute, /getReliabilityControlRoom/);
  assert.doesNotMatch(healthRoute, /getDeadLetterSummary/);
  assert.doesNotMatch(jobs, /getDeadLetterSummary/);
});

test("retryAutomationJob resets a dead-letter job through the existing deduped job", async () => {
  const job = baseJob();
  const updatedJob = {
    ...job,
    status: "PENDING",
    attempts: 0,
    lastError: null,
    runAt: new Date("2026-05-27T10:05:00.000Z"),
    updatedAt: new Date("2026-05-27T10:05:00.000Z"),
  };
  const state = {
    findFirstJob: job,
    updatedJob,
    findFirstQueries: [],
    updateManyCalls: [],
    updateCalls: [],
    findUniqueQueries: [],
    providerEvent: null,
    providerEventFindFirstQueries: [],
    providerEventUpdates: [],
    providerEventUpdateManyCalls: [],
    providerEventFailures: [],
    traceUpdates: [],
    traceDiagnostics: [],
    timelineEvents: [],
    dispatches: [],
    enqueuedJobs: [],
    enqueuedJob: null,
  };
  const recovery = loadRecoveryWithState(state);

  const result = await recovery.retryAutomationJob({
    workspaceId: "workspace_1",
    jobId: "job_1",
    userId: "user_1",
  });

  assert.equal(result.status, "retried");
  assert.equal(state.updateManyCalls[0].data.status, "PENDING");
  assert.equal(state.updateManyCalls[0].data.attempts, 0);
  assert.equal(state.updateManyCalls[0].data.lastError, null);
  assert.equal(state.updateManyCalls[0].data.payload.recovery.lastAction, "retry");
  assert.equal(state.providerEventUpdateManyCalls[0].data.processStatus, "PENDING");
  assert.equal(state.traceUpdates[0].data.status, "QUEUED");
  assert.equal(state.traceDiagnostics[0].diagnostics.recovery.jobId, "job_1");
  assert.equal(state.timelineEvents[0].source, "AUTOMATION_RECOVERY");
  assert.equal(state.dispatches[0].job.id, "job_1");
  assert.equal(state.dispatches[0].providerEventId, "event_1");
});

test("cancelAutomationJob refuses to cancel an active leased job", async () => {
  const activeLease = baseJob({
    status: "LEASED",
    leaseExpiresAt: new Date(Date.now() + 60_000),
  });
  const state = {
    findFirstJob: activeLease,
    findFirstQueries: [],
    updateManyCalls: [],
    updateCalls: [],
    findUniqueQueries: [],
    providerEvent: null,
    providerEventFindFirstQueries: [],
    providerEventUpdates: [],
    providerEventUpdateManyCalls: [],
    providerEventFailures: [],
    traceUpdates: [],
    traceDiagnostics: [],
    timelineEvents: [],
    dispatches: [],
    enqueuedJobs: [],
    enqueuedJob: null,
  };
  const recovery = loadRecoveryWithState(state);

  await assert.rejects(
    () =>
      recovery.cancelAutomationJob({
        workspaceId: "workspace_1",
        jobId: "job_1",
        userId: "user_1",
      }),
    (error) => {
      assert.equal(error.status, 409);
      assert.equal(error.code, "job_active_lease");
      return true;
    }
  );
  assert.equal(state.updateManyCalls.length, 0);
});

test("replayProviderEvent creates one deduped replay job for unlinked Vapi events", async () => {
  const event = {
    id: "event_1",
    workspaceId: "workspace_1",
    provider: "VAPI",
    externalEventId: "call_1:end",
    eventType: "end-of-call-report",
    payload: {
      message: {
        type: "end-of-call-report",
        call: {
          id: "call_1",
          metadata: {
            workspaceId: "workspace_1",
            leadId: "lead_1",
          },
        },
      },
    },
    receivedAt: new Date("2026-05-27T10:00:00.000Z"),
    processedAt: null,
    processStatus: "FAILED",
    error: "Previous worker failed",
  };
  const replayJob = baseJob({
    id: "job_replay_1",
    type: "PROCESS_VAPI_RESULT",
    status: "PENDING",
    attempts: 0,
    lastError: null,
  });
  const state = {
    findFirstJob: null,
    findFirstQueries: [],
    updateManyCalls: [],
    updateCalls: [],
    findUniqueQueries: [],
    providerEvent: event,
    providerEventFindFirstQueries: [],
    providerEventUpdates: [],
    providerEventUpdateManyCalls: [],
    providerEventFailures: [],
    traceUpdates: [],
    traceDiagnostics: [],
    timelineEvents: [],
    dispatches: [],
    enqueuedJobs: [],
    enqueuedJob: replayJob,
  };
  const recovery = loadRecoveryWithState(state);

  const result = await recovery.replayProviderEvent({
    workspaceId: "workspace_1",
    providerEventId: "event_1",
    userId: "user_1",
  });

  assert.equal(result.status, "queued");
  assert.equal(state.enqueuedJobs[0].type, "PROCESS_VAPI_RESULT");
  assert.equal(state.enqueuedJobs[0].leadId, "lead_1");
  assert.equal(state.enqueuedJobs[0].dedupeKey, "provider-event-replay:event_1");
  assert.equal(state.providerEventUpdates[0].data.processStatus, "PENDING");
  assert.equal(state.timelineEvents[0].source, "PROVIDER_EVENT_RECOVERY");
  assert.equal(state.dispatches[0].job.id, "job_replay_1");
  assert.equal(state.dispatches[0].providerEventId, "event_1");
});
