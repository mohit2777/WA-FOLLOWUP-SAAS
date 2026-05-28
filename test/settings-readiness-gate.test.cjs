const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

test("settings readiness service evaluates all production-critical workspace systems", () => {
  const service = read("src/lib/settings-readiness.ts");

  assert.match(service, /export async function getWorkspaceReadinessReport/);
  assert.match(service, /productionTrafficAllowed/);
  assert.match(service, /workspace_profile/);
  assert.match(service, /whatsapp_core/);
  assert.match(service, /ai_provider/);
  assert.match(service, /worker_runtime/);
  assert.match(service, /durable_storage/);
  assert.match(service, /knowledge_base/);
  assert.match(service, /business_assets/);
  assert.match(service, /consultant_routing/);
  assert.match(service, /calendar/);
  assert.match(service, /ai_calling/);
  assert.match(service, /crm/);
  assert.match(service, /getAutomationWorkerRuntimeStatus/);
  assert.match(service, /hasSupabaseStorageConfig/);
  assert.match(service, /getWorkspaceAgentArchitecture/);
  assert.match(service, /isMissingColumnError/);
});

test("settings readiness API is admin scoped and delegates to the readiness service", () => {
  const route = read("src/app/api/settings/readiness/route.ts");

  assert.match(route, /getCurrentUser/);
  assert.match(route, /getWorkspaceMembershipWithRole\(\s*user\.id!,\s*"ADMIN"\s*\)/);
  assert.match(route, /getWorkspaceReadinessReport/);
});

test("settings dashboard makes readiness the first workspace configuration surface", () => {
  const page = read("src/app/(dashboard)/dashboard/settings/page.tsx");

  assert.match(page, /type WorkspaceReadinessReport/);
  assert.match(page, /fetch\("\/api\/settings\/readiness"\)/);
  assert.match(page, /refreshReadinessReport/);
  assert.match(page, /Production Readiness/);
  assert.match(page, /Production Gate/);
  assert.match(page, /productionTrafficAllowed/);
  assert.match(page, /\{ id: "readiness", label: "Readiness" \}/);
  assert.match(page, /activeTab === "readiness"/);
  assert.match(page, /ReadinessBadge/);
});
