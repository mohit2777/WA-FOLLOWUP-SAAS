const BASE = "http://localhost:3000/api/test/simulate";
const WS_ID = process.argv[2] || "cmntys7un0002rnpojpc9lvd3";

async function post(payload) {
  const res = await fetch(BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { success: false, error: `HTTP ${res.status}: ${text.slice(0, 200) || "(empty body)"}` };
  }
}

async function main() {
  console.log("=".repeat(60));
  console.log("  LeadFlow AI — Simulation Test Suite");
  console.log("  Workspace:", WS_ID);
  console.log("=".repeat(60));

  // ─── TEST 1: Single WhatsApp Message ────────────────────────
  console.log("\n📩 TEST 1: Single WhatsApp Message");
  console.log("-".repeat(40));
  const t1 = await post({
    type: "whatsapp_message",
    workspaceId: WS_ID,
    phone: "+14155550201",
    name: "Demo Lead",
    message: "Hi! I am interested in your follow-up system. Can you tell me more?",
  });
  console.log("Success:", t1.success);
  console.log("Lead ID:", t1.data?.leadId);
  console.log("Conversation ID:", t1.data?.conversationId);
  console.log("Message ID:", t1.data?.messageId);
  console.log("Inngest Event Sent:", t1.data?.inngestEventSent);
  console.log("Has AI Config:", t1.data?.hasAIConfig);
  console.log("Note:", t1.data?.note?.slice(0, 100));
  const leadId1 = t1.data?.leadId;

  // ─── TEST 2: Demo Conversation - Qualified ──────────────────
  console.log("\n💬 TEST 2: Demo Conversation (Qualified Scenario)");
  console.log("-".repeat(40));
  const t2 = await post({
    type: "demo_conversation",
    workspaceId: WS_ID,
    scenario: "qualified",
  });
  console.log("Success:", t2.success);
  console.log("Lead:", t2.data?.leadName, t2.data?.phone);
  console.log("Messages Processed:", t2.data?.messagesProcessed);
  console.log("Has AI Config:", t2.data?.hasAIConfig);
  if (t2.data?.results) {
    console.log("Message details:");
    for (const r of t2.data.results) {
      console.log(`  ${r.messageIndex + 1}. [Inngest: ${r.inngestEventSent ? "✅" : "❌"}] "${r.message.slice(0, 60)}..."`);
    }
  }
  const leadId2 = t2.data?.leadId;

  // ─── TEST 3: Demo Conversation - Not Interested ─────────────
  console.log("\n💬 TEST 3: Demo Conversation (Not Interested Scenario)");
  console.log("-".repeat(40));
  const t3 = await post({
    type: "demo_conversation",
    workspaceId: WS_ID,
    scenario: "not_interested",
  });
  console.log("Success:", t3.success);
  console.log("Lead:", t3.data?.leadName, t3.data?.phone);
  console.log("Messages Processed:", t3.data?.messagesProcessed);

  // ─── TEST 4: Demo Conversation - Tire Kicker ────────────────
  console.log("\n💬 TEST 4: Demo Conversation (Tire Kicker Scenario)");
  console.log("-".repeat(40));
  const t4 = await post({
    type: "demo_conversation",
    workspaceId: WS_ID,
    scenario: "tire_kicker",
  });
  console.log("Success:", t4.success);
  console.log("Lead:", t4.data?.leadName, t4.data?.phone);
  console.log("Messages Processed:", t4.data?.messagesProcessed);

  // ─── TEST 5: Demo Conversation - Warm Lead ──────────────────
  console.log("\n💬 TEST 5: Demo Conversation (Warm Lead Scenario)");
  console.log("-".repeat(40));
  const t5 = await post({
    type: "demo_conversation",
    workspaceId: WS_ID,
    scenario: "warm_lead",
  });
  console.log("Success:", t5.success);
  console.log("Lead:", t5.data?.leadName, t5.data?.phone);
  console.log("Messages Processed:", t5.data?.messagesProcessed);

  // ─── TEST 6: Retell Call Lifecycle (Started) ─────────────────
  console.log("\n📞 TEST 6: Retell Call - call_started");
  console.log("-".repeat(40));
  const t6 = await post({
    type: "retell_call",
    workspaceId: WS_ID,
    leadId: leadId2,
    event: "call_started",
  });
  console.log("Success:", t6.success);
  console.log("Call Status:", t6.data?.callLog?.status);
  console.log("Call ID:", t6.data?.callLog?.retellCallId);
  const callId = t6.data?.callLog?.retellCallId;

  // ─── TEST 7: Retell Call Lifecycle (Ended) ───────────────────
  console.log("\n📞 TEST 7: Retell Call - call_ended");
  console.log("-".repeat(40));
  const t7 = await post({
    type: "retell_call",
    workspaceId: WS_ID,
    leadId: leadId2,
    callId: callId,
    event: "call_ended",
    duration: 145,
  });
  console.log("Success:", t7.success);
  console.log("Call Status:", t7.data?.callLog?.status);
  console.log("Duration:", t7.data?.callLog?.duration, "seconds");
  console.log("Transcript exists:", !!t7.data?.callLog?.transcript);

  // ─── TEST 8: Retell Call Lifecycle (Analyzed) ────────────────
  console.log("\n📞 TEST 8: Retell Call - call_analyzed");
  console.log("-".repeat(40));
  const t8 = await post({
    type: "retell_call",
    workspaceId: WS_ID,
    leadId: leadId2,
    callId: callId,
    event: "call_analyzed",
    sentiment: "Positive",
  });
  console.log("Success:", t8.success);
  console.log("Outcome:", t8.data?.callLog?.outcome);
  console.log("Summary exists:", !!t8.data?.callLog?.summary);
  console.log("Lead status:", t8.data?.callLog?.lead?.status);

  // ─── TEST 9: Check Status (Lead) ────────────────────────────
  console.log("\n🔍 TEST 9: Check Status (Qualified Lead)");
  console.log("-".repeat(40));
  const t9 = await post({
    type: "check_status",
    leadId: leadId2,
  });
  console.log("Success:", t9.success);
  if (t9.data?.lead) {
    console.log("Name:", t9.data.lead.name);
    console.log("Phone:", t9.data.lead.phone);
    console.log("Score:", t9.data.lead.score);
    console.log("Status:", t9.data.lead.status);
    console.log("Conversation messages:", t9.data.conversation?.messageCount);
    console.log("Calls:", t9.data.calls?.length);
  }

  // ─── TEST 10: Check Status (Workspace Summary) ──────────────
  console.log("\n🔍 TEST 10: Check Status (Workspace Summary)");
  console.log("-".repeat(40));
  const t10 = await post({
    type: "check_status",
    workspaceId: WS_ID,
  });
  console.log("Success:", t10.success);
  if (t10.data?.summary) {
    console.log("Total Leads:", t10.data.summary.leadCount);
    console.log("Total Conversations:", t10.data.summary.conversationCount);
    console.log("Total Messages:", t10.data.summary.messageCount);
    console.log("Total Calls:", t10.data.summary.callCount);
  }
  if (t10.data?.recentLeads) {
    console.log("Recent leads:");
    for (const l of t10.data.recentLeads) {
      console.log(`  - ${l.whatsappName || l.name || "Unknown"} (${l.whatsappPhone}) Score:${l.score} Status:${l.status}`);
    }
  }

  // ─── TEST 11: Error Handling — Invalid workspace ─────────────
  console.log("\n❌ TEST 11: Error Handling (Invalid Workspace)");
  console.log("-".repeat(40));
  const t11 = await post({
    type: "whatsapp_message",
    workspaceId: "invalid-id",
    phone: "+1234567890",
    message: "test",
  });
  console.log("Success:", t11.success);
  console.log("Error:", t11.error);

  // ─── TEST 12: Error Handling — Missing fields ────────────────
  console.log("\n❌ TEST 12: Error Handling (Missing Fields)");
  console.log("-".repeat(40));
  const t12 = await post({
    type: "whatsapp_message",
    workspaceId: WS_ID,
  });
  console.log("Success:", t12.success);
  console.log("Error:", t12.error);

  // ─── TEST 13: Error Handling — Unknown type ──────────────────
  console.log("\n❌ TEST 13: Error Handling (Unknown Type)");
  console.log("-".repeat(40));
  const t13 = await post({ type: "unknown_type" });
  console.log("Success:", t13.success);
  console.log("Error:", t13.error);

  // ─── SUMMARY ────────────────────────────────────────────────
  console.log("\n" + "=".repeat(60));
  console.log("  TEST SUMMARY");
  console.log("=".repeat(60));

  const tests = [
    { name: "Single WhatsApp Message", result: t1 },
    { name: "Demo: Qualified", result: t2 },
    { name: "Demo: Not Interested", result: t3 },
    { name: "Demo: Tire Kicker", result: t4 },
    { name: "Demo: Warm Lead", result: t5 },
    { name: "Call: Started", result: t6 },
    { name: "Call: Ended", result: t7 },
    { name: "Call: Analyzed", result: t8 },
    { name: "Status: Lead", result: t9 },
    { name: "Status: Workspace", result: t10 },
    { name: "Error: Invalid WS", result: t11, expectFail: true },
    { name: "Error: Missing Fields", result: t12, expectFail: true },
    { name: "Error: Unknown Type", result: t13, expectFail: true },
  ];

  let passed = 0;
  let failed = 0;

  for (const t of tests) {
    const expectSuccess = !t.expectFail;
    const ok = expectSuccess ? t.result.success : !t.result.success;
    if (ok) {
      passed++;
      console.log(`  ✅ ${t.name}`);
    } else {
      failed++;
      console.log(`  ❌ ${t.name} — ${JSON.stringify(t.result.error || t.result)}`);
    }
  }

  console.log(`\n  Passed: ${passed}/${tests.length}  |  Failed: ${failed}/${tests.length}`);
  console.log("=".repeat(60));
}

main().catch(console.error);
