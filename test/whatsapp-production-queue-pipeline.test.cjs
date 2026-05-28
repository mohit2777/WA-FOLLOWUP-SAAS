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

  return { sourcePath, source, code: output.outputText };
}

function createLoggerStub() {
  const logger = {
    child: () => logger,
    debug: () => undefined,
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

function createPipelineState() {
  return {
    workspaceId: "workspace_prod_path",
    phoneNumberId: "phone_number_id_1",
    contactPhone: "919999999999",
    contactName: "Test Lead",
    inboundMessageId: "wamid.prod_path_1",
    lead: null,
    conversation: {
      id: "conversation_prod_path",
      workspaceId: "workspace_prod_path",
      leadId: "lead_prod_path",
      channel: "WHATSAPP",
      isActive: true,
      isAiEnabled: true,
      updatedAt: new Date("2026-05-24T10:00:00.000Z"),
    },
    messages: [],
    queuedJobs: [],
    queuedTraces: [],
    attachedTraceJobs: [],
    readReceiptCalls: [],
    queueKicks: [],
    dispatches: [],
    afterTasks: [],
    dispatchShouldFail: false,
    automationDispatchProvider: "app_worker",
    hasCronSecret: true,
    timelineEvents: [],
    automationStates: [],
    supersededRequests: [],
    providerEventsProcessed: [],
    providerEventsFailed: [],
    runningTraces: [],
    traceProgress: [],
    agentCalls: [],
  };
}

function createWebhookPrismaStub(state) {
  return {
    whatsAppConfig: {
      findFirst: async () => ({
        id: "wa_config_1",
        workspaceId: state.workspaceId,
        phoneNumberId: state.phoneNumberId,
        accessToken: "wa_access_token",
        webhookSecret: "webhook_secret",
        isActive: true,
        workspace: { id: state.workspaceId, name: "Production Path Workspace" },
      }),
    },
    lead: {
      findUnique: async () => state.lead,
      create: async ({ data }) => {
        state.lead = {
          id: "lead_prod_path",
          ...data,
        };
        state.conversation.leadId = state.lead.id;
        return state.lead;
      },
    },
    message: {
      findUnique: async () => null,
      create: async ({ data }) => {
        const saved = {
          id: `message_${state.messages.length + 1}`,
          createdAt: new Date("2026-05-24T10:00:01.000Z"),
          ...data,
        };
        state.messages.push(saved);
        return saved;
      },
    },
    conversation: {
      update: async ({ data }) => {
        state.conversation = { ...state.conversation, ...data };
        return state.conversation;
      },
    },
  };
}

function loadWebhookRoute(state) {
  const { sourcePath, code } = transpile("src/app/api/webhooks/whatsapp/route.ts");
  const module = { exports: {} };
  const logger = createLoggerStub();
  const prisma = createWebhookPrismaStub(state);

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

      return {
        NextResponse: MockNextResponse,
        after: (callback) => {
          state.afterTasks.push(callback);
        },
      };
    }

    if (id === "@/lib/conversations") {
      return {
        getOrCreateActiveConversation: async () => state.conversation,
      };
    }

    if (id === "@/lib/db") {
      return { prisma };
    }

    if (id === "@/lib/ai/turn-trace") {
      return {
        AGENT_TRACE_IDS: { WHATSAPP_QUALIFICATION: "whatsapp_qualification" },
        attachAutomationJobToTrace: async (traceId, jobId) => {
          state.attachedTraceJobs.push({ traceId, jobId });
        },
        recordAgentTurnTraceDiagnostics: async () => undefined,
        recordAgentTurnTraceFailed: async () => undefined,
        upsertQueuedAgentTurnTrace: async (input) => {
          const trace = { id: `trace_${state.queuedTraces.length + 1}`, ...input };
          state.queuedTraces.push(trace);
          return trace;
        },
      };
    }

    if (id === "@/lib/logging") {
      return {
        createCorrelationId: (prefix) => `${prefix}_test`,
        createLogger: () => logger,
      };
    }

    if (id === "@/lib/whatsapp") {
      return {
        createWhatsAppClient: () => ({
          markAsRead: async (messageId) => {
            state.readReceiptCalls.push({ messageId });
          },
        }),
        WhatsAppClient: {
          parseWebhook: () => [
            {
              phoneNumberId: state.phoneNumberId,
              contactName: state.contactName,
              contactPhone: state.contactPhone,
              message: {
                id: state.inboundMessageId,
                from: state.contactPhone,
                type: "text",
                text: { body: "Hello, I need a 3BHK in Hyderabad" },
              },
            },
          ],
          verifyWebhookSignature: () => true,
        },
      };
    }

    if (id === "@/lib/whatsapp-inbound") {
      return {
        normalizeInboundWhatsAppMessage: () => ({
          displayText: "Hello, I need a 3BHK in Hyderabad",
          aiText: "Hello, I need a 3BHK in Hyderabad",
          messageType: "text",
          metadata: null,
          shouldDispatchToAi: true,
          aiProcessingMode: "text",
        }),
      };
    }

    if (id === "@/lib/services/sequences") {
      return {
        cancelSequencesOnReply: async () => 0,
      };
    }

    if (id === "@/lib/automation/jobs") {
      return {
        enqueueAutomationJob: async (input) => {
          const job = {
            id: `job_${state.queuedJobs.length + 1}`,
            status: "PENDING",
            attempts: 0,
            maxAttempts: input.maxAttempts || 6,
            leaseExpiresAt: null,
            createdAt: new Date("2026-05-24T10:00:02.000Z"),
            ...input,
          };
          state.queuedJobs.push(job);
          return job;
        },
        markProviderEventFailed: async (id, error) => {
          state.providerEventsFailed.push({ id, error });
        },
        markProviderEventProcessed: async (id) => {
          state.providerEventsProcessed.push(id);
        },
        recordProviderEvent: async () => ({
          duplicate: false,
          event: { id: "provider_event_1" },
        }),
        supersedePendingInboundMessageJobsForLead: async (input) => {
          state.supersededRequests.push(input);
          return { supersededCount: 0 };
        },
        touchLeadAutomationState: async (input) => {
          state.automationStates.push(input);
          return input;
        },
      };
    }

    if (id === "@/lib/automation/dispatch") {
      return {
        dispatchAutomationJobsAfterResponse: async (input) => {
          state.dispatches.push(input);
          if (state.dispatchShouldFail) {
            return {
              selectedProvider: state.automationDispatchProvider,
              provider: "none",
              dispatched: false,
              fallbackUsed: false,
              reason: "after_response_schedule_failed",
              jobCount: input.jobs.length,
              dispatchedJobIds: [],
              skippedJobIds: [],
              attemptedAt: "2026-05-24T10:00:03.000Z",
            };
          }
          input.schedule(async () => {
            await input.run(input.jobs.map((item) => item.job.id));
          });
          return {
            selectedProvider: state.automationDispatchProvider,
            provider: state.automationDispatchProvider,
            dispatched: true,
            fallbackUsed: false,
            reason: null,
            jobCount: input.jobs.length,
            dispatchedJobIds: input.jobs.map((item) => item.job.id),
            skippedJobIds: [],
            attemptedAt: "2026-05-24T10:00:03.000Z",
          };
        },
      };
    }

    if (id === "@/lib/automation/queue-kick") {
      return {
        kickAutomationQueueProcessing: async (input) => {
          state.queueKicks.push(input);
          return true;
        },
      };
    }

    if (id === "@/lib/automation/whatsapp-queue-policy") {
      return {
        getAutomationDispatchProvider: () => state.automationDispatchProvider,
        hasAutomationQueueDispatchSecret: () => state.hasCronSecret,
      };
    }

    if (id === "@/lib/automation/outbound") {
      return { updateOutboundMessageStatus: async () => undefined };
    }

    if (id === "@/lib/automation/memory") {
      return {
        recordLeadTimelineEvent: async (event) => {
          state.timelineEvents.push(event);
          return event;
        },
        refreshLeadMemory: async () => undefined,
      };
    }

    if (id === "@/lib/production-schema-repair") {
      return { ensureWhatsAppTokenRenewalSchema: async () => undefined };
    }

    if (id === "@/lib/rate-limit") {
      return { RATE_LIMITS: { webhook: {} } };
    }

    if (id === "@/lib/request-security") {
      return { enforceRateLimit: async () => null };
    }

    throw new Error(`Unexpected webhook require: ${id}`);
  }

  vm.runInNewContext(
    code,
    {
      exports: module.exports,
      module,
      require: requireStub,
      AbortSignal,
      Date,
      Error,
      JSON,
      Math,
      Number,
      Object,
      Promise,
      Set,
      String,
      fetch: async (url, init) => {
        state.readReceiptCalls.push({
          url: String(url),
          body: JSON.parse(String(init.body)),
        });
        return { ok: true, text: async () => "" };
      },
      setTimeout,
    },
    { filename: sourcePath }
  );

  return module.exports;
}

function loadAutomationProcess(state) {
  const { sourcePath, code } = transpile("src/lib/automation/process.ts");
  const module = { exports: {} };
  const logger = createLoggerStub();

  function requireStub(id) {
    if (id === "@/lib/automation/jobs") {
      return {
        isInboundMessageJobSuperseded: async () => false,
        markInboundMessageJobSuperseded: async () => undefined,
        markProviderEventFailed: async (eventId, error) => {
          state.providerEventsFailed.push({ id: eventId, error });
        },
        markProviderEventProcessed: async (eventId) => {
          state.providerEventsProcessed.push(eventId);
        },
      };
    }

    if (id === "@/lib/ai/turn-trace") {
      return {
        markAgentTurnTraceRunning: async (input) => {
          state.runningTraces.push(input);
        },
        recordAgentTurnTraceProgress: async (input) => {
          state.traceProgress.push(input);
          return true;
        },
      };
    }

    if (id === "@/lib/logging") {
      return { createLogger: () => logger };
    }

    if (id === "@/lib/automation/memory") {
      return { refreshLeadMemory: async () => undefined };
    }

    if (id === "@/lib/services/booking") {
      return {
        bookLeadUsingCalendar: async () => undefined,
      };
    }

    if (id === "@/lib/services/sequences") {
      return {
        executeSequenceNode: async () => undefined,
      };
    }

    if (id === "@/lib/services/whatsapp-agent") {
      return {
        handleIncomingMessage: async (payload) => {
          state.agentCalls.push(payload);
          return {
            qualification: {
              status: "NEEDS_MORE_INFO",
              nextAction: "ASK_MORE",
              suggestedResponse: "What budget range should I keep in mind?",
            },
            executedTools: [],
          };
        },
      };
    }

    if (id === "@/lib/services/whatsapp-post-reply-maintenance") {
      return {
        processWhatsAppPostReplyMaintenanceJob: async (payload) => ({
          processed: true,
          payload,
        }),
      };
    }

    if (id === "@/lib/services/crm-sync") {
      return {
        syncLeadToCrm: async () => undefined,
      };
    }

    if (id === "@/lib/services/vapi-calls") {
      return {
        triggerAICall: async () => undefined,
      };
    }

    if (id === "@/lib/bolna-events") {
      return { processBolnaServerMessage: async () => undefined };
    }

    if (id === "@/lib/vapi-events") {
      return { processVapiServerMessage: async () => undefined };
    }

    if (id === "@/lib/whatsapp-templates") {
      return { syncTemplateStatus: async () => undefined };
    }

    if (id === "@/lib/services/lead-routing") {
      return {
        processLeadRoutingEvaluationJob: async () => undefined,
        sendDeterministicWhatsAppMessage: async () => undefined,
        shouldStartScheduledAICall: async () => ({ shouldStart: false }),
      };
    }

    throw new Error(`Unexpected process require: ${id}`);
  }

  vm.runInNewContext(
    code,
    {
      exports: module.exports,
      module,
      require: requireStub,
      Date,
      Error,
      JSON,
      Math,
      Object,
      Promise,
      String,
    },
    { filename: sourcePath }
  );

  return module.exports;
}

function createWebhookRequest(body) {
  return {
    text: async () => JSON.stringify(body),
    headers: {
      get: (name) =>
        name.toLowerCase() === "x-hub-signature-256" ? "sha256=test" : null,
    },
  };
}

test("production WhatsApp path queues from webhook and worker invokes Priya job", async () => {
  const state = createPipelineState();
  const webhookRoute = loadWebhookRoute(state);
  const automationProcess = loadAutomationProcess(state);

  const response = await webhookRoute.POST(
    createWebhookRequest({
      object: "whatsapp_business_account",
      entry: [
        {
          changes: [
            {
              field: "messages",
              value: {
                metadata: { phone_number_id: state.phoneNumberId },
                messages: [
                  {
                    id: state.inboundMessageId,
                    from: state.contactPhone,
                    type: "text",
                    text: { body: "Hello, I need a 3BHK in Hyderabad" },
                  },
                ],
                contacts: [
                  {
                    wa_id: state.contactPhone,
                    profile: { name: state.contactName },
                  },
                ],
              },
            },
          ],
        },
      ],
    })
  );

  assert.equal(response.status, 200);
  const responseBody = await response.json();
  assert.equal(responseBody.status, "ok");

  assert.equal(
    state.readReceiptCalls.length,
    1,
    "webhook marks the inbound message read only after it has durably accepted the message"
  );
  assert.equal(state.readReceiptCalls[0].messageId, state.inboundMessageId);

  assert.equal(state.messages.length, 1);
  assert.equal(state.messages[0].role, "USER");
  assert.equal(state.messages[0].whatsappMsgId, state.inboundMessageId);

  assert.equal(state.queuedJobs.length, 1);
  const job = state.queuedJobs[0];
  assert.equal(job.type, "PROCESS_INBOUND_MESSAGE");
  assert.equal(job.workspaceId, state.workspaceId);
  assert.equal(job.leadId, "lead_prod_path");
  assert.equal(job.payload.conversationId, state.conversation.id);
  assert.equal(job.payload.providerEventId, "provider_event_1");
  assert.equal(job.payload.inboundExternalMessageId, state.inboundMessageId);
  assert.equal(job.dedupeKey, `whatsapp-inbound:${state.inboundMessageId}`);

  assert.equal(state.dispatches.length, 1);
  assert.equal(state.dispatches[0].source, "whatsapp_webhook_after_response");
  assert.equal(state.dispatches[0].jobs[0].job.id, "job_1");
  assert.equal(state.afterTasks.length, 1);

  await state.afterTasks[0]();
  assert.equal(
    JSON.stringify(state.queueKicks),
    JSON.stringify([
      {
        jobIds: ["job_1"],
        limit: 1,
        source: "whatsapp_deferred_app_worker",
        timeoutMs: 5000,
        deferProcessing: true,
      },
    ])
  );

  assert.equal(
    state.providerEventsProcessed.includes("provider_event_1"),
    false,
    "provider event must stay pending until worker finishes the AI job"
  );

  await automationProcess.processAutomationJob(job);

  assert.equal(state.runningTraces.length, 1);
  assert.deepEqual(
    state.traceProgress.map((entry) => entry.stage),
    [
      "worker_received",
      "worker_invoking_whatsapp_agent",
      "worker_completed_whatsapp_agent",
    ]
  );
  assert.equal(state.agentCalls.length, 1);
  assert.deepEqual(state.agentCalls[0], job.payload);
  assert.deepEqual(state.providerEventsProcessed, ["provider_event_1"]);
  assert.equal(state.providerEventsFailed.length, 0);
});

test("WhatsApp webhook source does not import or call the AI agent inline", () => {
  const { source } = transpile("src/app/api/webhooks/whatsapp/route.ts");

  assert.doesNotMatch(source, /handleIncomingMessage/);
  assert.doesNotMatch(source, /processAutomationJobsByIds/);
  assert.doesNotMatch(source, /typing_indicator/);
  assert.doesNotMatch(source, /markInboundMessageAsReadSafely/);
  assert.doesNotMatch(source, /markAsReadSucceeded/);
  assert.match(source, /inboundAcceptedMarkedRead/);
  assert.match(source, /inboundReceiptDeferred/);
  assert.match(source, /enqueueAutomationJob/);
  assert.match(source, /dispatchAutomationJobsAfterResponse/);
  assert.match(source, /after\(callback\)/);
  assert.match(source, /kickAutomationQueueProcessing/);
  assert.match(source, /deferProcessing:\s*true/);
});

test("WhatsApp webhook dispatches queued AI jobs through the app worker boundary", async () => {
  const state = createPipelineState();
  const webhookRoute = loadWebhookRoute(state);

  const response = await webhookRoute.POST(
    createWebhookRequest({
      object: "whatsapp_business_account",
      entry: [
        {
          changes: [
            {
              field: "messages",
              value: {
                metadata: { phone_number_id: state.phoneNumberId },
                messages: [
                  {
                    id: state.inboundMessageId,
                    from: state.contactPhone,
                    type: "text",
                    text: { body: "Hello, I need a 3BHK in Hyderabad" },
                  },
                ],
                contacts: [
                  {
                    wa_id: state.contactPhone,
                    profile: { name: state.contactName },
                  },
                ],
              },
            },
          ],
        },
      ],
    })
  );

  assert.equal(response.status, 200);
  assert.equal(state.queuedJobs.length, 1);
  assert.equal(state.queueKicks.length, 0);
  assert.equal(state.dispatches.length, 1);
  assert.equal(state.dispatches[0].source, "whatsapp_webhook_after_response");
  assert.equal(state.afterTasks.length, 1);
  const dispatchedJob = state.dispatches[0].jobs[0];
  assert.equal(dispatchedJob.job.id, "job_1");
  assert.equal(dispatchedJob.job.workspaceId, state.workspaceId);
  assert.equal(dispatchedJob.job.leadId, "lead_prod_path");
  assert.equal(dispatchedJob.job.type, "PROCESS_INBOUND_MESSAGE");
  assert.equal(dispatchedJob.traceId, "trace_1");
  assert.equal(dispatchedJob.providerEventId, "provider_event_1");
  assert.equal(dispatchedJob.inboundExternalMessageId, state.inboundMessageId);
  await state.afterTasks[0]();
  assert.equal(state.queueKicks.length, 1);
  assert.equal(state.queueKicks[0].deferProcessing, true);
});

test("WhatsApp webhook returns ok after durable queueing even when after-response scheduling fails", async () => {
  const state = createPipelineState();
  state.dispatchShouldFail = true;
  const webhookRoute = loadWebhookRoute(state);

  const response = await webhookRoute.POST(
    createWebhookRequest({
      object: "whatsapp_business_account",
      entry: [
        {
          changes: [
            {
              field: "messages",
              value: {
                metadata: { phone_number_id: state.phoneNumberId },
                messages: [
                  {
                    id: state.inboundMessageId,
                    from: state.contactPhone,
                    type: "text",
                    text: { body: "Hello, I need a 3BHK in Hyderabad" },
                  },
                ],
                contacts: [
                  {
                    wa_id: state.contactPhone,
                    profile: { name: state.contactName },
                  },
                ],
              },
            },
          ],
        },
      ],
    })
  );

  assert.equal(response.status, 200);
  assert.equal((await response.json()).status, "ok");
  assert.equal(state.queuedJobs.length, 1);
  assert.equal(state.dispatches.length, 1);
  assert.equal(
    state.providerEventsProcessed.includes("provider_event_1"),
    false,
    "provider event remains pending for the worker or recovery path"
  );
});
