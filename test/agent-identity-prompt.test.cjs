const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

test("shared channel prompts give the agent the Priya identity", () => {
  const prompting = read("src/lib/ai/prompting.ts");
  const composePrompt = read("src/lib/ai/compose-agent-prompt.ts");

  assert.match(prompting, /Your name is Priya/);
  assert.match(prompting, /Do not repeatedly say you are Priya/);
  assert.match(composePrompt, /You are Priya, the tool-using WhatsApp qualification agent/);
  assert.match(composePrompt, /You are Priya, the voice lead-conversion advisor/);
});

test("default workspace prompt templates also identify Priya", () => {
  assert.match(
    read("src/lib/ai/qualify.ts"),
    /Your name is Priya/
  );
  assert.match(
    read("data/demo/thinkbigpropmgmt/setup/prompts/whatsapp-chat-prompt.txt"),
    /Your name is Priya/
  );
  assert.match(
    read("data/demo/thinkbigpropmgmt/setup/prompts/vapi-system-prompt.txt"),
    /Your name is Priya/
  );
});
