const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const repoRoot = path.join(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf8");
}

function collectFiles(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next" || entry.name === ".git") {
      continue;
    }

    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(fullPath, files);
    } else if (/\.(ts|tsx|js|jsx|cjs|mjs)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

function readActiveSource() {
  return collectFiles(path.join(repoRoot, "src"))
    .map((filePath) => fs.readFileSync(filePath, "utf8"))
    .join("\n");
}

test("obsolete pipeline facade has been removed from active source", () => {
  const pipelinePath = path.join(repoRoot, "src/lib/services/pipeline.ts");
  const source = readActiveSource();

  assert.equal(fs.existsSync(pipelinePath), false);
  assert.doesNotMatch(source, /services\/pipeline|services\\pipeline/);
});

test("active WhatsApp source does not contain retired tool-agent runtime names", () => {
  const source = readActiveSource();

  assert.doesNotMatch(source, /chat-agent-tools/);
  assert.doesNotMatch(source, /compose-agent-prompt/);
  assert.doesNotMatch(source, /replyToLead/);
  assert.doesNotMatch(source, /finalizeConversationTurn/);
  assert.doesNotMatch(source, /booking_auto_repair/);
  assert.doesNotMatch(source, /agent_execution\.tool_agent/);
});

test("automation process imports real service owners instead of the deleted facade", () => {
  const processSource = read("src/lib/automation/process.ts");

  assert.match(processSource, /@\/lib\/services\/whatsapp-agent/);
  assert.match(processSource, /@\/lib\/services\/booking/);
  assert.match(processSource, /@\/lib\/services\/sequences/);
  assert.match(processSource, /@\/lib\/services\/crm-sync/);
  assert.match(processSource, /@\/lib\/services\/vapi-calls/);
  assert.doesNotMatch(processSource, /@\/lib\/services\/pipeline/);
});

test("removed Inngest endpoint is tombstoned before auth routing", () => {
  const inngestRoutePath = path.join(repoRoot, "src/app/api/inngest/route.ts");
  const middlewareSource = read("src/middleware.ts");

  assert.equal(fs.existsSync(inngestRoutePath), false);
  assert.match(middlewareSource, /pathname === "\/api\/inngest"/);
  assert.match(middlewareSource, /status: 410/);
});

test("workspace dashboard no longer owns super-admin, consultant, or simulator pages", () => {
  const dashboardShell = read("src/components/dashboard/dashboard-shell.tsx");
  const dashboardLayout = read("src/app/(dashboard)/layout.tsx");

  assert.equal(fs.existsSync(path.join(repoRoot, "src/app/(dashboard)/dashboard/admin/page.tsx")), false);
  assert.equal(fs.existsSync(path.join(repoRoot, "src/app/(dashboard)/dashboard/admin/loading.tsx")), false);
  assert.equal(fs.existsSync(path.join(repoRoot, "src/app/(dashboard)/dashboard/consultant/page.tsx")), false);
  assert.equal(fs.existsSync(path.join(repoRoot, "src/app/(dashboard)/dashboard/test/page.tsx")), false);

  assert.doesNotMatch(dashboardShell, /\/dashboard\/admin/);
  assert.doesNotMatch(dashboardShell, /\/dashboard\/test/);
  assert.doesNotMatch(dashboardShell, /"\/dashboard\/consultant"/);
  assert.doesNotMatch(dashboardShell, /Test Simulator/);
  assert.doesNotMatch(dashboardShell, /My Leads/);

  assert.match(dashboardLayout, /getDashboardAccessDecision/);
  assert.match(dashboardLayout, /redirect\(access\.redirectTo\)/);
});

test("workspace admin dashboard hides internal system surfaces", () => {
  const dashboardShell = read("src/components/dashboard/dashboard-shell.tsx");
  const dashboardAccess = read("src/lib/dashboard-access.ts");
  const dashboardPage = read("src/app/(dashboard)/dashboard/page.tsx");
  const settingsPage = read("src/app/(dashboard)/dashboard/settings/page.tsx");
  const dashboardRoute = read("src/app/api/dashboard/route.ts");
  const settingsRoute = read("src/app/api/settings/route.ts");

  assert.match(dashboardShell, /superAdminOnly/);
  assert.match(dashboardShell, /Projects & Details/);
  assert.match(dashboardShell, /Project Images/);
  assert.match(dashboardShell, /Consultants/);

  assert.match(dashboardAccess, /\/dashboard\/ai-traces/);
  assert.match(dashboardAccess, /\/dashboard\/prompt-preview/);
  assert.match(dashboardAccess, /\/dashboard\/api-keys/);
  assert.match(dashboardAccess, /\/dashboard\/sequences/);
  assert.match(dashboardAccess, /isSuperAdminOnlyDashboardPath/);

  assert.match(dashboardPage, /data\.operator\.isSuperAdmin/);
  assert.match(dashboardPage, /AgencyFocusPanel/);
  assert.match(dashboardPage, /ReliabilityControlRoom/);

  assert.match(settingsPage, /visibleSettingsTabs/);
  assert.match(settingsPage, /superAdminOnly/);
  assert.match(settingsPage, /Chat Assistant/);

  assert.match(dashboardRoute, /isSuperAdminUser/);
  assert.match(dashboardRoute, /loadDashboardSystemSnapshot/);
  assert.match(settingsRoute, /isSuperAdminUser/);
  assert.match(settingsRoute, /requireSuperAdminApiAccess/);
});

test("internal dashboard APIs require super admin access", () => {
  const internalRoutes = [
    "src/app/api/agents/[agentId]/route.ts",
    "src/app/api/ai-traces/route.ts",
    "src/app/api/ai-traces/[traceId]/route.ts",
    "src/app/api/api-keys/route.ts",
    "src/app/api/prompt-preview/route.ts",
    "src/app/api/sequences/route.ts",
    "src/app/api/sequences/[id]/route.ts",
    "src/app/api/automation/health/route.ts",
    "src/app/api/automation/recovery/_utils.ts",
    "src/app/api/crm/route.ts",
    "src/app/api/crm/sync/route.ts",
    "src/app/api/integrations/vapi/metadata/route.ts",
    "src/app/api/vapi/browser-assistant/route.ts",
  ];

  const permissions = read("src/lib/permissions.ts");
  assert.match(permissions, /requireSuperAdminApiAccess/);

  for (const routePath of internalRoutes) {
    assert.match(read(routePath), /requireSuperAdminApiAccess/, routePath);
  }
});

test("consultant dashboard is its own route and shell", () => {
  const consultantPage = read("src/app/(consultant)/consultant/page.tsx");
  const consultantLayout = read("src/app/(consultant)/consultant/layout.tsx");
  const consultantShell = read("src/components/consultant/consultant-shell.tsx");
  const consultantDesk = read("src/components/consultant/consultant-desk.tsx");
  const consultantLeadDetail = read("src/app/(consultant)/consultant/leads/[id]/page.tsx");

  assert.match(consultantPage, /ConsultantDesk/);
  assert.match(consultantLayout, /ConsultantShell/);
  assert.match(consultantShell, /Consultant desk/);
  assert.match(consultantShell, /href="\/dashboard"/);
  assert.match(consultantDesk, /\/api\/consultants\/me/);
  assert.match(consultantLeadDetail, /getConsultantForWorkspaceUser/);
  assert.match(consultantLeadDetail, /assignedConsultantId: consultant\.id/);
  assert.match(consultantLeadDetail, /HANDOFF_REQUIRED/);
});
