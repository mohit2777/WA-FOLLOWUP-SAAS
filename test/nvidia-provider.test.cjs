const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

test("NVIDIA NIM is wired as a selectable chatbot provider", () => {
  const modelDefaults = read("src/lib/ai/model-defaults.ts");
  const promptConfig = read("src/lib/prompt-config.ts");
  const settingsPage = read("src/app/(dashboard)/dashboard/settings/page.tsx");

  assert.match(modelDefaults, /\|\s*"NVIDIA"/);
  assert.match(modelDefaults, /NVIDIA:\s*"meta\/llama-3\.3-70b-instruct"/);
  assert.match(modelDefaults, /value:\s*"meta\/llama-3\.3-70b-instruct"/);
  assert.match(promptConfig, /\{\s*value:\s*"NVIDIA",\s*label:\s*"NVIDIA NIM"\s*\}/);
  assert.match(settingsPage, /Enter the NVIDIA NIM API key/);
});

test("NVIDIA NIM uses the OpenAI-compatible chat and tool endpoints", () => {
  const llm = read("src/lib/ai/llm.ts");
  const chatAgent = read("src/lib/ai/chat-agent.ts");
  const metadataRoute = read("src/app/api/integrations/ai/metadata/route.ts");

  assert.match(llm, /case "NVIDIA":/);
  assert.match(llm, /https:\/\/integrate\.api\.nvidia\.com\/v1/);
  assert.match(chatAgent, /case "NVIDIA":/);
  assert.match(chatAgent, /https:\/\/integrate\.api\.nvidia\.com\/v1/);
  assert.match(metadataRoute, /listNvidiaModels/);
});

test("NVIDIA provider is present in database schema and reset SQL", () => {
  const prismaSchema = read("prisma/schema.prisma");
  const resetSql = read("supabase/reset-schema.sql");
  const migration = read(
    "prisma/migrations/20260524123000_add_nvidia_llm_provider/migration.sql"
  );

  assert.match(prismaSchema, /enum LLMProvider[\s\S]*NVIDIA[\s\S]*OPENROUTER/);
  assert.match(resetSql, /'GROQ', 'NVIDIA', 'OPENROUTER'/);
  assert.match(
    migration,
    /ALTER TYPE "LLMProvider" ADD VALUE IF NOT EXISTS 'NVIDIA';/
  );
});
