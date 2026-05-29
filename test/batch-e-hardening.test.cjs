const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

function loadServerValidationHarness(vapiConfig) {
  const sourcePath = path.join(
    __dirname,
    "..",
    "src",
    "lib",
    "sequences",
    "server-validation.ts"
  );
  const source = fs.readFileSync(sourcePath, "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const module = { exports: {} };
  const prisma = {
    whatsAppConfig: { findUnique: async () => null },
    vapiConfig: { findUnique: async () => vapiConfig },
    workspace: { findUnique: async () => ({ metadata: {} }) },
    whatsAppTemplate: { findMany: async () => [] },
  };

  vm.runInNewContext(
    output.outputText,
    {
      exports: module.exports,
      module,
      require: (id) => {
        if (id === "@/lib/db") return { prisma };
        if (id === "@/lib/ai-calling") {
          return {
            normalizeAICallingProvider: (value) =>
              String(value || "").toUpperCase() === "BOLNA" ? "BOLNA" : "VAPI",
          };
        }
        if (id === "@/lib/workspace-profile") {
          return {
            getWorkspaceAgentArchitecture: () => ({
              whatsappFollowUp: { enabled: true },
              vapiVoice: { enabled: true },
            }),
            getWorkspaceVapiManagementMode: () => "managed_by_app",
          };
        }
        if (id === "@/lib/sequences/validation") {
          return {
            validateSequenceDefinition: () => ({
              isValid: true,
              errors: [],
              warnings: [],
            }),
            toDbNodeType: (type) => {
              if (type === "aiCall" || type === "AI_CALL") return "AI_CALL";
              if (type === "sendMessage") return "SEND_MESSAGE";
              if (type === "scheduledMessage") return "SCHEDULED_MESSAGE";
              return type;
            },
          };
        }
        if (id === "@/lib/whatsapp") {
          return {
            hasUsableWhatsAppSendConfig: (config) =>
              Boolean(
                config &&
                  ((config.provider === "YCLOUD" &&
                    config.ycloudApiKey &&
                    config.ycloudFromPhone) ||
                    (config.provider !== "YCLOUD" &&
                      config.accessToken &&
                      config.phoneNumberId))
              ),
          };
        }
        throw new Error(`Unexpected require in server validation test: ${id}`);
      },
      Array,
      Boolean,
      Map,
      Promise,
      Set,
      String,
    },
    { filename: sourcePath }
  );

  return module.exports;
}

function loadKnowledgeHarness(documentWorkspaceId) {
  const sourcePath = path.join(
    __dirname,
    "..",
    "src",
    "lib",
    "services",
    "knowledge.ts"
  );
  const source = fs.readFileSync(sourcePath, "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const module = { exports: {} };
  const state = {
    processed: false,
    updateManyCalls: [],
  };
  const doc = {
    id: "doc_1",
    title: "Doc",
    label: null,
    guide: null,
    sourceType: "TEXT",
    content: "hello",
    fileUrl: null,
    fileName: null,
    fileSize: null,
    mimeType: "text/plain",
    status: "READY",
    chunkCount: 1,
    knowledgeBase: {
      id: "kb_1",
      workspaceId: documentWorkspaceId,
    },
  };
  const prisma = {
    knowledgeDocument: {
      findFirst: async ({ where }) =>
        where.id === doc.id &&
        where.knowledgeBase?.workspaceId === doc.knowledgeBase.workspaceId
          ? doc
          : null,
      updateMany: async (input) => {
        state.updateManyCalls.push(input);
        return {
          count:
            input.where.id === doc.id &&
            input.where.knowledgeBase?.workspaceId ===
              doc.knowledgeBase.workspaceId
              ? 1
              : 0,
        };
      },
    },
  };

  vm.runInNewContext(
    output.outputText,
    {
      exports: module.exports,
      module,
      require: (id) => {
        if (id === "@/lib/db") return { prisma };
        if (id === "@/lib/ai/rag") {
          return {
            processCSVDocument: async () => {
              state.processed = true;
            },
            processTXTDocument: async () => {
              state.processed = true;
            },
            processTextDocument: async () => {
              state.processed = true;
            },
          };
        }
        if (id === "@/lib/knowledge-storage") {
          return { readKnowledgeBaseFile: async () => Buffer.from("") };
        }
        if (id === "@/lib/prisma-errors") {
          return {
            isMissingColumnError: () => false,
          };
        }
        if (id === "@/lib/logging") {
          return {
            createLogger: () => ({
              info: () => undefined,
              warn: () => undefined,
              error: () => undefined,
              startTimer: () => ({
                success: () => undefined,
                fail: () => undefined,
              }),
            }),
          };
        }
        throw new Error(`Unexpected require in knowledge test: ${id}`);
      },
      Buffer,
      Boolean,
      Error,
      Promise,
      String,
    },
    { filename: sourcePath }
  );

  return { api: module.exports, state };
}

test("Bolna-only calling config can activate AI Call sequence nodes", async () => {
  const { validateSequenceActivationForWorkspace } = loadServerValidationHarness({
    callingProvider: "BOLNA",
    isActive: true,
    apiKey: null,
    assistantId: null,
    phoneNumberId: null,
    bolnaApiKey: "bolna_key",
    bolnaAgentId: "agent_123",
    bolnaFromPhoneNumber: "+15551234567",
  });

  const validation = await validateSequenceActivationForWorkspace("workspace_1", {
    flowData: {
      nodes: [{ id: "call_1", type: "aiCall", data: {} }],
      edges: [],
    },
  });

  assert.equal(validation.isValid, true);
  assert.equal(
    validation.errors.some((issue) =>
      ["vapi-not-configured", "bolna-not-configured"].includes(issue.code)
    ),
    false
  );
});

test("knowledge processing rejects documents outside the requested workspace", async () => {
  const { api, state } = loadKnowledgeHarness("workspace_b");

  await assert.rejects(
    () =>
      api.processKnowledgeDocument({
        documentId: "doc_1",
        workspaceId: "workspace_a",
      }),
    /Document not found in workspace/
  );

  assert.equal(state.processed, false);
  assert.equal(state.updateManyCalls.length, 1);
  assert.equal(
    state.updateManyCalls[0].where.knowledgeBase.workspaceId,
    "workspace_a"
  );
});
