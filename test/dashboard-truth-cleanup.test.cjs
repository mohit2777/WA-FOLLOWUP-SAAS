const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

function extractBetween(source, startNeedle, endNeedle) {
  const start = source.indexOf(startNeedle);
  const end = source.indexOf(endNeedle, start);
  assert.notEqual(start, -1, `${startNeedle} not found`);
  assert.notEqual(end, -1, `${endNeedle} not found`);
  return source.slice(start, end);
}

test("Agents WhatsApp surface describes the active direct Priya contract", () => {
  const transparency = read("src/lib/agent-transparency.ts");
  const whatsappPayload = extractBetween(
    transparency,
    "function buildQualificationPayload",
    "async function buildVoicePayload"
  );
  const whatsappTools = extractBetween(
    transparency,
    "function buildQualificationTools",
    "function buildVoiceTools"
  );

  assert.match(whatsappPayload, /direct_priya_live_tools/);
  assert.match(whatsappPayload, /finalizePriyaWhatsAppTurn/);
  assert.match(whatsappTools, /lookupLeadContext/);
  assert.match(whatsappTools, /lookupKnowledge/);
  assert.match(whatsappTools, /requestImageSend/);
  assert.match(whatsappTools, /requestHumanHandoff/);
  assert.match(whatsappTools, /finalizePriyaWhatsAppTurn/);

  assert.doesNotMatch(whatsappTools, /replyToLead/);
  assert.doesNotMatch(whatsappTools, /finalizeConversationTurn/);
  assert.doesNotMatch(whatsappTools, /bookCustomerAppointment/);
  assert.doesNotMatch(whatsappTools, /enrollDefaultFollowUpSequence/);
});

test("Prompt Preview shows two Priya layers and app ownership", () => {
  const route = read("src/app/api/prompt-preview/route.ts");
  const page = read("src/app/(dashboard)/dashboard/prompt-preview/page.tsx");

  assert.match(route, /workspaceLayer/);
  assert.match(route, /appBoundLayer/);
  assert.match(route, /finalizerContract/);
  assert.match(route, /PRIYA_LIVE_TOOL_NAMES/);

  assert.match(page, /Workspace-Editable Priya Layer/);
  assert.match(page, /App-Bound Priya Instruction Layer/);
  assert.match(page, /Priya Finalizer Output Contract/);
  assert.match(page, /Priya Tool And App Ownership/);
  assert.match(page, /App-owned workflow after Priya finalizes/);
});

test("Settings labels separate Priya configuration from app-owned workflow", () => {
  const settingsPage = read("src/app/(dashboard)/dashboard/settings/page.tsx");
  const architecturePanel = read("src/components/settings/agent-architecture-panel.tsx");

  assert.match(settingsPage, /Workspace-Editable Priya Layer/);
  assert.match(settingsPage, /Read-only app-bound Priya layer/);
  assert.match(settingsPage, /Run Priya Dry Run/);
  assert.match(architecturePanel, /WhatsApp Priya/);
  assert.match(architecturePanel, /Allow Priya knowledge lookup/);
  assert.match(architecturePanel, /Allow Priya image requests/);
  assert.match(architecturePanel, /Allow app-owned booking policy/);
  assert.match(architecturePanel, /Allow app-owned follow-up enrollment/);
  assert.match(architecturePanel, /Allow app-owned CRM sync on qualified leads/);
});

test("Dashboard activity no longer labels retired WhatsApp tool names", () => {
  const route = read("src/app/api/dashboard/activity/route.ts");

  assert.match(route, /lookupLeadContext/);
  assert.match(route, /lookupKnowledge/);
  assert.match(route, /requestImageSend/);
  assert.match(route, /finalizePriyaWhatsAppTurn/);

  assert.doesNotMatch(route, /replyToLead/);
  assert.doesNotMatch(route, /finalizeConversationTurn/);
  assert.doesNotMatch(route, /lookupKnowledgeBase/);
  assert.doesNotMatch(route, /enrollDefaultFollowUpSequence/);
});
