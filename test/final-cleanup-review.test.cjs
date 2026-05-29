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

  assert.match(dashboardLayout, /redirect\("\/consultant"\)/);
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
