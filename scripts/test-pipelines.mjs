import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..");

const DEFAULT_PORT = 3100;
const DEFAULT_DATABASE_URL =
  "postgresql://postgres:postgres@127.0.0.1:55432/wa_followup_pipeline_test?schema=public";
const DEFAULT_ENV = {
  AUTH_SECRET: "local-pipeline-test-secret",
  NEXTAUTH_SECRET: "local-pipeline-test-secret",
  CRON_SECRET: "local-pipeline-cron-secret",
  VAPI_SERVER_SECRET: "local-pipeline-vapi-secret",
  ENABLE_LOCAL_PIPELINE_TEST_AUTH_BYPASS: "true",
  ENABLE_PRODUCTION_ADVANCED_SIMULATOR: "false",
  AUTOMATION_WORKER_MODE: "false",
};

const args = parseArgs(process.argv.slice(2));
if (args.has("--help") || args.has("-h")) {
  printHelp();
  process.exit(0);
}

const port = Number(args.value("--port") || DEFAULT_PORT);
const baseUrl = normalizeBaseUrl(args.value("--base-url") || `http://127.0.0.1:${port}`);
const shouldStartServer = !args.has("--base-url");
const shouldStartDb = args.has("--start-db");
const shouldResetDb = !args.has("--no-reset-db");
const envFile = args.value("--env-file");
const resultFile =
  args.value("--result-file") ||
  path.join(repoRoot, "tmp", `pipeline-results-${Date.now()}.json`);

if (envFile) {
  loadEnvFile(path.resolve(repoRoot, envFile));
}

for (const [key, value] of Object.entries(DEFAULT_ENV)) {
  if (!process.env[key]) {
    process.env[key] = value;
  }
}

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = DEFAULT_DATABASE_URL;
}
if (!process.env.DIRECT_URL) {
  process.env.DIRECT_URL = process.env.DATABASE_URL;
}

async function main() {
  assertSafeDatabaseUrl(process.env.DATABASE_URL);

  if (shouldStartDb) {
    assertDockerDaemonReady();
    await runCommand(commandName("docker"), [
      "compose",
      "-f",
      "docker-compose.pipeline-test.yml",
      "up",
      "-d",
    ]);
  }

  await waitForDatabase();
  await syncDatabaseSchema();
  const workspace = await seedWorkspace();

  let server = null;
  try {
    if (shouldStartServer) {
      server = startNextServer();
      await waitForHttp(`${baseUrl}/`);
    }

    const report = await runPipelines(workspace.id);
    fs.mkdirSync(path.dirname(resultFile), { recursive: true });
    fs.writeFileSync(resultFile, JSON.stringify(report, null, 2));
    printSummary(report, resultFile);

    if (report.failed > 0) {
      process.exitCode = 1;
    }
  } finally {
    if (server && !args.has("--keep-server")) {
      stopProcess(server);
    }
  }
}

async function syncDatabaseSchema() {
  const prismaArgs = [
    "prisma",
    "db",
    "push",
    "--accept-data-loss",
    "--skip-generate",
  ];
  if (shouldResetDb) {
    prismaArgs.push("--force-reset");
  }

  await runCommand(commandName("npx"), prismaArgs, {
    DATABASE_URL: process.env.DATABASE_URL,
    DIRECT_URL: process.env.DIRECT_URL,
  });
}

function assertDockerDaemonReady() {
  const result = spawnSync(
    commandName("docker"),
    ["info", "--format", "{{.ServerVersion}}"],
    {
      cwd: repoRoot,
      encoding: "utf8",
      timeout: 15_000,
    }
  );

  if (result.status === 0) {
    return;
  }

  const message = [result.stderr, result.stdout]
    .filter(Boolean)
    .join("\n")
    .trim();
  throw new Error(
    `Docker Desktop is not running or not reachable. Start Docker Desktop, then rerun npm run test:pipelines -- --start-db.${
      message ? `\nDocker said: ${message}` : ""
    }`
  );
}

async function seedWorkspace() {
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  const email = "pipeline-test@local.test";
  const slug = "pipeline-test-workspace";

  try {
    const existing = await prisma.workspace.findUnique({ where: { slug } });
    if (existing) {
      await prisma.workspace.delete({ where: { id: existing.id } });
    }

    const user = await prisma.user.upsert({
      where: { email },
      update: {
        name: "Pipeline Test User",
        isSuperAdmin: true,
        emailVerified: new Date(),
      },
      create: {
        email,
        name: "Pipeline Test User",
        hashedPassword: "local-pipeline-test-only",
        isSuperAdmin: true,
        emailVerified: new Date(),
      },
    });

    const workspace = await prisma.workspace.create({
      data: {
        name: "Pipeline Test Workspace",
        slug,
        ownerId: user.id,
        metadata: {
          purpose: "local_pipeline_test",
          createdBy: "scripts/test-pipelines.mjs",
        },
        members: {
          create: {
            userId: user.id,
            role: "OWNER",
          },
        },
      },
    });

    await seedMockRuntimeConfig(prisma, workspace.id);

    return workspace;
  } finally {
    await prisma.$disconnect();
  }
}

async function seedMockRuntimeConfig(prisma, workspaceId) {
  await prisma.whatsAppConfig.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      phoneNumberId: "mock_whatsapp_number",
      businessAccountId: "mock_business_account",
      accessToken: "mock_whatsapp",
      verifyToken: "mock_whatsapp_verify",
      webhookSecret: "mock_whatsapp_secret",
      isActive: true,
    },
    update: {
      phoneNumberId: "mock_whatsapp_number",
      businessAccountId: "mock_business_account",
      accessToken: "mock_whatsapp",
      verifyToken: "mock_whatsapp_verify",
      webhookSecret: "mock_whatsapp_secret",
      isActive: true,
    },
  });

  await prisma.aIConfig.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      provider: "OPENAI",
      apiKey: "mock_openai",
      model: "gpt-4o",
    },
    update: {
      provider: "OPENAI",
      apiKey: "mock_openai",
      model: "gpt-4o",
    },
  });

  await prisma.vapiConfig.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      callingProvider: "VAPI",
      apiKey: "mock_vapi",
      publicKey: "mock_vapi_public",
      phoneNumberId: "mock_vapi_number",
      assistantName: "Pipeline Voice Agent",
      assistantId: `mock_vapi_assistant_${workspaceId}`,
      isActive: true,
    },
    update: {
      callingProvider: "VAPI",
      apiKey: "mock_vapi",
      publicKey: "mock_vapi_public",
      phoneNumberId: "mock_vapi_number",
      assistantName: "Pipeline Voice Agent",
      assistantId: `mock_vapi_assistant_${workspaceId}`,
      isActive: true,
    },
  });
}

async function runPipelines(workspaceId) {
  const checks = [];

  await runCheck(checks, "workspace status endpoint", async () => {
    const status = await postSimulation({
      type: "check_status",
      workspaceId,
    });
    assert(status.ok, "Workspace status request should return 2xx", status);
    assert(status.data?.success === true, "Workspace status should report success", status);
    assert(
      typeof status.data?.data?.summary?.leadCount === "number",
      "Workspace status should include lead counts",
      status
    );
    return { summary: status.data.data.summary };
  });

  let primaryLeadId = null;
  await runCheck(checks, "WhatsApp first inbound message", async () => {
    const result = await postSimulation({
      type: "whatsapp_message",
      workspaceId,
      phone: "+14155552001",
      name: "Aarav Mehta",
      message: "Hello, I am looking for property help in Hyderabad.",
    });
    assert(result.ok, "WhatsApp simulation should return 2xx", result);
    assert(result.data?.success === true, "WhatsApp simulation should succeed", result);
    assert(result.data?.data?.pipelineTriggered === true, "AI pipeline should run", result);
    primaryLeadId = result.data.data.leadId;

    const inspection = await inspectLead(primaryLeadId);
    assert(
      inspection.conversation?.messageCount >= 2,
      "Conversation should contain inbound and assistant reply",
      inspection
    );
    assert(
      inspection.outboundMessages?.length >= 1,
      "Outbound WhatsApp reply should be persisted",
      inspection
    );
    return summarizeLeadInspection(inspection);
  });

  await runCheck(checks, "WhatsApp qualification memory update", async () => {
    const result = await postSimulation({
      type: "whatsapp_message",
      workspaceId,
      phone: "+14155552001",
      name: "Aarav Mehta",
      message:
        "I want to rent a 2 BHK in Hyderabad under 45000 next month. Loan is not needed.",
    });
    assert(result.ok, "Second WhatsApp simulation should return 2xx", result);
    assert(result.data?.success === true, "Second WhatsApp simulation should succeed", result);

    const inspection = await inspectLead(primaryLeadId);
    assert(
      inspection.conversation?.messageCount >= 4,
      "Conversation should preserve multi-turn context",
      inspection
    );
    assert(inspection.memory, "Lead memory should be available after qualification", inspection);
    assert(
      inspection.lead?.score >= 0 && inspection.lead?.status,
      "Lead score and status should be stored",
      inspection
    );
    return summarizeLeadInspection(inspection);
  });

  await runCheck(checks, "sequence smoke flows", async () => {
    const result = await postSimulation({
      type: "sequence_smoke_test",
      workspaceId,
      flow: "all",
    });
    assert(result.ok, "Sequence smoke request should return 2xx", result);
    assert(result.data?.success === true, "Sequence smoke should succeed", result);
    const flows = result.data?.data?.flows || [];
    assert(flows.length === 3, "All three sequence flows should run", result);
    const flowNames = flows.map((flow) => flow.flow).sort();
    assert(
      JSON.stringify(flowNames) === JSON.stringify(["ai_call", "scheduled_message", "send_message"]),
      "Sequence smoke should cover send, scheduled, and AI call flows",
      flowNames
    );
    for (const flow of flows) {
      assert(flow.snapshot?.lead?.id, `Flow ${flow.flow} should inspect a lead`, flow);
      if (flow.flow === "ai_call") {
        assert(flow.snapshot?.calls?.length >= 1, "AI call flow should create a call log", flow);
      }
    }
    return {
      flows: flows.map((flow) => ({
        flow: flow.flow,
        leadId: flow.leadId,
        status: flow.snapshot?.lead?.status,
        calls: flow.snapshot?.calls?.length || 0,
        outboundMessages: flow.snapshot?.outboundMessages?.length || 0,
      })),
    };
  });

  await runCheck(checks, "voice tools full journey", async () => {
    const result = await postSimulation({
      type: "full_customer_journey",
      workspaceId,
    });
    assert(result.ok, "Full customer journey should return 2xx", result);
    assert(result.data?.success === true, "Full customer journey should succeed", result);
    const data = result.data.data;
    assert(data.lead?.id, "Journey should produce a lead", data);
    assert(data.callLog?.id, "Journey should produce a call log", data);
    assert(data.booking?.id, "Journey should produce a booking", data);
    for (const [toolName, response] of Object.entries(data.toolCalling || {})) {
      assert(
        response?.status >= 200 && response?.status < 300,
        `Tool ${toolName} should return 2xx`,
        response
      );
    }
    return {
      lead: data.lead,
      bookingId: data.booking.id,
      callStatus: data.callLog.status,
      toolStatuses: Object.fromEntries(
        Object.entries(data.toolCalling || {}).map(([name, response]) => [
          name,
          response.status,
        ])
      ),
    };
  });

  await runCheck(checks, "Vapi webhook lifecycle", async () => {
    const result = await postSimulation({
      type: "vapi_call",
      workspaceId,
      leadId: primaryLeadId,
      event: "call_ended",
      sentiment: "Positive",
      summary: "Lead asked for next steps during the local Vapi lifecycle simulation.",
      duration: 90,
    });
    assert(result.ok, "Vapi lifecycle simulation should return 2xx", result);
    assert(result.data?.success === true, "Vapi lifecycle simulation should succeed", result);
    assert(result.data?.data?.callLog?.status, "Call log should be returned", result);
    return {
      callLogId: result.data.data.callLog.id,
      status: result.data.data.callLog.status,
      outcome: result.data.data.callLog.outcome,
    };
  });

  await runCheck(checks, "invalid workspace fails closed", async () => {
    const result = await postSimulation({
      type: "whatsapp_message",
      workspaceId: "invalid-workspace-id",
      phone: "+14155559999",
      message: "test",
    });
    assert(result.status === 404, "Invalid workspace should return 404", result);
    assert(result.data?.error === "Workspace not found", "Invalid workspace error should be explicit", result);
    return { status: result.status, error: result.data.error };
  });

  await runCheck(checks, "unknown simulator type fails closed", async () => {
    const result = await postSimulation({
      type: "unknown_type",
      workspaceId,
    });
    assert(result.status === 400, "Unknown type should return 400", result);
    assert(
      String(result.data?.error || "").includes("Unknown simulation type"),
      "Unknown type error should be explicit",
      result
    );
    return { status: result.status, error: result.data.error };
  });

  const failed = checks.filter((check) => check.status === "FAIL").length;
  return {
    generatedAt: new Date().toISOString(),
    databaseUrl: redactDatabaseUrl(process.env.DATABASE_URL),
    baseUrl,
    workspaceId,
    passed: checks.length - failed,
    failed,
    checks,
  };
}

async function runCheck(checks, name, action) {
  const startedAt = Date.now();
  process.stdout.write(`pipeline: ${name} ... `);
  try {
    const details = await action();
    checks.push({
      name,
      status: "PASS",
      durationMs: Date.now() - startedAt,
      details,
    });
    process.stdout.write("PASS\n");
  } catch (error) {
    checks.push({
      name,
      status: "FAIL",
      durationMs: Date.now() - startedAt,
      error: error instanceof Error ? error.message : String(error),
      details: error?.details || null,
    });
    process.stdout.write("FAIL\n");
  }
}

async function inspectLead(leadId) {
  const result = await postSimulation({
    type: "check_status",
    leadId,
  });
  assert(result.ok, "Lead inspection should return 2xx", result);
  assert(result.data?.success === true, "Lead inspection should succeed", result);
  return result.data.data;
}

function summarizeLeadInspection(inspection) {
  return {
    lead: inspection.lead,
    messageCount: inspection.conversation?.messageCount || 0,
    outboundMessages: inspection.outboundMessages?.length || 0,
    calls: inspection.calls?.length || 0,
    bookings: inspection.bookings?.length || 0,
    automationJobs: inspection.automationJobs?.map((job) => ({
      type: job.type,
      status: job.status,
      attempts: job.attempts,
    })),
  };
}

async function postSimulation(payload) {
  const response = await fetch(`${baseUrl}/api/test/simulate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  return {
    ok: response.ok,
    status: response.status,
    data,
  };
}

function startNextServer() {
  const env = {
    ...process.env,
    NODE_ENV: "development",
    DATABASE_URL: process.env.DATABASE_URL,
    DIRECT_URL: process.env.DIRECT_URL,
    NEXTAUTH_URL: baseUrl,
    APP_URL: baseUrl,
    AUTH_SECRET: process.env.AUTH_SECRET,
    NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET,
    CRON_SECRET: process.env.CRON_SECRET,
    VAPI_SERVER_SECRET: process.env.VAPI_SERVER_SECRET,
    ENABLE_LOCAL_PIPELINE_TEST_AUTH_BYPASS: "true",
  };

  const child = spawn(commandName("npx"), ["next", "dev", "--hostname", "127.0.0.1", "-p", String(port)], {
    cwd: repoRoot,
    env,
    stdio: ["ignore", "pipe", "pipe"],
    shell: needsShell(commandName("npx")),
  });

  child.stdout.on("data", (chunk) => {
    if (args.has("--verbose-server")) {
      process.stdout.write(`[next] ${chunk}`);
    }
  });
  child.stderr.on("data", (chunk) => {
    if (args.has("--verbose-server")) {
      process.stderr.write(`[next] ${chunk}`);
    }
  });
  child.on("exit", (code) => {
    if (child.expectedStop) {
      return;
    }
    if (code !== null && code !== 0 && !process.exitCode) {
      console.error(`Next dev server exited with code ${code}`);
    }
  });

  return child;
}

async function waitForDatabase() {
  const { PrismaClient } = await import("@prisma/client");
  const deadline = Date.now() + 90_000;
  let lastError = null;

  while (Date.now() < deadline) {
    const prisma = new PrismaClient();
    try {
      await prisma.$queryRaw`SELECT 1`;
      await prisma.$disconnect();
      return;
    } catch (error) {
      lastError = error;
      await prisma.$disconnect().catch(() => undefined);
      await sleep(1500);
    }
  }

  throw new Error(
    `Test database did not become ready. Last error: ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }`
  );
}

async function waitForHttp(url) {
  const deadline = Date.now() + 120_000;
  let lastError = null;

  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (response.status < 500) {
        return;
      }
      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await sleep(1000);
  }

  throw new Error(
    `Local app server did not become ready at ${url}. Last error: ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }`
  );
}

async function runCommand(command, commandArgs, extraEnv = {}) {
  await new Promise((resolve, reject) => {
    const child = spawn(command, commandArgs, {
      cwd: repoRoot,
      env: { ...process.env, ...extraEnv },
      stdio: "inherit",
      shell: needsShell(command),
    });
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${command} ${commandArgs.join(" ")} exited with ${code}`));
      }
    });
    child.on("error", reject);
  });
}

function assert(condition, message, details) {
  if (condition) {
    return;
  }
  const error = new Error(message);
  error.details = details;
  throw error;
}

function assertSafeDatabaseUrl(value) {
  if (!value) {
    throw new Error("DATABASE_URL is required for pipeline tests.");
  }

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("DATABASE_URL is not a valid URL.");
  }

  const host = parsed.hostname.toLowerCase();
  const dbName = parsed.pathname.replace(/^\//, "").toLowerCase();
  const isLocalHost = ["localhost", "127.0.0.1", "::1"].includes(host);
  const isPipelineDb = dbName.includes("pipeline") || dbName.includes("test");
  const allowNonStandard = process.env.PIPELINE_TEST_ALLOW_NONSTANDARD_DB === "true";
  const blockedHostFragments = [
    "supabase.co",
    "pooler.supabase.com",
    "vercel",
    "neon.tech",
    "render.com",
    "railway.app",
  ];

  if (blockedHostFragments.some((fragment) => host.includes(fragment))) {
    throw new Error(
      `Refusing to run pipeline tests against remote database host ${host}. Use a local/disposable test DB.`
    );
  }

  if (!allowNonStandard && (!isLocalHost || !isPipelineDb)) {
    throw new Error(
      `Refusing DATABASE_URL ${redactDatabaseUrl(value)}. Expected localhost test database with "test" or "pipeline" in the database name.`
    );
  }
}

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Env file not found: ${filePath}`);
  }

  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const index = trimmed.indexOf("=");
    if (index === -1) {
      continue;
    }
    const key = trimmed.slice(0, index).trim();
    let value = trimmed.slice(index + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

function redactDatabaseUrl(value) {
  try {
    const url = new URL(value);
    if (url.password) {
      url.password = "REDACTED";
    }
    return url.toString();
  } catch {
    return "<invalid>";
  }
}

function normalizeBaseUrl(value) {
  return String(value || "").replace(/\/+$/, "");
}

function printSummary(report, outputPath) {
  console.log("");
  console.log("Pipeline test summary");
  console.log("---------------------");
  console.log(`Workspace: ${report.workspaceId}`);
  console.log(`Database:  ${report.databaseUrl}`);
  console.log(`Base URL:  ${report.baseUrl}`);
  console.log(`Passed:    ${report.passed}`);
  console.log(`Failed:    ${report.failed}`);
  console.log(`Report:    ${outputPath}`);
  console.log("");

  for (const check of report.checks) {
    const marker = check.status === "PASS" ? "PASS" : "FAIL";
    console.log(`${marker} ${check.name} (${check.durationMs}ms)`);
    if (check.status === "FAIL") {
      console.log(`     ${check.error}`);
    }
  }
}

function stopProcess(child) {
  child.expectedStop = true;
  if (os.platform() === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
    });
    return;
  }
  child.kill("SIGTERM");
}

function commandName(name) {
  if (os.platform() === "win32" && ["npm", "npx"].includes(name)) {
    return `${name}.cmd`;
  }

  return name;
}

function needsShell(command) {
  return os.platform() === "win32" && /\.cmd$/i.test(command);
}

function printHelp() {
  console.log(`Local pipeline test runner

Usage:
  npm run test:pipelines:local
  node scripts/test-pipelines.mjs [options]

Options:
  --start-db             Start docker-compose.pipeline-test.yml before running.
  --no-reset-db          Do not force-reset the test database before seeding.
  --base-url <url>       Use an already-running local app instead of starting Next dev.
  --port <port>          Port for the managed Next dev server. Default: ${DEFAULT_PORT}.
  --env-file <path>      Load additional environment variables from a local env file.
  --result-file <path>   Write JSON report to this path.
  --keep-server          Keep the managed Next dev server running after tests.
  --verbose-server       Print Next dev server stdout/stderr.
  --help                 Show this help.

Default database:
  ${DEFAULT_DATABASE_URL}
`);
}

function parseArgs(argv) {
  return {
    has(flag) {
      return argv.includes(flag);
    },
    value(flag) {
      const index = argv.indexOf(flag);
      if (index === -1 || index + 1 >= argv.length) {
        return null;
      }
      return argv[index + 1];
    },
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
