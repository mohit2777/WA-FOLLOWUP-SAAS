const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();

async function main() {
  // Create a test user
  const user = await p.user.upsert({
    where: { email: "test@demo.com" },
    update: {},
    create: {
      email: "test@demo.com",
      name: "Test User",
      hashedPassword: "not-used-in-test",
    },
  });
  console.log("User:", user.id);

  // Create a workspace
  let ws = await p.workspace.findFirst({ where: { ownerId: user.id } });
  if (!ws) {
    ws = await p.workspace.create({
      data: {
        name: "Demo Workspace",
        slug: "demo-workspace",
        ownerId: user.id,
        members: {
          create: { userId: user.id, role: "OWNER" },
        },
      },
    });
  }
  console.log("Workspace:", ws.id);

  // WhatsApp config
  await p.whatsAppConfig.upsert({
    where: { workspaceId: ws.id },
    update: {},
    create: {
      workspaceId: ws.id,
      phoneNumberId: "test_phone_123",
      businessAccountId: "test_biz_account",
      accessToken: "test_token",
      verifyToken: "test_verify",
      isActive: true,
    },
  });
  console.log("WhatsApp config created");

  // AI config (Gemini placeholder — key set later)
  await p.aIConfig.upsert({
    where: { workspaceId: ws.id },
    update: {},
    create: {
      workspaceId: ws.id,
      provider: "GEMINI",
      model: "gemini-2.0-flash",
      apiKey: "PLACEHOLDER_SET_LATER",
    },
  });
  console.log("AI config created (Gemini)");

  // Retell config
  await p.retellConfig.upsert({
    where: { workspaceId: ws.id },
    update: {},
    create: {
      workspaceId: ws.id,
      apiKey: "test_retell_key",
      agentId: "test_agent_123",
      fromNumber: "+15551234567",
    },
  });
  console.log("Retell config created");

  console.log("\n=== SEED COMPLETE ===");
  console.log("Workspace ID:", ws.id);
  console.log("Use this ID for simulation tests.\n");

  await p.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
