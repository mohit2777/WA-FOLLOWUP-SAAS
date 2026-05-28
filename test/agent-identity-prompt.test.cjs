const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

test("shared channel prompts give the agent the Priya identity", () => {
  const prompting = read("src/lib/ai/prompting.ts");
  const directAdvisor = read("src/lib/ai/whatsapp-direct-advisor.ts");
  const liveToolPrompt = read("src/lib/ai/priya-live-tool-prompt.ts");

  assert.match(prompting, /Your name is Priya/);
  assert.match(prompting, /Do not repeatedly say you are Priya/);
  assert.match(directAdvisor, /You are Priya, the WhatsApp real-estate advisor/);
  assert.match(liveToolPrompt, /Direct Priya live-tool WhatsApp turn/);
});

test("default workspace prompt templates also identify Priya", () => {
  assert.match(
    read("src/lib/ai/qualify.ts"),
    /Your name is Priya/
  );
  assert.match(read("src/lib/vapi.ts"), /You are Priya/);
});
