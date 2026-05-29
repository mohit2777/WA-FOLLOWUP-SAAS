const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

function transpile(relativePath) {
  const sourcePath = path.join(__dirname, "..", relativePath);
  const source = fs.readFileSync(sourcePath, "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  return { sourcePath, code: output.outputText };
}

function createLoggerStub() {
  const logger = {
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
    startTimer: () => ({
      success: () => undefined,
      fail: () => undefined,
    }),
  };
  return logger;
}

function loadWebhookRoute(relativePath, state) {
  const { sourcePath, code } = transpile(relativePath);
  const module = { exports: {} };
  const logger = createLoggerStub();

  function requireStub(id) {
    if (id === "next/server") {
      class MockNextResponse {
        constructor(body, init = {}) {
          this.body = body;
          this.status = init.status || 200;
        }

        static json(body, init = {}) {
          return new MockNextResponse(body, init);
        }

        async json() {
          return this.body;
        }
      }
      return { NextResponse: MockNextResponse };
    }

    if (id === "crypto") return require("node:crypto");

    if (id === "@/lib/automation/jobs") {
      return {
        recordProviderEvent: async (input) => {
          state.providerEvents.push(input);
          return { duplicate: false, event: { id: "provider_event_1" } };
        },
        enqueueAutomationJob: async (input) => {
          const job = {
            id: `job_${state.jobs.length + 1}`,
            workspaceId: input.workspaceId,
            leadId: input.leadId || null,
            type: input.type,
            payload: input.payload,
          };
          state.jobs.push(job);
          return job;
        },
        markProviderEventFailed: async (id, error) => {
          state.failedEvents.push({ id, error });
        },
      };
    }

    if (id === "@/lib/automation/dispatch") {
      return {
        dispatchAutomationJobImmediately: async (input) => {
          state.dispatches.push(input);
          return {
            provider: "app_worker",
            dispatched: true,
            fallbackUsed: false,
            reason: null,
          };
        },
      };
    }

    if (id === "@/lib/logging") {
      return {
        createCorrelationId: (prefix) => `${prefix}_test`,
        createLogger: () => logger,
      };
    }

    if (id === "@/lib/rate-limit") {
      return { RATE_LIMITS: { webhook: {} } };
    }

    if (id === "@/lib/request-security") {
      return { enforceRateLimit: async () => null };
    }

    if (id === "@/lib/vapi") {
      return { verifyVapiRequest: () => true };
    }

    if (id === "@/lib/vapi-events") {
      return {};
    }

    if (id === "@/lib/ai-calling") {
      return { verifyAICallingWebhookRequest: () => true };
    }

    if (id === "@/lib/bolna-events") {
      return {
        readBolnaCallId: (message) =>
          message.id || message.execution_id || message.call_id
            ? String(message.id || message.execution_id || message.call_id)
            : null,
      };
    }

    throw new Error(`Unexpected require ${id}`);
  }

  vm.runInNewContext(
    code,
    {
      exports: module.exports,
      module,
      require: requireStub,
      Date,
      JSON,
      Object,
      process,
      String,
    },
    { filename: sourcePath }
  );

  return module.exports;
}

function createState() {
  return {
    providerEvents: [],
    failedEvents: [],
    jobs: [],
    dispatches: [],
  };
}

function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

function createRequest(body) {
  return {
    json: async () => body,
    headers: {
      get: () => "Bearer secret",
    },
  };
}

test("Vapi webhook queues and immediately dispatches the call-result job", async () => {
  const state = createState();
  const route = loadWebhookRoute("src/app/api/webhooks/vapi/route.ts", state);

  const response = await route.POST(
    createRequest({
      message: {
        type: "end-of-call-report",
        endedReason: "assistant-ended-call",
        call: {
          id: "vapi_call_1",
          endedAt: "2026-05-27T10:00:00.000Z",
          metadata: {
            workspaceId: "workspace_1",
            leadId: "lead_1",
          },
        },
      },
    })
  );

  assert.equal(response.status, 200);
  assert.deepEqual(plain(await response.json()), {
    status: "queued",
    dispatch: {
      provider: "app_worker",
      dispatched: true,
      fallbackUsed: false,
      reason: null,
    },
  });
  assert.equal(state.jobs.length, 1);
  assert.equal(state.jobs[0].type, "PROCESS_VAPI_RESULT");
  assert.equal(state.dispatches.length, 1);
  assert.equal(state.dispatches[0].source, "vapi_webhook_call_result_immediate");
  assert.equal(state.dispatches[0].providerEventId, "provider_event_1");
});

test("Bolna webhook queues and immediately dispatches the call-result job", async () => {
  const state = createState();
  const route = loadWebhookRoute("src/app/api/webhooks/bolna/route.ts", state);

  const response = await route.POST(
    createRequest({
      id: "bolna_call_1",
      status: "completed",
      updated_at: "2026-05-27T10:00:00.000Z",
      user_data: {
        workspaceId: "workspace_1",
        leadId: "lead_1",
      },
    })
  );

  assert.equal(response.status, 200);
  assert.deepEqual(plain(await response.json()), {
    status: "queued",
    dispatch: {
      provider: "app_worker",
      dispatched: true,
      fallbackUsed: false,
      reason: null,
    },
  });
  assert.equal(state.jobs.length, 1);
  assert.equal(state.jobs[0].type, "PROCESS_AI_CALL_RESULT");
  assert.equal(state.jobs[0].payload.provider, "BOLNA");
  assert.equal(state.dispatches.length, 1);
  assert.equal(state.dispatches[0].source, "bolna_webhook_call_result_immediate");
  assert.equal(state.dispatches[0].providerEventId, "provider_event_1");
});

test("Bolna webhook accepts execution payloads with numeric id fields", async () => {
  const state = createState();
  const route = loadWebhookRoute("src/app/api/webhooks/bolna/route.ts", state);

  const response = await route.POST(
    createRequest({
      id: 7432382142914,
      status: "completed",
      updated_at: "2026-05-27T10:00:00.000Z",
      context_details: {
        workspaceId: "workspace_1",
        leadId: "lead_1",
      },
    })
  );

  assert.equal(response.status, 200);
  assert.equal(state.jobs.length, 1);
  assert.equal(state.jobs[0].type, "PROCESS_AI_CALL_RESULT");
  assert.equal(state.providerEvents[0].externalEventId, "7432382142914:completed:2026-05-27T10:00:00.000Z");
});
