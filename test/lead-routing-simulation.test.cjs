const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

const WORKSPACE_ID = "workspace_test";
const LEAD_ID = "lead_test";

function loadLeadRoutingHarness(seed = {}) {
  const state = createState(seed);
  const prisma = createPrismaStub(state);
  const sourcePath = path.join(
    __dirname,
    "..",
    "src",
    "lib",
    "services",
    "lead-routing.ts"
  );
  const source = fs.readFileSync(sourcePath, "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const module = { exports: {} };

  function customRequire(id) {
    if (id === "@/lib/db") {
      return { prisma };
    }
    if (id === "@/lib/automation/jobs") {
      return {
        enqueueAutomationJob: async (job) => {
          const saved = {
            id: `job_${state.jobs.length + 1}`,
            status: "PENDING",
            attempts: 0,
            ...job,
          };
          state.jobs.push(saved);
          return saved;
        },
        touchLeadAutomationState: async ({ workspaceId, leadId, status, patch }) => {
          const current = state.automationStates.get(leadId) || {
            workspaceId,
            leadId,
            status: "ACTIVE",
            handoffReason: null,
          };
          const next = {
            ...current,
            ...patch,
            workspaceId,
            leadId,
            status,
            handoffReason: patch?.handoffReason ?? current.handoffReason ?? null,
          };
          state.automationStates.set(leadId, next);
          return next;
        },
      };
    }
    if (id === "@/lib/automation/dispatch") {
      return {
        shouldDispatchAutomationJobNow: (job) =>
          job?.status === "PENDING" && job.runAt.getTime() <= Date.now(),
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
    if (id === "@/lib/automation/memory") {
      return {
        recordLeadTimelineEvent: async (event) => {
          state.timeline.push(event);
          return event;
        },
        refreshLeadMemory: async () => null,
      };
    }
    if (id === "@/lib/automation/outbound") {
      return {
        createOutboundMessageRecord: async (record) => {
          state.outboundMessages.push(record);
          return record;
        },
      };
    }
    if (id === "@/lib/consultants") {
      return {
        assignConsultantToLead: async ({ leadId, consultantId }) => {
          const lead = state.leads.get(leadId);
          const consultant = {
            id: consultantId || "consultant_auto",
            name: "Assigned Consultant",
            email: "consultant@example.com",
            phone: "+15550000000",
            title: "Consultant",
            bio: null,
            isActive: true,
          };
          if (lead) {
            lead.assignedConsultantId = consultant.id;
            lead.assignedConsultant = consultant;
          }
          return { consultant };
        },
      };
    }
    if (id === "@/lib/conversations") {
      return {
        getOrCreateActiveConversation: async ({ workspaceId, leadId, channel }) => {
          const existing = state.conversations
            .filter((conversation) =>
              conversation.workspaceId === workspaceId &&
              conversation.leadId === leadId &&
              conversation.channel === (channel || "WHATSAPP") &&
              conversation.isActive
            )
            .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())[0];
          if (existing) return existing;
          const saved = {
            id: `conversation_${state.conversations.length + 1}`,
            workspaceId,
            leadId,
            channel: channel || "WHATSAPP",
            isActive: true,
            isAiEnabled: true,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          state.conversations.push(saved);
          return saved;
        },
      };
    }
    if (id === "@/lib/logging") {
      return {
        createLogger: () => ({
          warn: () => undefined,
          error: () => undefined,
          info: () => undefined,
          startTimer: () => ({
            success: () => undefined,
            fail: () => undefined,
          }),
        }),
      };
    }
    if (id === "@/lib/real-estate/qualification-contract") {
      return {
        REAL_ESTATE_DATA_POINT_KEYS: [
          "budget",
          "timeline",
          "location",
          "propertyType",
          "purpose",
          "loanApproval",
        ],
        REAL_ESTATE_QUALIFICATION_METADATA_KEY: "realEstateQualification",
      };
    }
    if (id === "@/lib/whatsapp") {
      const client = {
        provider: "META",
        sendTextMessage: async (to, content) => {
          const id = `wa_text_${state.sentMessages.length + 1}`;
          state.sentMessages.push({ id, type: "text", to, content });
          return id;
        },
        sendTemplateMessage: async (to, templateName, language, components) => {
          const id = `wa_template_${state.sentMessages.length + 1}`;
          state.sentMessages.push({
            id,
            type: "template",
            to,
            templateName,
            language,
            components,
          });
          return id;
        },
      };
      return {
        createWhatsAppClient: () => client,
        createWhatsAppClientFromConfig: () => client,
      };
    }
    return require(id);
  }

  vm.runInNewContext(
    output.outputText,
    {
      exports: module.exports,
      module,
      require: customRequire,
      console,
      Date,
      Math,
      Number,
      String,
      Boolean,
      Array,
      Object,
      Set,
      Promise,
    },
    { filename: sourcePath }
  );

  return { api: module.exports, state };
}

function createState(seed) {
  const lead = {
    id: LEAD_ID,
    workspaceId: WORKSPACE_ID,
    whatsappPhone: "+15551234567",
    whatsappName: "Test Lead",
    name: "Test Lead",
    status: "NEW",
    score: 0,
    assignedConsultantId: null,
    assignedConsultant: null,
    ...(seed.lead || {}),
  };
  const conversation = {
    id: "conversation_test",
    workspaceId: WORKSPACE_ID,
    leadId: lead.id,
    channel: "WHATSAPP",
    isActive: true,
    isAiEnabled: true,
    updatedAt: new Date("2026-05-20T10:00:00.000Z"),
    ...(seed.conversation || {}),
  };

  return {
    leads: new Map([[lead.id, lead]]),
    conversations: [conversation],
    messages: seed.messages ? [...seed.messages] : [],
    automationStates: new Map(
      seed.automationState
        ? [[lead.id, { workspaceId: WORKSPACE_ID, leadId: lead.id, ...seed.automationState }]]
        : []
    ),
    bookings: seed.bookings ? [...seed.bookings] : [],
    callLogs: seed.callLogs ? [...seed.callLogs] : [],
    jobs: seed.jobs ? [...seed.jobs] : [],
    dispatches: [],
    outboundMessages: [],
    sentMessages: [],
    timeline: [],
    whatsappConfig: {
      workspaceId: WORKSPACE_ID,
      isActive: true,
      accessToken: "test-token",
      phoneNumberId: "test-phone-number-id",
      ...(seed.whatsappConfig || {}),
    },
  };
}

function createPrismaStub(state) {
  return {
    lead: {
      findFirst: async ({ where }) => buildLeadSnapshot(state, where),
    },
    message: {
      findFirst: async ({ where }) => {
        const matches = state.messages
          .filter((message) => message.role === where.role)
          .filter((message) => {
            const conversation = state.conversations.find(
              (item) => item.id === message.conversationId
            );
            return (
              conversation?.workspaceId === where.conversation.workspaceId &&
              conversation?.leadId === where.conversation.leadId
            );
          })
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        return matches[0] ? { createdAt: matches[0].createdAt } : null;
      },
      create: async ({ data }) => {
        const saved = {
          id: `message_${state.messages.length + 1}`,
          createdAt: new Date(),
          metadata: null,
          ...data,
        };
        state.messages.push(saved);
        return saved;
      },
    },
    conversation: {
      findFirst: async ({ where }) => {
        const matches = state.conversations
          .filter((conversation) => {
            if (where.workspaceId && conversation.workspaceId !== where.workspaceId) {
              return false;
            }
            if (where.leadId && conversation.leadId !== where.leadId) {
              return false;
            }
            if (where.channel && conversation.channel !== where.channel) {
              return false;
            }
            if (where.isActive !== undefined && conversation.isActive !== where.isActive) {
              return false;
            }
            return true;
          })
          .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
        return matches[0] || null;
      },
      upsert: async ({ where, create, update }) => {
        const existing = state.conversations.find(
          (conversation) => conversation.id === where.id
        );
        if (existing) {
          Object.assign(existing, update);
          return existing;
        }
        const saved = {
          id: create.id || `conversation_${state.conversations.length + 1}`,
          updatedAt: new Date(),
          isActive: true,
          isAiEnabled: true,
          ...create,
        };
        state.conversations.push(saved);
        return saved;
      },
      create: async ({ data }) => {
        const saved = {
          id: `conversation_${state.conversations.length + 1}`,
          updatedAt: new Date(),
          isActive: true,
          isAiEnabled: true,
          ...data,
        };
        state.conversations.push(saved);
        return saved;
      },
    },
    leadAutomationState: {
      findFirst: async ({ where }) => state.automationStates.get(where.leadId) || null,
    },
    booking: {
      findFirst: async ({ where }) =>
        state.bookings.find(
          (booking) =>
            booking.workspaceId === where.workspaceId &&
            booking.leadId === where.leadId &&
            booking.status === where.status &&
            booking.startTime >= where.startTime.gte
        ) || null,
    },
    automationJob: {
      findUnique: async ({ where }) =>
        state.jobs.find((job) => job.dedupeKey === where.dedupeKey) || null,
      update: async ({ where, data }) => {
        const job = state.jobs.find((item) => item.id === where.id);
        if (!job) {
          throw new Error(`Job not found: ${where.id}`);
        }
        Object.assign(job, data);
        return job;
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        for (const job of state.jobs) {
          const sameLead = job.workspaceId === where.workspaceId && job.leadId === where.leadId;
          const pending = job.status === where.status;
          const matchingType = where.type.in.includes(job.type);
          const matchingSource = job.payload?.source === where.payload.path && false;
          const sourceMatches = job.payload?.source === where.payload.equals;
          if (sameLead && pending && matchingType && (sourceMatches || matchingSource)) {
            Object.assign(job, data);
            count += 1;
          }
        }
        return { count };
      },
    },
    whatsAppConfig: {
      findFirst: async ({ where }) =>
        where.workspaceId === state.whatsappConfig.workspaceId &&
        where.isActive === state.whatsappConfig.isActive
          ? state.whatsappConfig
          : null,
    },
  };
}

function buildLeadSnapshot(state, where) {
  const lead = state.leads.get(where.id);
  if (!lead || lead.workspaceId !== where.workspaceId) {
    return null;
  }

  const callLogs = state.callLogs
    .filter((call) => call.leadId === lead.id)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 3)
    .map((call) => ({
      id: call.id,
      status: call.status,
      outcome: call.outcome || null,
      createdAt: call.createdAt,
      endedAt: call.endedAt || null,
    }));

  return {
    ...lead,
    callLogs,
  };
}

test("form submission schedules template WhatsApp retouch before AI call", async () => {
  const now = new Date("2026-05-20T10:00:00.000Z");
  const { api, state } = loadLeadRoutingHarness({
    lead: { status: "NEW", score: 15 },
  });

  const result = await api.evaluateAndApplyLeadRouting({
    workspaceId: WORKSPACE_ID,
    leadId: LEAD_ID,
    trigger: "FORM_SUBMISSION",
    referenceTime: now,
    whatsAppFollowUp: {
      templateName: "lead_retouch",
      templateLanguage: "en",
      templateComponents: [],
      content: "Still interested?",
    },
  });

  assert.equal(result.action, "scheduled_form_whatsapp_then_ai_call");
  assert.equal(state.jobs.length, 2);
  assert.equal(state.jobs[0].type, "SEND_WHATSAPP_MESSAGE");
  assert.equal(state.jobs[0].payload.templateName, "lead_retouch");
  assert.equal(state.jobs[1].type, "START_AI_CALL");
  assert.equal(state.jobs[1].payload.reason, "form_submission_no_whatsapp_engagement");
  assert.equal(state.automationStates.get(LEAD_ID).status, "WAITING_FOR_REPLY");

  const sendResult = await api.sendDeterministicWhatsAppMessage(state.jobs[0].payload);
  assert.equal(sendResult.sent, true);
  assert.equal(sendResult.sendMode, "DETERMINISTIC_TEMPLATE");
  assert.equal(state.sentMessages[0].type, "template");
});

test("cold WhatsApp inbound schedules one WhatsApp retouch and one AI call", async () => {
  const now = new Date("2026-05-20T10:00:00.000Z");
  const { api, state } = loadLeadRoutingHarness({
    lead: { status: "NEW", score: 25 },
    messages: [
      {
        id: "msg_1",
        conversationId: "conversation_test",
        role: "USER",
        content: "I am looking for a 2 BHK",
        createdAt: now,
      },
    ],
  });

  const result = await api.evaluateAndApplyLeadRouting({
    workspaceId: WORKSPACE_ID,
    leadId: LEAD_ID,
    trigger: "WHATSAPP_INBOUND",
    referenceTime: now,
  });

  assert.equal(result.action, "scheduled_whatsapp_then_ai_call");
  assert.deepEqual(
    state.jobs.map((job) => job.type),
    ["SEND_WHATSAPP_MESSAGE", "START_AI_CALL"]
  );
  assert.equal(state.jobs[1].payload.force, false);
});

test("WhatsApp inbound respects Priya call block", async () => {
  const now = new Date("2026-05-20T10:00:00.000Z");
  const { api, state } = loadLeadRoutingHarness({
    lead: {
      status: "NEW",
      score: 25,
      metadata: {
        realEstateQualification: {
          shouldTriggerCall: false,
          missingDataPoints: ["budget", "timeline"],
          askedFor: ["budget"],
          summary: "Lead needs budget and timeline before calling.",
          consultantNextBestAction: "Collect budget first.",
        },
      },
    },
    messages: [
      {
        id: "msg_1",
        conversationId: "conversation_test",
        role: "USER",
        content: "I am looking for a 2 BHK",
        createdAt: now,
      },
    ],
  });

  const result = await api.evaluateAndApplyLeadRouting({
    workspaceId: WORKSPACE_ID,
    leadId: LEAD_ID,
    trigger: "WHATSAPP_INBOUND",
    referenceTime: now,
  });

  assert.equal(result.action, "scheduled_whatsapp_follow_up");
  assert.equal(result.callRunAt, null);
  assert.deepEqual(
    state.jobs.map((job) => job.type),
    ["SEND_WHATSAPP_MESSAGE"]
  );
  assert.match(state.jobs[0].payload.content, /budget/);
  assert.equal(
    state.automationStates.get(LEAD_ID).lastAiDecision.qualification
      .shouldTriggerCall,
    false
  );
});

test("WhatsApp inbound with missing data schedules follow-up before AI call", async () => {
  const now = new Date("2026-05-20T10:00:00.000Z");
  const { api, state } = loadLeadRoutingHarness({
    lead: {
      status: "NEW",
      score: 35,
      metadata: {
        realEstateQualification: {
          shouldTriggerCall: true,
          missingDataPoints: ["budget", "loanApproval"],
          askedFor: ["budget", "loanApproval"],
        },
      },
    },
    messages: [
      {
        id: "msg_1",
        conversationId: "conversation_test",
        role: "USER",
        content: "Looking for a flat",
        createdAt: now,
      },
    ],
  });

  const result = await api.evaluateAndApplyLeadRouting({
    workspaceId: WORKSPACE_ID,
    leadId: LEAD_ID,
    trigger: "WHATSAPP_INBOUND",
    referenceTime: now,
  });

  assert.equal(result.action, "scheduled_whatsapp_then_ai_call");
  assert.equal(result.followUpRunAt.toISOString(), "2026-05-20T10:30:00.000Z");
  assert.equal(result.callRunAt.toISOString(), "2026-05-20T12:00:00.000Z");
  assert.deepEqual(
    state.jobs.map((job) => job.type),
    ["SEND_WHATSAPP_MESSAGE", "START_AI_CALL"]
  );
  assert.equal(
    state.jobs[1].payload.requiresNoInboundAfter,
    "2026-05-20T10:30:00.000Z"
  );
  assert.deepEqual(Array.from(state.jobs[1].payload.missingDataPoints), [
    "budget",
    "loanApproval",
  ]);
  assert.deepEqual(Array.from(state.jobs[1].payload.askedFor), [
    "budget",
    "loanApproval",
  ]);
});

test("post-reply routing recovery replays routing without duplicate follow-up or call jobs", async () => {
  const now = new Date("2026-05-20T10:00:00.000Z");
  const { api, state } = loadLeadRoutingHarness({
    lead: {
      status: "NEW",
      score: 35,
      metadata: {
        realEstateQualification: {
          shouldTriggerCall: true,
          missingDataPoints: ["budget", "loanApproval"],
          askedFor: ["budget", "loanApproval"],
        },
      },
    },
    messages: [
      {
        id: "msg_1",
        conversationId: "conversation_test",
        role: "USER",
        content: "Looking for a flat",
        createdAt: now,
      },
    ],
  });

  const recoveryJob = await api.enqueueLeadRoutingEvaluationJob({
    workspaceId: WORKSPACE_ID,
    leadId: LEAD_ID,
    trigger: "WHATSAPP_INBOUND",
    referenceTime: now,
    reason: "post_reply_routing_timeout_recovery",
  });
  const duplicateRecoveryJob = await api.enqueueLeadRoutingEvaluationJob({
    workspaceId: WORKSPACE_ID,
    leadId: LEAD_ID,
    trigger: "WHATSAPP_INBOUND",
    referenceTime: now,
    reason: "post_reply_routing_timeout_recovery",
  });

  assert.equal(recoveryJob.id, duplicateRecoveryJob.id);
  assert.equal(
    state.jobs.filter((job) => job.type === "APPLY_LEAD_ROUTING").length,
    1
  );

  await api.processLeadRoutingEvaluationJob(recoveryJob.payload);
  await api.processLeadRoutingEvaluationJob(recoveryJob.payload);

  const followUpJobs = state.jobs.filter(
    (job) => job.type === "SEND_WHATSAPP_MESSAGE"
  );
  const callJobs = state.jobs.filter((job) => job.type === "START_AI_CALL");

  assert.equal(followUpJobs.length, 1);
  assert.equal(callJobs.length, 1);
  assert.equal(followUpJobs[0].status, "PENDING");
  assert.equal(callJobs[0].status, "PENDING");
});

test("hot WhatsApp inbound goes directly to priority forced AI callback", async () => {
  const now = new Date("2026-05-20T10:00:00.000Z");
  const { api, state } = loadLeadRoutingHarness({
    lead: { status: "QUALIFIED", score: 85 },
  });

  const result = await api.evaluateAndApplyLeadRouting({
    workspaceId: WORKSPACE_ID,
    leadId: LEAD_ID,
    trigger: "WHATSAPP_INBOUND",
    referenceTime: now,
  });

  assert.equal(result.action, "scheduled_priority_ai_call");
  assert.equal(state.jobs.length, 1);
  assert.equal(state.jobs[0].type, "START_AI_CALL");
  assert.equal(state.jobs[0].payload.force, true);
  assert.equal(state.automationStates.get(LEAD_ID).status, "WAITING_FOR_CALL_RESULT");
});

test("qualified no-answer call result retries instead of stopping at handoff", async () => {
  const now = new Date("2026-05-20T10:00:00.000Z");
  const { api, state } = loadLeadRoutingHarness({
    lead: { status: "QUALIFIED", score: 85 },
    callLogs: [
      {
        id: "call_1",
        leadId: LEAD_ID,
        status: "NO_ANSWER",
        outcome: null,
        createdAt: now,
      },
    ],
  });

  const result = await api.evaluateAndApplyLeadRouting({
    workspaceId: WORKSPACE_ID,
    leadId: LEAD_ID,
    trigger: "AI_CALL_COMPLETED",
    referenceTime: now,
  });

  assert.equal(result.action, "scheduled_ai_call_retry");
  assert.equal(state.jobs.length, 1);
  assert.equal(state.jobs[0].type, "START_AI_CALL");
  assert.equal(state.jobs[0].payload.reason, "no_answer_retry");
  assert.equal(state.jobs[0].payload.force, true);
  assert.equal(state.automationStates.get(LEAD_ID).status, "WAITING_FOR_CALL_RESULT");
});

test("scheduled forced call is blocked when a future booking already exists", async () => {
  const now = new Date("2026-05-20T10:00:00.000Z");
  const { api } = loadLeadRoutingHarness({
    lead: { status: "QUALIFIED", score: 85 },
    bookings: [
      {
        id: "booking_1",
        workspaceId: WORKSPACE_ID,
        leadId: LEAD_ID,
        status: "CONFIRMED",
        startTime: new Date("2026-06-25T10:00:00.000Z"),
      },
    ],
  });

  const result = await api.shouldStartScheduledAICall({
    source: "deterministic-lead-routing",
    workspaceId: WORKSPACE_ID,
    leadId: LEAD_ID,
    callAttempt: 1,
    force: true,
    requiresNoInboundAfter: now.toISOString(),
  });

  assert.equal(result.shouldStart, false);
  assert.equal(result.reason, "lead_already_resolved");
});

test("scheduled AI call guard blocks Priya call block payload", async () => {
  const now = new Date("2026-05-20T10:00:00.000Z");
  const { api } = loadLeadRoutingHarness({
    lead: { status: "NEW", score: 25 },
  });

  const result = await api.shouldStartScheduledAICall({
    source: "deterministic-lead-routing",
    workspaceId: WORKSPACE_ID,
    leadId: LEAD_ID,
    callAttempt: 1,
    shouldTriggerCall: false,
    requiresNoInboundAfter: now.toISOString(),
  });

  assert.equal(result.shouldStart, false);
  assert.equal(result.reason, "routing_decision_disallowed_call");
});
