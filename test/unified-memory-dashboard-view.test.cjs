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
      JSON,
      Math,
      Number,
      Object,
      String,
    },
    { filename: sourcePath }
  );

  return module.exports;
}

test("memory dashboard view wraps existing interaction memory without creating a second writer", async () => {
  const calls = [];
  const dashboardMemory = loadModule("src/lib/lead-memory-dashboard-view.ts", {
    "@/lib/ai/priya-memory": {
      buildPriyaMemorySessionKeyFromEnv: (input) => {
        calls.push(input);
        return `wa:${input.workspaceId}:hashed`;
      },
    },
    "@/lib/db": {
      prisma: {
        leadTimelineEvent: {
          findFirst: async () => null,
        },
      },
    },
    "@/lib/lead-memory-health": {
      MEMORY_FAILURE_SOURCES: ["MEMORY_REFRESH_FAILED", "MEMORY_REBUILD_FAILED"],
      MEMORY_REBUILD_SOURCE: "MEMORY_REBUILD",
      MEMORY_REBUILD_FAILED_SOURCE: "MEMORY_REBUILD_FAILED",
      MEMORY_REFRESH_FAILED_SOURCE: "MEMORY_REFRESH_FAILED",
    },
    "@/lib/lead-interaction-memory": {
      getLeadInteractionMemory: async (input) => ({
        lead: {
          id: input.leadId,
          name: "Lead",
          phone: "+919876543210",
          status: "INTERESTED",
          score: 61,
          assignedConsultant: null,
        },
        totals: {
          messageCount: 3,
          outboundMessageCount: 1,
          callCount: 1,
          bookingCount: 0,
        },
        durableMemory: {
          summary: "Lead wants a 3BHK near Kokapet.",
          latestUserIntent: "Asked for available 3BHK options.",
          relationshipStage: "warm",
          nextBestAction: "share shortlisted projects",
          lastInboundAt: "2026-05-27T08:00:00.000Z",
          lastOutboundAt: "2026-05-27T08:05:00.000Z",
          lastCallAt: null,
          lastCallOutcome: null,
          lastChannel: "WHATSAPP",
          lastInteractionAt: "2026-05-27T08:05:00.000Z",
          updatedAt: "2026-05-27T08:06:00.000Z",
          openQuestions: ["preferred possession date"],
          extractedFacts: {
            budget: "1.5Cr",
            needs: ["3BHK", "gated community"],
          },
        },
        lastAssistantAction: {
          kind: "text_sent",
          description: "Sent text reply.",
          at: "2026-05-27T08:05:00.000Z",
          content: "I will send options.",
          assetId: null,
          assetTitle: null,
          source: "priya",
        },
        oldestMessages: [],
        recentMessages: [
          {
            id: "msg_1",
            channel: "WHATSAPP",
            role: "USER",
            content: "Need 3BHK",
            createdAt: "2026-05-27T08:00:00.000Z",
            metadata: {
              source: null,
              mediaType: null,
              assetId: null,
              assetTitle: null,
              sendMode: null,
            },
          },
        ],
        outboundMessages: [],
        callLogs: [],
        bookings: [],
        timelineEvents: [],
      }),
    },
  });

  const view = await dashboardMemory.getLeadMemoryDashboardView({
    workspaceId: "workspace_1",
    leadId: "lead_1",
    conversationId: "conversation_1",
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].workspaceId, "workspace_1");
  assert.equal(calls[0].phone, "+919876543210");
  assert.equal(view.session.key, "wa:workspace_1:hashed");
  assert.equal(view.session.rawPhoneInSessionKey, false);
  assert.equal(view.refresh.state, "READY");
  assert.equal(view.refresh.rebuildModes.length, 2);
  assert.equal(view.refresh.rebuildModes[0], "light");
  assert.equal(view.refresh.rebuildModes[1], "full");
  assert.equal(view.refresh.lastFailure, null);
  assert.equal(view.durable.summary, "Lead wants a 3BHK near Kokapet.");
  assert.equal(view.durable.knownPreferences[0].key, "budget");
  assert.equal(view.durable.knownPreferences[0].value, "1.5Cr");
  assert.equal(view.durable.knownPreferences[1].key, "needs");
  assert.equal(view.durable.knownPreferences[1].value, "3BHK, gated community");
  assert.equal(view.handoffBrief.summary, "Lead wants a 3BHK near Kokapet.");
});

test("lead, conversation, and trace screens expose memory as an operator surface", () => {
  const leadRoute = read("src/app/api/leads/[id]/route.ts");
  const rebuildRoute = read("src/app/api/leads/[id]/memory/rebuild/route.ts");
  const conversationRoute = read("src/app/api/conversations/[id]/route.ts");
  const dashboardRoute = read("src/app/api/dashboard/route.ts");
  const dashboardPage = read("src/app/(dashboard)/dashboard/page.tsx");
  const leadPage = read("src/app/(dashboard)/dashboard/leads/[id]/page.tsx");
  const conversationPage = read(
    "src/app/(dashboard)/dashboard/conversations/[id]/page.tsx"
  );
  const memoryPanel = read("src/components/memory/lead-memory-panel.tsx");
  const traceDetail = read("src/components/ai-traces/trace-detail-client.tsx");

  assert.match(leadRoute, /getLeadMemoryDashboardView/);
  assert.match(leadRoute, /memoryView/);
  assert.match(rebuildRoute, /refreshLeadMemory/);
  assert.match(rebuildRoute, /MEMORY_REBUILD_SOURCE/);
  assert.match(rebuildRoute, /createAuditLog/);
  assert.match(rebuildRoute, /recordFailureTimeline:\s*false/);
  assert.match(rebuildRoute, /memoryView/);
  assert.match(conversationRoute, /getLeadMemoryDashboardView/);
  assert.match(conversationRoute, /memoryView/);
  assert.match(leadPage, /LeadMemoryPanel/);
  assert.match(leadPage, /memory\/rebuild/);
  assert.match(conversationPage, /LeadMemoryPanel/);
  assert.match(conversationPage, /memory\/rebuild/);
  assert.match(dashboardRoute, /MEMORY_FAILURE_SOURCES/);
  assert.match(dashboardRoute, /memory:\s*{/);
  assert.match(dashboardPage, /Memory failures 24h/);
  assert.match(memoryPanel, /Priya Memory/);
  assert.match(memoryPanel, /Internal session key/);
  assert.match(memoryPanel, /Full rebuild/);
  assert.match(memoryPanel, /Latest memory failure/);
  assert.match(traceDetail, /Memory Used By Priya/);
  assert.match(traceDetail, /Compact Priya memory/);
});
