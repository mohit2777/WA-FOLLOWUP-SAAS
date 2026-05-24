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

  assert.match(settingsPage, /Test LLM \+ Tools/);
  assert.match(settingsPage, /LLMConnectionTestResult/);
  assert.match(settingsPage, /\/api\/integrations\/ai\/test/);

  assert.match(testRoute, /simulateWhatsAppAgentToolUsageChat/);
  assert.match(testRoute, /resolveChatConfig/);
  assert.match(testRoute, /getWorkspaceMembershipWithRole/);

  assert.match(runtimeValidation, /lookupInteractionMemory/);
  assert.match(runtimeValidation, /lookupKnowledgeBase/);
  assert.match(runtimeValidation, /replyToLead/);
  assert.match(runtimeValidation, /finalizeConversationTurn/);
  assert.match(runtimeValidation, /validateRequiredToolOrder/);
});
