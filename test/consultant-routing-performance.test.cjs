const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

test("consultant service owns routing policy, capacity, handoff, and performance operations", () => {
  const service = read("src/lib/consultants.ts");

  assert.match(service, /export async function assignConsultantToLead/);
  assert.match(service, /export async function claimConsultantHandoff/);
  assert.match(service, /export async function resolveConsultantHandoff/);
  assert.match(service, /export async function getConsultantOperationsOverview/);
  assert.match(service, /export function getConsultantRoutingPolicy/);
  assert.match(service, /export function readConsultantCapacity/);
  assert.match(service, /Least-loaded active consultant/);
  assert.match(service, /capacity is visible/i);
  assert.match(service, /CONSULTANT_HANDOFF/);
  assert.match(service, /routingLoad/);
  assert.match(service, /fairnessReport/);
  assert.match(service, /averageTimeToFirstActionMinutes/);
  assert.match(service, /recordLeadTimelineEvent/);
  assert.match(service, /refreshLeadMemory/);
});

test("consultant APIs delegate operations instead of writing handoff state in routes", () => {
  const listRoute = read("src/app/api/consultants/route.ts");
  const handoffRoute = read("src/app/api/consultants/handoffs/[leadId]/route.ts");
  const audit = read("src/lib/audit.ts");

  assert.match(listRoute, /getConsultantOperationsOverview/);
  assert.match(listRoute, /NextResponse\.json\(overview\)/);

  assert.match(handoffRoute, /getConsultantForWorkspaceUser/);
  assert.match(handoffRoute, /claimConsultantHandoff/);
  assert.match(handoffRoute, /resolveConsultantHandoff/);
  assert.doesNotMatch(handoffRoute, /prisma\.lead\.update/);
  assert.doesNotMatch(handoffRoute, /touchLeadAutomationState/);

  assert.match(audit, /"consultant\.handoff_claim"/);
  assert.match(audit, /"consultant\.handoff_resolve"/);
  assert.match(audit, /"consultant\.assign"/);
  assert.match(audit, /"consultant\.unassign"/);
  assert.match(audit, /"consultant\.update"/);
});

test("dashboard exposes routing policy, capacity, handoff actions, and assignment history", () => {
  const consultantsPage = read("src/app/(dashboard)/dashboard/consultants/page.tsx");
  const consultantDesk = read("src/app/(dashboard)/dashboard/consultant/page.tsx");
  const leadDetail = read("src/app/(dashboard)/dashboard/leads/[id]/page.tsx");
  const leadRoute = read("src/app/api/leads/[id]/route.ts");

  assert.match(consultantsPage, /Routing Policy/);
  assert.match(consultantsPage, /Fairness/);
  assert.match(consultantsPage, /Max active leads/);
  assert.match(consultantsPage, /Daily handoff cap/);
  assert.match(consultantsPage, /Conversion/);
  assert.match(consultantsPage, /Over capacity/);

  assert.match(consultantDesk, /Claim handoff/);
  assert.match(consultantDesk, /Accept handoff/);
  assert.match(consultantDesk, /Resolve handoff/);
  assert.match(consultantDesk, /\/api\/consultants\/handoffs\/\$\{leadId\}/);
  assert.match(consultantDesk, /Handoff SLA/);

  assert.match(leadRoute, /timelineEvents/);
  assert.match(leadRoute, /CONSULTANT_ASSIGNMENT/);
  assert.match(leadRoute, /CONSULTANT_HANDOFF/);
  assert.match(leadDetail, /RoutingHistory/);
  assert.match(leadDetail, /Routing history/);
  assert.match(leadDetail, /Policy:/);
});
