const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

test("YCloud WhatsApp provider uses direct sendDirectly endpoint", () => {
  const whatsappClient = read("src/lib/whatsapp.ts");

  assert.match(
    whatsappClient,
    /YCLOUD_SEND_DIRECTLY_PATH\s*=\s*"\/whatsapp\/messages\/sendDirectly"/
  );
  assert.match(whatsappClient, /baseURL:\s*YCLOUD_API_URL/);
  assert.match(whatsappClient, /"X-API-Key":\s*apiKey/);
  assert.match(whatsappClient, /from:\s*this\.fromPhone/);
  assert.match(whatsappClient, /externalId/);
  assert.match(whatsappClient, /createWhatsAppClientFromConfig/);
});

test("WhatsApp config schema stores provider-specific YCloud credentials", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read(
    "prisma/migrations/20260529123500_add_ycloud_whatsapp_provider/migration.sql"
  );
  const resetSchema = read("supabase/reset-schema.sql");

  assert.match(schema, /provider\s+String\s+@default\("META"\)/);
  assert.match(schema, /ycloudApiKey\s+String\?\s+@db\.Text/);
  assert.match(schema, /ycloudFromPhone\s+String\?/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS "provider" TEXT NOT NULL DEFAULT 'META'/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS "ycloudApiKey" TEXT/);
  assert.match(resetSchema, /"provider" TEXT NOT NULL DEFAULT 'META'/);
  assert.match(resetSchema, /"ycloudFromPhone" TEXT/);
});

test("Outbound senders resolve WhatsApp clients from provider config", () => {
  const agent = read("src/lib/services/whatsapp-agent.ts");
  const conversationRoute = read("src/app/api/conversations/[id]/route.ts");
  const leadRouting = read("src/lib/services/lead-routing.ts");
  const intake = read("src/lib/leads/intake.ts");
  const sequences = read("src/lib/services/sequences.ts");
  const cron = read("src/app/api/cron/sequences/route.ts");
  const templates = read("src/lib/whatsapp-templates.ts");

  for (const source of [
    agent,
    conversationRoute,
    leadRouting,
    intake,
    sequences,
    cron,
    templates,
  ]) {
    assert.match(source, /createWhatsAppClientFromConfig/);
  }
});

test("Settings and readiness treat YCloud differently from Meta token renewal", () => {
  const settingsRoute = read("src/app/api/settings/route.ts");
  const readiness = read("src/lib/settings-readiness.ts");
  const tokenRenewal = read("src/lib/whatsapp-token-renewal.ts");
  const settingsPage = read("src/app/(dashboard)/dashboard/settings/page.tsx");

  assert.match(settingsRoute, /normalizeWhatsAppProvider/);
  assert.match(settingsRoute, /YCloud API key is required/);
  assert.match(settingsRoute, /provider === "META"/);
  assert.match(readiness, /YCloud direct outbound send is configured/);
  assert.match(tokenRenewal, /provider:\s*"META"/);
  assert.match(settingsPage, /YCloud Direct API/);
  assert.match(settingsPage, /YCloud Sender Phone/);
});
