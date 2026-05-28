const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

test("AI settings exposes a live LLM tool-calling test", () => {
  const settingsPage = read("src/app/(dashboard)/dashboard/settings/page.tsx");
  const testRoute = read("src/app/api/integrations/ai/test/route.ts");
  const runtimeValidation = read("src/lib/ai/runtime-validation.ts");

  assert.match(settingsPage, /Run Priya Dry Run/);
  assert.match(settingsPage, /LLMConnectionTestResult/);
  assert.match(settingsPage, /\/api\/integrations\/ai\/test/);
  assert.match(settingsPage, /LLM production dry run/);
  assert.match(settingsPage, /Dry-run WhatsApp reply/);

  assert.match(testRoute, /runWhatsAppAgentProductionDryRun/);
  assert.match(testRoute, /resolveChatConfig/);
  assert.match(testRoute, /getWorkspaceMembershipWithRole/);
  assert.match(testRoute, /workspaceId: membership\.workspaceId/);

  assert.match(runtimeValidation, /createDiagnosticLead/);
  assert.match(runtimeValidation, /buildUnifiedContext/);
  assert.match(runtimeValidation, /createPriyaWhatsAppLiveTools/);
  assert.match(runtimeValidation, /lookupLeadContext/);
  assert.match(runtimeValidation, /lookupKnowledge/);
  assert.match(runtimeValidation, /finalizePriyaWhatsAppTurn/);
  assert.match(runtimeValidation, /cleanupDiagnosticLead/);
  assert.match(runtimeValidation, /validateRequiredToolOrder/);
  assert.doesNotMatch(runtimeValidation, /Reply with exactly: OK/);
  assert.doesNotMatch(runtimeValidation, /This is a simulated read-only tool/);
  assert.doesNotMatch(runtimeValidation, /Skyline Heights/);
  assert.doesNotMatch(runtimeValidation, /replyToLead/);
});

test("mock tool agent keeps one executable fallback path", () => {
  const chatAgent = read("src/lib/ai/chat-agent.ts");

  assert.match(chatAgent, /runToolAgent\.mockStart/);
  assert.doesNotMatch(chatAgent, /mockExecutedTools/);
  assert.doesNotMatch(chatAgent, /mockFallbackText/);
  assert.doesNotMatch(chatAgent, /mockReasoning/);
});
