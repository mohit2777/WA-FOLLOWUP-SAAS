/**
 * CLI Demo Simulation Script
 *
 * Usage:
 *   npx ts-node scripts/simulate-demo.ts [options]
 *
 * Options:
 *   --base-url <url>       Server base URL (default: http://localhost:3000)
 *   --workspace <id>       Workspace ID (required)
 *   --scenario <name>      Demo scenario: qualified | not_interested | tire_kicker | warm_lead (default: qualified)
 *   --single "<message>"   Send a single message instead of a scenario
 *   --phone <number>       Phone number for single messages (default: +14155550199)
 *   --name <name>          Contact name for single messages (default: Test User)
 *   --call                 Run full call lifecycle simulation on the most recent lead
 *   --status [leadId]      Check status of a lead or workspace
 *   --full                 Run full demo: conversation → call lifecycle → status check
 *
 * Examples:
 *   npx ts-node scripts/simulate-demo.ts --workspace abc123 --scenario qualified
 *   npx ts-node scripts/simulate-demo.ts --workspace abc123 --single "Hi, I need help with my project"
 *   npx ts-node scripts/simulate-demo.ts --workspace abc123 --call
 *   npx ts-node scripts/simulate-demo.ts --workspace abc123 --full
 */

const BASE_URL = getArg("--base-url") || "http://localhost:3000";
const API_URL = `${BASE_URL}/api/test/simulate`;

// ─── Argument helpers ─────────────────────────────────────────
function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && idx + 1 < process.argv.length
    ? process.argv[idx + 1]
    : undefined;
}

function hasFlag(flag: string): boolean {
  return process.argv.includes(flag);
}

// ─── API call helper ──────────────────────────────────────────
async function simulate(payload: any): Promise<any> {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    console.error("❌ Error:", data.error || `HTTP ${res.status}`);
    process.exit(1);
  }
  return data;
}

function printJSON(label: string, data: any) {
  console.log(`\n━━━ ${label} ━━━`);
  console.log(JSON.stringify(data, null, 2));
}

function printSep() {
  console.log("\n" + "─".repeat(60));
}

// ─── Main ─────────────────────────────────────────────────────
async function main() {
  const workspaceId = getArg("--workspace");

  if (!workspaceId) {
    console.error("❌ --workspace <id> is required");
    console.log("\nUsage: npx ts-node scripts/simulate-demo.ts --workspace <id> [options]");
    console.log("\nRun --help for all options.");
    process.exit(1);
  }

  console.log(`\n🚀 LeadFlow AI — Test Simulator`);
  console.log(`   Server: ${BASE_URL}`);
  console.log(`   Workspace: ${workspaceId}`);
  printSep();

  // ── Single message ──
  const singleMsg = getArg("--single");
  if (singleMsg) {
    console.log("\n📩 Sending single WhatsApp message...");
    const res = await simulate({
      type: "whatsapp_message",
      workspaceId,
      phone: getArg("--phone") || "+14155550199",
      name: getArg("--name") || "Test User",
      message: singleMsg,
    });
    printJSON("Result", res.data);
    return;
  }

  // ── Status check ──
  if (hasFlag("--status")) {
    const leadId = getArg("--status");
    console.log("\n🔍 Checking pipeline status...");
    const res = await simulate({
      type: "check_status",
      ...(leadId && leadId !== "--status" ? { leadId } : { workspaceId }),
    });
    printJSON("Pipeline Status", res.data);
    return;
  }

  // ── Call simulation ──
  if (hasFlag("--call") && !hasFlag("--full")) {
    await runCallLifecycle(workspaceId);
    return;
  }

  // ── Full demo ──
  if (hasFlag("--full")) {
    const scenario = getArg("--scenario") || "qualified";
    const leadId = await runConversation(workspaceId, scenario);
    await sleep(1000);
    await runCallLifecycle(workspaceId, leadId);
    await sleep(500);
    console.log("\n🔍 Final status check...");
    const status = await simulate({ type: "check_status", leadId });
    printJSON("Final Lead Status", status.data);
    return;
  }

  // ── Default: run conversation scenario ──
  const scenario = getArg("--scenario") || "qualified";
  await runConversation(workspaceId, scenario);
}

async function runConversation(workspaceId: string, scenario: string): Promise<string> {
  console.log(`\n💬 Running "${scenario}" demo conversation...`);
  const res = await simulate({
    type: "demo_conversation",
    workspaceId,
    scenario,
  });

  console.log(`\n✅ ${res.data.messagesProcessed} messages sent for ${res.data.leadName} (${res.data.phone})`);
  console.log(`   Lead ID: ${res.data.leadId}`);
  console.log(`   Conversation ID: ${res.data.conversationId}`);
  console.log(`   AI Config: ${res.data.hasAIConfig ? "✅ Present" : "❌ Not configured"}`);
  console.log(`   Inngest Events: ${res.data.results.filter((r: any) => r.inngestEventSent).length}/${res.data.messagesProcessed}`);

  if (!res.data.hasAIConfig) {
    console.log("\n⚠️  No AI config found. Messages are saved but won't be auto-qualified.");
    console.log("   → Go to Settings → AI / LLM and add an API key.");
  }

  console.log("\n📨 Messages sent:");
  for (const r of res.data.results) {
    console.log(`   ${r.messageIndex + 1}. "${r.message.slice(0, 80)}${r.message.length > 80 ? "..." : ""}"`);
  }

  console.log("\n📋 Next steps:");
  for (const step of res.data.nextSteps) {
    console.log(`   → ${step}`);
  }

  return res.data.leadId;
}

async function runCallLifecycle(workspaceId: string, leadId?: string) {
  console.log("\n📞 Simulating AI call lifecycle...");

  const events: Array<{
    event: string;
    label: string;
  }> = [
    { event: "call_started", label: "Call Started" },
    { event: "call_ended", label: "Call Ended" },
    { event: "call_analyzed", label: "Call Analyzed" },
  ];

  for (const { event, label } of events) {
    console.log(`\n   ⏳ Firing ${label}...`);
    const res = await simulate({
      type: "retell_call",
      workspaceId,
      leadId,
      event,
    });
    console.log(`   ✅ ${label} → Call status: ${res.data.callLog.status}`);
    if (res.data.callLog.duration) {
      console.log(`      Duration: ${res.data.callLog.duration}s`);
    }
    if (res.data.callLog.outcome) {
      console.log(`      Outcome: ${res.data.callLog.outcome}`);
    }
    if (res.data.callLog.summary) {
      console.log(`      Summary: ${res.data.callLog.summary.slice(0, 100)}...`);
    }
    await sleep(300);
  }

  console.log("\n✅ Call lifecycle complete!");
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
