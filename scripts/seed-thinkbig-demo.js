#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const bcrypt = require("bcryptjs");
const pdf = require("pdf-parse");
const { PrismaClient } = require("@prisma/client");

const OpenAIImport = require("openai");
const OpenAI = OpenAIImport.default || OpenAIImport;

const ROOT_DIR = path.resolve(__dirname, "..");
const DEMO_DIR = path.join(ROOT_DIR, "data", "demo", "thinkbigpropmgmt");
const KNOWLEDGE_DIR = path.join(DEMO_DIR, "knowledge-base");
const KNOWLEDGE_FILES_DIR = path.join(KNOWLEDGE_DIR, "files");
const ASSET_FILES_DIR = path.join(DEMO_DIR, "assets", "files");
const PROMPTS_DIR = path.join(DEMO_DIR, "setup", "prompts");
const DATABASE_DIR = path.join(DEMO_DIR, "database");
const DEFAULT_SEQUENCE_PATH = path.join(
  DATABASE_DIR,
  "default-follow-up-sequence.json"
);

const CHUNK_SIZE = 700;
const CHUNK_OVERLAP = 100;

const DEFAULT_WORKSPACE_NAME = "ThinkBig Property Management Demo";
const DEFAULT_WORKSPACE_SLUG = "thinkbig-property-management-demo";
const DEFAULT_EMAIL = "demo@thinkbigpropmgmt.in";
const DEFAULT_LOGIN_ID = "thinkbig-demo";
const DEFAULT_KNOWLEDGE_BASE_NAME = "ThinkBig Demo KB";

const BUSINESS_DESCRIPTION =
  "ThinkBig Property Management is a premium Hyderabad real-estate advisory and property-management brand focused on curated shortlists, NRI support, guided site visits, and owner-side property-management help.";

const BUSINESS_PROFILE = {
  description: BUSINESS_DESCRIPTION,
  businessType: "Premium real estate advisory and property management",
  targetAudience:
    "Luxury home buyers, NRI investors, and property owners in Hyderabad",
  offerSummary:
    "Project shortlisting, site-visit coordination, NRI investment guidance, and property-management support",
  valueProposition:
    "High-context advisory, premium inventory access, risk-aware guidance, and smooth booking coordination",
  toneGuidelines: [
    "Warm, polished, consultative",
    "One question at a time",
    "Never pushy",
    "Confident on public facts, careful on legal and financial specifics",
  ].join("\n"),
  bookingInstructions: [
    "Offer a consultation when the lead shows clear project interest, asks for a site visit, asks for a callback, or requests property-management help.",
    "Collect name, phone, budget, location preference, and preferred time slot.",
    "If the user wants a call instead of chat, book a callback instead of over-chatting.",
  ].join("\n"),
  escalationInstructions: [
    "Escalate for final price negotiation.",
    "Escalate for legal verification questions.",
    "Escalate for tax, TDS, FEMA, or power-of-attorney specifics.",
    "Escalate if the user asks for exact current inventory or a custom payment plan.",
  ].join("\n"),
  prohibitedClaims: [
    "Do not guarantee appreciation",
    "Do not guarantee loan approval",
    "Do not claim live inventory or discounts unless confirmed by a human",
    "Do not present legal or tax content as professional advice",
  ],
  supportedLanguages: ["English", "Hindi"],
  timezone: "Asia/Kolkata",
};

const AGENT_ARCHITECTURE = {
  orchestration: {
    useLeadMemory: true,
    useKnowledgeBase: true,
    useBusinessAssets: true,
    useTemporalContext: true,
    requireApprovedTemplateOutside24h: true,
  },
  whatsappQualification: {
    enabled: true,
    allowKnowledgeBaseLookup: true,
    allowAssetSelection: true,
    allowAutoBooking: true,
    allowSequenceEnrollment: true,
    allowHumanHandoff: true,
    allowCrmSyncOnQualified: true,
  },
  whatsappFollowUp: {
    enabled: true,
    allowAiGeneratedFreeText: true,
    allowTemplateVariableGeneration: true,
    allowAssetSelection: true,
    allowTemplateSendOutside24h: true,
    allowHumanHandoff: true,
  },
  vapiVoice: {
    enabled: true,
    allowKnowledgeBaseTool: true,
    allowBookingTool: true,
    allowHumanHandoffTool: true,
    allowLeadStatusTool: true,
    allowEndCallTool: true,
  },
};

const bootstrapArgs = parseArgs(process.argv.slice(2));

loadEnvFile(".env");
loadEnvFile(".env.local", { override: true });
if (bootstrapArgs["demo-env-file"] || bootstrapArgs["env-file"]) {
  loadEnvFile(String(bootstrapArgs["demo-env-file"] || bootstrapArgs["env-file"]), {
    override: true,
  });
}

const prisma = new PrismaClient();

main()
  .catch((error) => {
    console.error("\nThinkBig demo seed failed:");
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const useMockProviders = readBoolean(args["use-mock-providers"], false);
  const email = readString(args.email, process.env.THINKBIG_DEMO_EMAIL) || DEFAULT_EMAIL;
  const loginId =
    readString(args["login-id"], process.env.THINKBIG_DEMO_LOGIN_ID) ||
    DEFAULT_LOGIN_ID;
  const passwordFromInput =
    readString(args.password, process.env.THINKBIG_DEMO_PASSWORD) || null;
  const password = passwordFromInput || generatePassword();
  const shouldUpdatePassword = readBoolean(args["update-password"], true);
  const workspaceName =
    readString(args["workspace-name"], process.env.THINKBIG_DEMO_WORKSPACE_NAME) ||
    DEFAULT_WORKSPACE_NAME;
  const workspaceSlug =
    readString(args["workspace-slug"], process.env.THINKBIG_DEMO_WORKSPACE_SLUG) ||
    DEFAULT_WORKSPACE_SLUG;

  const provider = normalizeChatProvider(
    readString(args.provider, process.env.THINKBIG_DEMO_LLM_PROVIDER) || "GITHUB"
  );
  const model =
    readString(args.model, process.env.THINKBIG_DEMO_LLM_MODEL) ||
    defaultChatModel(provider);
  const apiKey =
    readString(args["api-key"], process.env.THINKBIG_DEMO_LLM_API_KEY) ||
    (useMockProviders ? `mock_${provider.toLowerCase()}` : "");

  const embeddingProvider = normalizeEmbeddingProvider(
    readString(
      args["embedding-provider"],
      process.env.THINKBIG_DEMO_EMBEDDING_PROVIDER
    ) || "OPENAI"
  );
  const embeddingModel =
    readString(args["embedding-model"], process.env.THINKBIG_DEMO_EMBEDDING_MODEL) ||
    defaultEmbeddingModel(embeddingProvider);
  const embeddingApiKey =
    readString(args["embedding-api-key"], process.env.THINKBIG_DEMO_EMBEDDING_API_KEY) ||
    (useMockProviders ? `mock_${embeddingProvider.toLowerCase()}` : null);
  const shouldIndexKnowledge = readBoolean(
    args["index-knowledge"],
    Boolean(embeddingApiKey)
  );
  const seedWhatsApp = Boolean(
    readString(args["whatsapp-access-token"], process.env.THINKBIG_DEMO_WHATSAPP_ACCESS_TOKEN) &&
      readString(args["whatsapp-phone-number-id"], process.env.THINKBIG_DEMO_WHATSAPP_PHONE_NUMBER_ID) &&
      readString(args["whatsapp-business-account-id"], process.env.THINKBIG_DEMO_WHATSAPP_BUSINESS_ACCOUNT_ID) &&
      readString(args["whatsapp-verify-token"], process.env.THINKBIG_DEMO_WHATSAPP_VERIFY_TOKEN)
  );
  const activateSequence = readBoolean(
    args["activate-sequence"],
    readBoolean(process.env.THINKBIG_DEMO_ACTIVATE_SEQUENCE, false)
  );

  assertDatabaseUrlPresent();

  console.log("Seeding ThinkBig demo workspace...");
  console.log(`- user: ${email}`);
  console.log(`- login id: ${loginId}`);
  console.log(`- workspace: ${workspaceName}`);
  console.log(`- chat provider/model: ${provider} / ${model}`);
  console.log(
    `- embeddings: ${embeddingProvider} / ${embeddingModel} ${
      embeddingApiKey ? "(key available)" : "(key missing)"
    }`
  );
  console.log(`- knowledge indexing: ${shouldIndexKnowledge ? "yes" : "no"}`);

  const user = await upsertUser({
    name: "ThinkBig Demo Admin",
    email,
    loginId,
    password,
    shouldUpdatePassword,
  });
  const workspace = await upsertWorkspace({
    name: workspaceName,
    slug: workspaceSlug,
    ownerId: user.id,
  });
  await upsertMembership({ workspaceId: workspace.id, userId: user.id });
  await upsertAIConfig({
    workspaceId: workspace.id,
    provider,
    apiKey,
    model,
    embeddingProvider,
    embeddingApiKey,
    embeddingModel,
  });
  await upsertVapiConfig({ workspaceId: workspace.id, workspaceName });

  if (seedWhatsApp) {
    await upsertWhatsAppConfig({ workspaceId: workspace.id, args });
  }

  const knowledgeBase = await seedKnowledgeBase({
    workspaceId: workspace.id,
    embeddingProvider,
    embeddingApiKey,
    embeddingModel,
    shouldIndexKnowledge,
  });
  const assetCount = await seedBusinessAssets(workspace.id);
  const defaultSequence = await seedDefaultSequence(workspace.id, {
    activateSequence,
  });
  const leadCount = await seedLeads(workspace.id);

  console.log("\nThinkBig demo seed complete.");
  console.log(`- workspace id: ${workspace.id}`);
  console.log(`- knowledge base: ${knowledgeBase.name}`);
  console.log(`- assets seeded: ${assetCount}`);
  console.log(
    `- default sequence: ${defaultSequence.name} (${defaultSequence.isActive ? "active" : "inactive"})`
  );
  console.log(`- test leads seeded: ${leadCount}`);
  console.log(`- login: ${loginId} or ${email}`);
  console.log(`- password: ${password}`);

  if (!passwordFromInput) {
    console.log(
      "\nA password was generated and saved. Store it now; rerunning without --password will rotate it."
    );
  }

  if (!apiKey && provider !== "GITHUB") {
    console.log(
      "\nChat AI is not connected yet. Add the LLM provider key in Dashboard -> Settings -> AI before expecting real chatbot replies."
    );
  } else if (!apiKey && provider === "GITHUB") {
    console.log(
      "\nGitHub Copilot chat is not connected yet. Use the GitHub device-login card in Dashboard -> Settings -> AI."
    );
  }

  if (!embeddingApiKey) {
    console.log(
      "\nKnowledge documents were loaded with inline content but not vector-indexed. Add an OpenAI or OpenRouter embedding key, then save AI settings or rerun this script with --embedding-api-key."
    );
  }

  if (!seedWhatsApp) {
    console.log(
      "\nWhatsApp was left unconfigured. Add real Meta WhatsApp credentials in Dashboard -> Settings before testing inbound production WhatsApp."
    );
  }

  if (!activateSequence) {
    console.log(
      "\nThe default follow-up sequence was seeded inactive. Activate it after WhatsApp and calling are configured, or rerun with --activate-sequence true."
    );
  }
}

async function upsertUser({ name, email, loginId, password, shouldUpdatePassword }) {
  const hashedPassword = await bcrypt.hash(password, 12);
  const existingByLoginId = await prisma.user.findUnique({
    where: { loginId },
    select: { id: true, email: true },
  });

  if (existingByLoginId && existingByLoginId.email !== email) {
    throw new Error(
      `Login id "${loginId}" is already used by ${existingByLoginId.email}. Choose another --login-id.`
    );
  }

  return prisma.user.upsert({
    where: { email },
    create: {
      name,
      email,
      loginId,
      emailVerified: new Date(),
      hashedPassword,
      isSuperAdmin: false,
    },
    update: {
      name,
      loginId,
      emailVerified: new Date(),
      ...(shouldUpdatePassword ? { hashedPassword } : {}),
    },
  });
}

async function upsertWorkspace({ name, slug, ownerId }) {
  const existing = await prisma.workspace.findUnique({
    where: { slug },
    select: { metadata: true },
  });
  const metadata = {
    ...(isPlainObject(existing?.metadata) ? existing.metadata : {}),
    description: BUSINESS_DESCRIPTION,
    businessProfile: BUSINESS_PROFILE,
    agentArchitecture: AGENT_ARCHITECTURE,
    vapiManagementMode: "managed_in_app",
    demo: {
      account: "thinkbigpropmgmt",
      sourceSite: "https://thinkbigpropmgmt.in/",
      seededAt: new Date().toISOString(),
      setupVersion: 1,
    },
  };

  return prisma.workspace.upsert({
    where: { slug },
    create: {
      name,
      slug,
      ownerId,
      metadata,
    },
    update: {
      name,
      ownerId,
      metadata,
    },
  });
}

async function upsertMembership({ workspaceId, userId }) {
  await prisma.workspaceMember.upsert({
    where: { workspaceId_userId: { workspaceId, userId } },
    create: {
      workspaceId,
      userId,
      role: "OWNER",
    },
    update: {
      role: "OWNER",
    },
  });
}

async function upsertAIConfig({
  workspaceId,
  provider,
  apiKey,
  model,
  embeddingProvider,
  embeddingApiKey,
  embeddingModel,
}) {
  const chatSystemPrompt = readRequiredFile(
    path.join(PROMPTS_DIR, "whatsapp-chat-prompt.txt")
  );
  const followUpPrompt = readRequiredFile(
    path.join(PROMPTS_DIR, "whatsapp-follow-up-prompt.txt")
  );
  const existing = await prisma.aIConfig.findUnique({
    where: { workspaceId },
    select: {
      provider: true,
      embeddingProvider: true,
    },
  });
  const updateData = {
    provider,
    model,
    embeddingProvider,
    embeddingModel,
    chatSystemPrompt,
    followUpPrompt,
  };

  if (apiKey || existing?.provider !== provider) {
    updateData.apiKey = apiKey || "";
  }

  if (embeddingApiKey || existing?.embeddingProvider !== embeddingProvider) {
    updateData.embeddingApiKey = embeddingApiKey || null;
  }

  await prisma.aIConfig.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      provider,
      apiKey,
      model,
      embeddingProvider,
      embeddingApiKey,
      embeddingModel,
      chatSystemPrompt,
      followUpPrompt,
    },
    update: updateData,
  });
}

async function upsertVapiConfig({ workspaceId, workspaceName }) {
  const systemPrompt = readRequiredFile(
    path.join(PROMPTS_DIR, "vapi-system-prompt.txt")
  );
  const vapiApiKey = readString(undefined, process.env.THINKBIG_DEMO_VAPI_API_KEY);
  const updateData = {
    assistantName: `${workspaceName} Voice Agent`,
    modelProvider: "openai",
    modelName: "gpt-4o",
    voiceProvider: "vapi",
    voiceId: "Elliot",
    transcriberProvider: "deepgram",
    transcriberModel: "nova-3",
    language: "en",
    firstMessage:
      "Hi, this is ThinkBig Property Management. I can help with premium home shortlisting, NRI investment guidance, or property-management support.",
    voicemailMessage:
      "Hi, this is ThinkBig Property Management. We will follow up with the right details shortly.",
    endCallMessage: "Thank you. A ThinkBig advisor will follow up with the next step.",
    systemPrompt,
    customKeywords: ["Kokapet", "Neopolis", "NRI", "site visit"],
    customKeyterms: ["ThinkBig", "Hyderabad", "Financial District"],
    isActive: false,
  };

  if (vapiApiKey) {
    updateData.apiKey = vapiApiKey;
  }

  await prisma.vapiConfig.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      apiKey: vapiApiKey || "",
      ...updateData,
    },
    update: updateData,
  });
}

async function upsertWhatsAppConfig({ workspaceId, args }) {
  const accessToken = readString(
    args["whatsapp-access-token"],
    process.env.THINKBIG_DEMO_WHATSAPP_ACCESS_TOKEN
  );
  const phoneNumberId = readString(
    args["whatsapp-phone-number-id"],
    process.env.THINKBIG_DEMO_WHATSAPP_PHONE_NUMBER_ID
  );
  const businessAccountId = readString(
    args["whatsapp-business-account-id"],
    process.env.THINKBIG_DEMO_WHATSAPP_BUSINESS_ACCOUNT_ID
  );
  const verifyToken = readString(
    args["whatsapp-verify-token"],
    process.env.THINKBIG_DEMO_WHATSAPP_VERIFY_TOKEN
  );

  await prisma.whatsAppConfig.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      accessToken,
      phoneNumberId,
      businessAccountId,
      verifyToken,
      webhookSecret: readString(args["whatsapp-webhook-secret"]) || null,
      displayPhoneNumber:
        readString(args["whatsapp-display-phone"], process.env.THINKBIG_DEMO_WHATSAPP_DISPLAY_PHONE) ||
        null,
      isActive: true,
    },
    update: {
      accessToken,
      phoneNumberId,
      businessAccountId,
      verifyToken,
      webhookSecret: readString(args["whatsapp-webhook-secret"]) || null,
      displayPhoneNumber:
        readString(args["whatsapp-display-phone"], process.env.THINKBIG_DEMO_WHATSAPP_DISPLAY_PHONE) ||
        null,
      isActive: true,
    },
  });
}

async function seedKnowledgeBase({
  workspaceId,
  embeddingProvider,
  embeddingApiKey,
  embeddingModel,
  shouldIndexKnowledge,
}) {
  const knowledgeBase = await prisma.knowledgeBase.upsert({
    where: {
      id:
        (await prisma.knowledgeBase.findFirst({
          where: { workspaceId, name: DEFAULT_KNOWLEDGE_BASE_NAME },
          select: { id: true },
        }))?.id || "__missing_demo_kb__",
    },
    create: {
      workspaceId,
      name: DEFAULT_KNOWLEDGE_BASE_NAME,
      description:
        "ThinkBig demo knowledge base covering premium Hyderabad buying, NRI investment, property-management support, qualification rules, and a Trilight brochure.",
    },
    update: {
      name: DEFAULT_KNOWLEDGE_BASE_NAME,
      description:
        "ThinkBig demo knowledge base covering premium Hyderabad buying, NRI investment, property-management support, qualification rules, and a Trilight brochure.",
    },
  });

  await prisma.knowledgeDocument.deleteMany({
    where: { knowledgeBaseId: knowledgeBase.id },
  });

  const manifestRows = parseCsvFile(
    path.join(KNOWLEDGE_DIR, "document-manifest.csv")
  );
  let readyCount = 0;

  for (const row of manifestRows) {
    const filePath = path.join(KNOWLEDGE_FILES_DIR, row.file_name);
    const buffer = fs.readFileSync(filePath);
    const sourceType = normalizeDocumentSource(row.source_type);
    const extractedText = await extractDocumentText({
      sourceType,
      fileName: row.file_name,
      buffer,
    });
    const doc = await prisma.knowledgeDocument.create({
      data: {
        knowledgeBaseId: knowledgeBase.id,
        title: row.title,
        label: row.label || null,
        guide: row.guide || null,
        sourceType,
        content: extractedText,
        fileName: row.file_name,
        fileSize: buffer.byteLength,
        mimeType: inferMimeType(row.file_name),
        status: shouldIndexKnowledge ? "PROCESSING" : "PROCESSING",
      },
    });

    if (shouldIndexKnowledge) {
      await indexDocument({
        documentId: doc.id,
        sourceType,
        title: row.title,
        label: row.label || null,
        guide: row.guide || null,
        fileName: row.file_name,
        mimeType: inferMimeType(row.file_name),
        text: extractedText,
        embeddingProvider,
        embeddingApiKey,
        embeddingModel,
      });
      readyCount += 1;
    }
  }

  if (shouldIndexKnowledge) {
    console.log(`- knowledge documents indexed: ${readyCount}/${manifestRows.length}`);
  } else {
    console.log(`- knowledge documents loaded: ${manifestRows.length}`);
  }

  return knowledgeBase;
}

async function seedBusinessAssets(workspaceId) {
  const rows = parseCsvFile(
    path.join(DEMO_DIR, "assets", "descriptions", "image-description-manifest.csv")
  );
  const titles = rows.map((row) => row.title);

  await prisma.businessAsset.deleteMany({
    where: { workspaceId, title: { in: titles } },
  });

  for (const row of rows) {
    const filePath = path.join(ASSET_FILES_DIR, row.local_file);
    const stats = fs.statSync(filePath);

    await prisma.businessAsset.create({
      data: {
        workspaceId,
        title: row.title,
        description: row.description || null,
        usageGuide: row.usage_guide || null,
        assetType: "IMAGE",
        fileUrl: row.source_url,
        fileName: row.local_file,
        fileSize: stats.size,
        mimeType: inferMimeType(row.local_file),
        tags: splitTags(row.tags),
        isActive: true,
      },
    });
  }

  return rows.length;
}

async function seedDefaultSequence(workspaceId, options = {}) {
  const fixture = JSON.parse(readRequiredFile(DEFAULT_SEQUENCE_PATH));
  const flowData = fixture.flowData || { nodes: [], edges: [] };
  const flowNodes = Array.isArray(flowData.nodes) ? flowData.nodes : [];
  const shouldActivate = Boolean(options.activateSequence || fixture.isActive);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.sequence.findFirst({
      where: {
        workspaceId,
        name: fixture.name,
      },
      select: { id: true },
    });

    let sequence;
    const sequenceData = {
      name: fixture.name,
      description: fixture.description || null,
      isDefault: fixture.isDefault !== false,
      isActive: shouldActivate,
      flowData,
    };

    if (existing) {
      sequence = await tx.sequence.update({
        where: { id: existing.id },
        data: sequenceData,
      });
      await tx.sequenceNode.deleteMany({
        where: { sequenceId: existing.id },
      });
    } else {
      sequence = await tx.sequence.create({
        data: {
          workspaceId,
          ...sequenceData,
        },
      });
    }

    if (sequence.isDefault) {
      await tx.sequence.updateMany({
        where: {
          workspaceId,
          isDefault: true,
          NOT: { id: sequence.id },
        },
        data: { isDefault: false },
      });
    }

    for (let index = 0; index < flowNodes.length; index += 1) {
      const node = flowNodes[index] || {};
      await tx.sequenceNode.create({
        data: {
          sequenceId: sequence.id,
          nodeId: node.id,
          type: toDbSequenceNodeType(node.type),
          config: isPlainObject(node.data) ? node.data : {},
          position: isPlainObject(node.position) ? node.position : { x: 0, y: 0 },
          order: index,
        },
      });
    }

    return sequence;
  });
}

async function seedLeads(workspaceId) {
  const rows = parseCsvFile(path.join(DEMO_DIR, "tests", "test-leads.csv"));

  for (const row of rows) {
    const lead = await prisma.lead.upsert({
      where: {
        workspaceId_whatsappPhone: {
          workspaceId,
          whatsappPhone: normalizePhone(row.phone),
        },
      },
      create: {
        workspaceId,
        whatsappPhone: normalizePhone(row.phone),
        whatsappName: row.lead_name,
        name: row.lead_name,
        status: leadStatusFor(row.segment),
        score: leadScoreFor(row.segment),
        tags: [
          "demo",
          row.segment,
          row.intent,
          row.preferred_area,
          row.channel_start,
        ].filter(Boolean),
        metadata: leadMetadata(row),
      },
      update: {
        whatsappName: row.lead_name,
        name: row.lead_name,
        status: leadStatusFor(row.segment),
        score: leadScoreFor(row.segment),
        tags: [
          "demo",
          row.segment,
          row.intent,
          row.preferred_area,
          row.channel_start,
        ].filter(Boolean),
        metadata: leadMetadata(row),
      },
    });

    await prisma.leadMemory.upsert({
      where: { leadId: lead.id },
      create: {
        workspaceId,
        leadId: lead.id,
        summary: `${row.lead_name} is a ${row.segment} lead. Intent: ${row.intent}. Preferred area: ${row.preferred_area}.`,
        latestUserIntent: row.intent,
        relationshipStage: "demo_seeded",
        nextBestAction: nextBestActionFor(row),
        lastChannel: row.channel_start,
        extractedFacts: leadMetadata(row),
        openQuestions: openQuestionsFor(row),
      },
      update: {
        summary: `${row.lead_name} is a ${row.segment} lead. Intent: ${row.intent}. Preferred area: ${row.preferred_area}.`,
        latestUserIntent: row.intent,
        relationshipStage: "demo_seeded",
        nextBestAction: nextBestActionFor(row),
        lastChannel: row.channel_start,
        extractedFacts: leadMetadata(row),
        openQuestions: openQuestionsFor(row),
      },
    });

    await ensureDemoConversation({
      workspaceId,
      leadId: lead.id,
      leadName: row.lead_name,
      starterMessage: starterMessageFor(row),
      channel: row.channel_start === "Vapi" ? "AI_CALL" : "WHATSAPP",
    });
  }

  return rows.length;
}

async function ensureDemoConversation({
  workspaceId,
  leadId,
  leadName,
  starterMessage,
  channel,
}) {
  const existingConversation = await prisma.conversation.findFirst({
    where: { workspaceId, leadId, channel },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });

  if (existingConversation) {
    return;
  }

  await prisma.conversation.create({
    data: {
      workspaceId,
      leadId,
      channel,
      isActive: true,
      isAiEnabled: true,
      messages: {
        create: [
          {
            role: "USER",
            content: starterMessage,
            metadata: {
              demoSeeded: true,
              leadName,
            },
          },
        ],
      },
    },
  });
}

async function indexDocument({
  documentId,
  sourceType,
  title,
  label,
  guide,
  fileName,
  mimeType,
  text,
  embeddingProvider,
  embeddingApiKey,
  embeddingModel,
}) {
  if (!embeddingApiKey) {
    throw new Error("Embedding API key is required when --index-knowledge is enabled.");
  }

  const normalizedText =
    sourceType === "CSV"
      ? text
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line, index) => `Row ${index + 1}: ${line}`)
          .join("\n")
      : normalizeText(text);
  const chunks = splitIntoChunks(normalizedText, CHUNK_SIZE, CHUNK_OVERLAP);
  const embeddings = await generateEmbeddings({
    provider: embeddingProvider,
    apiKey: embeddingApiKey,
    model: embeddingModel,
    texts: chunks,
  });

  if (embeddings.length !== chunks.length) {
    throw new Error(
      `Embedding count mismatch for ${title}: expected ${chunks.length}, got ${embeddings.length}.`
    );
  }

  await prisma.documentChunk.deleteMany({ where: { documentId } });

  for (let index = 0; index < chunks.length; index += 1) {
    const vectorLiteral = toVectorLiteral(embeddings[index]);
    const metadata = JSON.stringify({
      chunkIndex: index,
      totalChunks: chunks.length,
      title,
      label,
      guide,
      sourceType,
      fileName,
      mimeType,
    });

    await prisma.$executeRaw`
      INSERT INTO "DocumentChunk" (id, "documentId", content, embedding, metadata, "chunkIndex")
      VALUES (
        ${`chunk_${documentId}_${index}`},
        ${documentId},
        ${chunks[index]},
        ${vectorLiteral}::vector,
        ${metadata}::jsonb,
        ${index}
      )
    `;
  }

  await prisma.knowledgeDocument.update({
    where: { id: documentId },
    data: { status: "READY", chunkCount: chunks.length },
  });
}

async function generateEmbeddings({ provider, apiKey, model, texts }) {
  if (texts.length === 0) {
    return [];
  }

  if (apiKey.toLowerCase().startsWith("mock_")) {
    return texts.map(generateMockEmbedding);
  }

  const client = new OpenAI({
    apiKey,
    ...(provider === "OPENROUTER"
      ? { baseURL: "https://openrouter.ai/api/v1" }
      : {}),
  });
  const response = await client.embeddings.create({
    model,
    input: texts,
  });

  const data = Array.isArray(response.data) ? response.data : [];
  return data
    .slice()
    .sort((a, b) => a.index - b.index)
    .map((item) => item.embedding);
}

async function extractDocumentText({ sourceType, fileName, buffer }) {
  if (sourceType === "PDF") {
    const parsed = await pdf(buffer);
    const text = normalizeText(parsed.text || "");
    if (!text) {
      throw new Error(
        `${fileName} did not contain extractable PDF text. Use a text-based PDF for the demo knowledge base.`
      );
    }
    return text;
  }

  return buffer.toString("utf8");
}

function parseCsvFile(filePath) {
  const text = readRequiredFile(filePath);
  const rows = parseCsv(text);
  const [headers, ...records] = rows;

  return records
    .filter((record) => record.some((value) => value.trim()))
    .map((record) => {
      const row = {};
      headers.forEach((header, index) => {
        row[header] = record[index] || "";
      });
      return row;
    });
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"' && inQuotes && next === '"') {
      field += '"';
      index += 1;
      continue;
    }

    if (char === '"') {
      inQuotes = !inQuotes;
      continue;
    }

    if (char === "," && !inQuotes) {
      row.push(field);
      field = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") {
        index += 1;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      continue;
    }

    field += char;
  }

  row.push(field);
  rows.push(row);

  return rows;
}

function parseArgs(argv) {
  const args = {};

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith("--")) {
      continue;
    }

    const raw = token.slice(2);
    if (raw.includes("=")) {
      const [key, ...rest] = raw.split("=");
      args[key] = rest.join("=");
      continue;
    }

    const next = argv[index + 1];
    if (!next || next.startsWith("--")) {
      args[raw] = true;
      continue;
    }

    args[raw] = next;
    index += 1;
  }

  return args;
}

function loadEnvFile(fileName, options = {}) {
  const filePath = path.join(ROOT_DIR, fileName);
  if (!fs.existsSync(filePath)) {
    return;
  }

  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) {
      continue;
    }

    const index = trimmed.indexOf("=");
    const key = trimmed.slice(0, index).trim();
    let value = trimmed.slice(index + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (options.override || !process.env[key]) {
      process.env[key] = value;
    }
  }
}

function readString(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return null;
}

function readBoolean(value, fallback) {
  if (value === undefined || value === null) {
    return fallback;
  }

  if (value === true || value === false) {
    return value;
  }

  const normalized = String(value).trim().toLowerCase();
  if (["1", "true", "yes", "y", "on"].includes(normalized)) {
    return true;
  }
  if (["0", "false", "no", "n", "off"].includes(normalized)) {
    return false;
  }

  return fallback;
}

function assertDatabaseUrlPresent() {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is required. Set it in .env or in the shell before running the demo seed."
    );
  }
}

function normalizeChatProvider(value) {
  const provider = String(value || "").trim().toUpperCase();
  if (
    ["OPENAI", "ANTHROPIC", "GEMINI", "GITHUB", "GITHUB_MODELS", "OPENROUTER"].includes(
      provider
    )
  ) {
    return provider;
  }
  return "GITHUB";
}

function normalizeEmbeddingProvider(value) {
  return String(value || "").trim().toUpperCase() === "OPENROUTER"
    ? "OPENROUTER"
    : "OPENAI";
}

function normalizeDocumentSource(value) {
  const source = String(value || "").trim().toUpperCase();
  if (["TEXT", "PDF", "CSV", "TXT", "URL"].includes(source)) {
    return source;
  }
  return "TEXT";
}

function toDbSequenceNodeType(type) {
  const normalized = String(type || "")
    .trim()
    .toLowerCase();
  const map = {
    trigger: "TRIGGER",
    wait: "WAIT",
    sendmessage: "SEND_MESSAGE",
    scheduledmessage: "SCHEDULED_MESSAGE",
    aicall: "AI_CALL",
    end: "END",
  };

  if (map[normalized]) {
    return map[normalized];
  }

  const upper = String(type || "")
    .trim()
    .toUpperCase();
  if (["TRIGGER", "WAIT", "SEND_MESSAGE", "SCHEDULED_MESSAGE", "AI_CALL", "END"].includes(upper)) {
    return upper;
  }

  throw new Error(`Unsupported sequence node type in demo fixture: ${type}`);
}

function defaultChatModel(provider) {
  if (provider === "GITHUB") return "gpt-5-mini";
  if (provider === "GITHUB_MODELS") return "openai/gpt-5-mini";
  if (provider === "OPENROUTER") return "openai/gpt-5-mini";
  if (provider === "GEMINI") return "gemini-pro";
  if (provider === "ANTHROPIC") return "claude-sonnet-4-20250514";
  return "gpt-4o";
}

function defaultEmbeddingModel(provider) {
  return provider === "OPENROUTER"
    ? "openai/text-embedding-3-small"
    : "text-embedding-3-small";
}

function inferMimeType(fileName) {
  const ext = path.extname(fileName).toLowerCase();
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".csv") return "text/csv";
  if (ext === ".txt") return "text/plain";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".png") return "image/png";
  return "application/octet-stream";
}

function readRequiredFile(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Required demo file is missing: ${filePath}`);
  }
  return fs.readFileSync(filePath, "utf8");
}

function splitTags(value) {
  return String(value || "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function normalizePhone(phone) {
  return String(phone || "").replace(/[^\d+]/g, "");
}

function leadStatusFor(segment) {
  if (String(segment).includes("Luxury Buyer")) return "INTERESTED";
  if (String(segment).includes("NRI Investor")) return "INTERESTED";
  if (String(segment).includes("Owner")) return "QUALIFYING";
  return "QUALIFYING";
}

function leadScoreFor(segment) {
  const normalized = String(segment || "").toLowerCase();
  if (normalized.includes("ultra")) return 82;
  if (normalized.includes("luxury")) return 76;
  if (normalized.includes("nri")) return 72;
  if (normalized.includes("owner")) return 58;
  return 64;
}

function leadMetadata(row) {
  return {
    demo: true,
    segment: row.segment,
    budgetInrCrore: Number(row.budget_inr_crore || 0),
    intent: row.intent,
    preferredArea: row.preferred_area,
    preferredConfiguration: row.preferred_configuration,
    channelStart: row.channel_start,
    notes: row.notes,
  };
}

function nextBestActionFor(row) {
  if (String(row.intent).toLowerCase().includes("property management")) {
    return "Ask what management support they need: tenant search, rent collection, maintenance, or reporting.";
  }
  if (String(row.segment).toLowerCase().includes("nri")) {
    return "Offer a remote shortlist consultation and confirm investment horizon.";
  }
  return "Ask for budget, area, configuration, and preferred consultation or site-visit time.";
}

function openQuestionsFor(row) {
  if (String(row.intent).toLowerCase().includes("property management")) {
    return ["Property type", "Current occupancy", "Management support needed"];
  }
  return ["Timeline", "End-use versus investment", "Preferred consultation slot"];
}

function starterMessageFor(row) {
  if (String(row.intent).toLowerCase().includes("property management")) {
    return `Hi, I own a property in ${row.preferred_area}. Can ThinkBig help manage tenants and maintenance?`;
  }
  if (String(row.segment).toLowerCase().includes("nri")) {
    return `Hi, I am an NRI looking to invest around ${row.budget_inr_crore} crore in ${row.preferred_area}. Can you shortlist good options?`;
  }
  return `Hi, I am looking for a ${row.preferred_configuration} in ${row.preferred_area} around ${row.budget_inr_crore} crore. Can you suggest options?`;
}

function normalizeText(text) {
  return String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/\t/g, " ")
    .replace(/[ ]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function splitIntoChunks(text, chunkSize, overlap) {
  const chunks = [];
  const sentences = text.split(/(?<=[.!?\n])\s+/);
  let currentChunk = "";

  for (const sentence of sentences) {
    const next = currentChunk ? `${currentChunk} ${sentence}` : sentence;

    if (next.length > chunkSize && currentChunk) {
      chunks.push(currentChunk.trim());
      const overlapSlice = currentChunk.slice(
        Math.max(0, currentChunk.length - overlap)
      );
      currentChunk = `${overlapSlice} ${sentence}`.trim();
    } else {
      currentChunk = next;
    }
  }

  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  return chunks.filter(Boolean);
}

function toVectorLiteral(embedding) {
  return `[${embedding.join(",")}]`;
}

function generateMockEmbedding(text) {
  const vector = Array(1536).fill(0);
  const tokens = String(text || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1);

  if (tokens.length === 0) {
    return vector;
  }

  tokens.forEach((token, tokenIndex) => {
    let hash = 0;
    for (let index = 0; index < token.length; index += 1) {
      hash = (hash * 31 + token.charCodeAt(index) + tokenIndex) >>> 0;
    }

    for (let offset = 0; offset < 6; offset += 1) {
      const vectorIndex = (hash + offset * 257) % vector.length;
      const sign = ((hash >> offset) & 1) === 0 ? 1 : -1;
      vector[vectorIndex] += sign * (((hash >> (offset + 3)) & 7) + 1);
    }
  });

  const magnitude =
    Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0)) || 1;
  return vector.map((value) => value / magnitude);
}

function generatePassword() {
  return `ThinkBig-${crypto.randomBytes(9).toString("base64url")}`;
}

function isPlainObject(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
