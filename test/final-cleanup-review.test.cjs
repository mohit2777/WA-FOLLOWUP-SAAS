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
