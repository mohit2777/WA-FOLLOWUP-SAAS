-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "vector";

-- CreateEnum
CREATE TYPE "InviteStatus" AS ENUM ('PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED');

-- CreateEnum
CREATE TYPE "MemberRole" AS ENUM ('OWNER', 'ADMIN', 'MEMBER');

-- CreateEnum
CREATE TYPE "CalendarProvider" AS ENUM ('GOOGLE', 'OUTLOOK', 'CALENDLY');

-- CreateEnum
CREATE TYPE "LLMProvider" AS ENUM ('OPENAI', 'ANTHROPIC', 'GEMINI', 'GITHUB', 'GITHUB_MODELS', 'GROQ', 'OPENROUTER');

-- CreateEnum
CREATE TYPE "EmbeddingProvider" AS ENUM ('OPENAI', 'OPENROUTER');

-- CreateEnum
CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'QUALIFYING', 'QUALIFIED', 'INTERESTED', 'NOT_INTERESTED', 'BOOKED', 'CONVERTED', 'LOST');

-- CreateEnum
CREATE TYPE "ConversationChannel" AS ENUM ('WHATSAPP', 'AI_CALL');

-- CreateEnum
CREATE TYPE "MessageRole" AS ENUM ('USER', 'ASSISTANT', 'SYSTEM');

-- CreateEnum
CREATE TYPE "BusinessAssetType" AS ENUM ('IMAGE');

-- CreateEnum
CREATE TYPE "LeadTimelineEventType" AS ENUM ('INBOUND_MESSAGE', 'OUTBOUND_MESSAGE', 'DELIVERY_STATUS_UPDATED', 'LEAD_STATUS_UPDATED', 'BOOKING_CREATED', 'BOOKING_UPDATED', 'CALL_INITIATED', 'CALL_COMPLETED', 'CALL_SUMMARIZED', 'AUTOMATION_STATE_UPDATED', 'HANDOFF_CHANGED', 'NOTE_ADDED');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('QUEUED', 'SENT', 'DELIVERED', 'READ', 'FAILED');

-- CreateEnum
CREATE TYPE "TemplateCategory" AS ENUM ('MARKETING', 'UTILITY', 'AUTHENTICATION');

-- CreateEnum
CREATE TYPE "TemplateStatus" AS ENUM ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'PAUSED', 'DISABLED');

-- CreateEnum
CREATE TYPE "NodeType" AS ENUM ('TRIGGER', 'WAIT', 'SEND_MESSAGE', 'SCHEDULED_MESSAGE', 'AI_CALL', 'END');

-- CreateEnum
CREATE TYPE "EnrollmentStatus" AS ENUM ('ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AutomationStatus" AS ENUM ('ACTIVE', 'PAUSED', 'WAITING_FOR_REPLY', 'WAITING_FOR_CALL_RESULT', 'HANDOFF_REQUIRED', 'STOPPED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "HandoffReason" AS ENUM ('LOW_CONFIDENCE', 'NO_RAG_MATCH', 'DELIVERY_FAILURE', 'TEMPLATE_NOT_APPROVED', 'BOOKING_CONFLICT', 'CUSTOMER_REQUESTED_HUMAN', 'HIGH_VALUE_LEAD', 'COMPLIANCE_RISK');

-- CreateEnum
CREATE TYPE "AutomationJobType" AS ENUM ('PROCESS_INBOUND_MESSAGE', 'ADVANCE_SEQUENCE', 'SEND_WHATSAPP_MESSAGE', 'START_VAPI_CALL', 'PROCESS_VAPI_RESULT', 'START_AI_CALL', 'PROCESS_AI_CALL_RESULT', 'ATTEMPT_BOOKING', 'SYNC_TEMPLATE_STATUS', 'RECONCILE_WHATSAPP_MESSAGE', 'RECONCILE_VAPI_CALL', 'CRM_SYNC');

-- CreateEnum
CREATE TYPE "AutomationJobStatus" AS ENUM ('PENDING', 'LEASED', 'CANCELLED', 'SUCCEEDED', 'FAILED', 'DEAD_LETTER');

-- CreateEnum
CREATE TYPE "ProviderEventSource" AS ENUM ('WHATSAPP', 'VAPI', 'BOLNA');

-- CreateEnum
CREATE TYPE "ProviderProcessStatus" AS ENUM ('PENDING', 'PROCESSED', 'FAILED');

-- CreateEnum
CREATE TYPE "AgentTurnTraceStatus" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED');

-- CreateEnum
CREATE TYPE "CallProvider" AS ENUM ('VAPI', 'BOLNA', 'LEGACY');

-- CreateEnum
CREATE TYPE "CallStatus" AS ENUM ('INITIATED', 'RINGING', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'NO_ANSWER');

-- CreateEnum
CREATE TYPE "CallOutcome" AS ENUM ('BOOKED', 'INTERESTED', 'NOT_INTERESTED', 'CALLBACK_REQUESTED', 'VOICEMAIL');

-- CreateEnum
CREATE TYPE "BookingSource" AS ENUM ('WHATSAPP', 'VAPI', 'BOLNA', 'MANUAL');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "DocumentSource" AS ENUM ('TEXT', 'PDF', 'CSV', 'TXT', 'URL');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('PROCESSING', 'READY', 'FAILED');

-- CreateEnum
CREATE TYPE "CrmProvider" AS ENUM ('SALESFORCE', 'HUBSPOT', 'LEADSQUARED');

-- CreateEnum
CREATE TYPE "CrmSyncAction" AS ENUM ('CREATE_LEAD', 'UPDATE_LEAD', 'CREATE_CONTACT', 'CREATE_DEAL');

-- CreateEnum
CREATE TYPE "CrmSyncStatus" AS ENUM ('PENDING', 'SUCCESS', 'FAILED', 'RETRYING');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT NOT NULL,
    "loginId" TEXT,
    "emailVerified" TIMESTAMP(3),
    "hashedPassword" TEXT,
    "adminPasswordCiphertext" TEXT,
    "image" TEXT,
    "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationToken" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL
);

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailVerificationToken" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailVerificationToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Workspace" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Workspace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkspaceMember" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "MemberRole" NOT NULL DEFAULT 'MEMBER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkspaceMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkspaceInvitation" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "MemberRole" NOT NULL DEFAULT 'MEMBER',
    "token" TEXT NOT NULL,
    "invitedBy" TEXT NOT NULL,
    "status" "InviteStatus" NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkspaceInvitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsAppConfig" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "phoneNumberId" TEXT NOT NULL,
    "businessAccountId" TEXT NOT NULL,
    "wabaId" TEXT,
    "accessToken" TEXT NOT NULL,
    "verifyToken" TEXT NOT NULL,
    "webhookSecret" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "accessTokenLastCheckedAt" TIMESTAMP(3),
    "accessTokenLastRenewedAt" TIMESTAMP(3),
    "accessTokenRenewalStatus" TEXT,
    "accessTokenRenewalError" TEXT,
    "embeddedSignupCompleted" BOOLEAN NOT NULL DEFAULT false,
    "metaAppId" TEXT,
    "displayPhoneNumber" TEXT,

    CONSTRAINT "WhatsAppConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsAppTokenRenewalLog" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "whatsappConfigId" TEXT,
    "status" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "message" TEXT,
    "previousExpiresAt" TIMESTAMP(3),
    "nextExpiresAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsAppTokenRenewalLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VapiConfig" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "callingProvider" TEXT NOT NULL DEFAULT 'VAPI',
    "apiKey" TEXT,
    "publicKey" TEXT,
    "phoneNumberId" TEXT,
    "assistantName" TEXT,
    "assistantId" TEXT,
    "bolnaApiKey" TEXT,
    "bolnaAgentId" TEXT,
    "bolnaFromPhoneNumber" TEXT,
    "bolnaVoiceId" TEXT,
    "modelProvider" TEXT NOT NULL DEFAULT 'openai',
    "modelName" TEXT NOT NULL DEFAULT 'gpt-4o',
    "voiceProvider" TEXT NOT NULL DEFAULT 'vapi',
    "voiceId" TEXT NOT NULL DEFAULT 'Elliot',
    "transcriberProvider" TEXT NOT NULL DEFAULT 'deepgram',
    "transcriberModel" TEXT NOT NULL DEFAULT 'nova-3',
    "language" TEXT NOT NULL DEFAULT 'en',
    "firstMessage" TEXT,
    "voicemailMessage" TEXT,
    "endCallMessage" TEXT,
    "systemPrompt" TEXT,
    "customKeywords" TEXT[],
    "customKeyterms" TEXT[],
    "assistantLastSyncedAt" TIMESTAMP(3),
    "assistantSyncError" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VapiConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CalendarConfig" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "provider" "CalendarProvider" NOT NULL,
    "accessToken" TEXT NOT NULL,
    "refreshToken" TEXT,
    "calendarId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CalendarConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIConfig" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "provider" "LLMProvider" NOT NULL DEFAULT 'OPENAI',
    "apiKey" TEXT NOT NULL,
    "model" TEXT NOT NULL DEFAULT 'gpt-4o',
    "embeddingProvider" "EmbeddingProvider" NOT NULL DEFAULT 'OPENAI',
    "embeddingApiKey" TEXT,
    "embeddingModel" TEXT NOT NULL DEFAULT 'text-embedding-3-small',
    "githubModelsAccessToken" TEXT,
    "githubModelsRefreshTokenCiphertext" TEXT,
    "githubModelsUserLogin" TEXT,
    "githubModelsTokenExpiresAt" TIMESTAMP(3),
    "githubModelsRefreshTokenExpiresAt" TIMESTAMP(3),
    "chatSystemPrompt" TEXT,
    "followUpPrompt" TEXT,

    CONSTRAINT "AIConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "assignedConsultantId" TEXT,
    "assignedConsultantAt" TIMESTAMP(3),
    "whatsappPhone" TEXT NOT NULL,
    "whatsappName" TEXT,
    "name" TEXT,
    "email" TEXT,
    "profilePictureUrl" TEXT,
    "company" TEXT,
    "status" "LeadStatus" NOT NULL DEFAULT 'NEW',
    "score" INTEGER NOT NULL DEFAULT 0,
    "tags" TEXT[],
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Consultant" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "title" TEXT,
    "bio" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Consultant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Conversation" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "channel" "ConversationChannel" NOT NULL DEFAULT 'WHATSAPP',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isAiEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "role" "MessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "whatsappMsgId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OutboundMessage" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "conversationId" TEXT,
    "provider" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "externalMessageId" TEXT,
    "templateId" TEXT,
    "templateName" TEXT,
    "sendMode" TEXT NOT NULL,
    "status" "DeliveryStatus" NOT NULL DEFAULT 'QUEUED',
    "content" TEXT NOT NULL,
    "variableData" JSONB,
    "failedReason" TEXT,
    "sentAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OutboundMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessAsset" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "usageGuide" TEXT,
    "assetType" "BusinessAssetType" NOT NULL DEFAULT 'IMAGE',
    "fileUrl" TEXT NOT NULL,
    "fileName" TEXT,
    "fileSize" INTEGER,
    "mimeType" TEXT,
    "tags" TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "publicToken" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadMemory" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "summary" TEXT,
    "latestUserIntent" TEXT,
    "relationshipStage" TEXT,
    "nextBestAction" TEXT,
    "lastInboundAt" TIMESTAMP(3),
    "lastOutboundAt" TIMESTAMP(3),
    "lastCallAt" TIMESTAMP(3),
    "lastInteractionAt" TIMESTAMP(3),
    "lastCallOutcome" TEXT,
    "lastChannel" TEXT,
    "extractedFacts" JSONB,
    "openQuestions" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeadMemory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadTimelineEvent" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "type" "LeadTimelineEventType" NOT NULL,
    "source" TEXT,
    "summary" TEXT NOT NULL,
    "details" JSONB,
    "conversationId" TEXT,
    "messageId" TEXT,
    "outboundMessageId" TEXT,
    "callLogId" TEXT,
    "bookingId" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadTimelineEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsAppTemplate" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "category" "TemplateCategory" NOT NULL DEFAULT 'MARKETING',
    "language" TEXT NOT NULL DEFAULT 'en',
    "status" "TemplateStatus" NOT NULL DEFAULT 'DRAFT',
    "headerText" TEXT,
    "bodyText" TEXT NOT NULL,
    "footerText" TEXT,
    "variables" JSONB,
    "metaTemplateId" TEXT,
    "rejectionReason" TEXT,
    "isPrebuilt" BOOLEAN NOT NULL DEFAULT false,
    "generatedByAgent" BOOLEAN NOT NULL DEFAULT false,
    "agentRationale" TEXT,
    "approvalAttemptCount" INTEGER NOT NULL DEFAULT 0,
    "lastSubmittedAt" TIMESTAMP(3),
    "lastSyncedAt" TIMESTAMP(3),
    "sourceTemplateId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsAppTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhatsAppTemplateLearning" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "templateId" TEXT,
    "source" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "lesson" TEXT NOT NULL,
    "correction" TEXT,
    "rejectionReason" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsAppTemplateLearning_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sequence" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "flowData" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Sequence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SequenceNode" (
    "id" TEXT NOT NULL,
    "sequenceId" TEXT NOT NULL,
    "nodeId" TEXT NOT NULL,
    "type" "NodeType" NOT NULL,
    "config" JSONB NOT NULL,
    "position" JSONB NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SequenceNode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SequenceEnrollment" (
    "id" TEXT NOT NULL,
    "sequenceId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "currentNodeId" TEXT,
    "status" "EnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "pausedAt" TIMESTAMP(3),
    "metadata" JSONB,

    CONSTRAINT "SequenceEnrollment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadAutomationState" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "status" "AutomationStatus" NOT NULL DEFAULT 'ACTIVE',
    "activeSequenceId" TEXT,
    "activeEnrollmentId" TEXT,
    "currentStepKey" TEXT,
    "lastInboundAt" TIMESTAMP(3),
    "lastOutboundAt" TIMESTAMP(3),
    "nextActionAt" TIMESTAMP(3),
    "replyRequired" BOOLEAN NOT NULL DEFAULT false,
    "quietHoursDeferredUntil" TIMESTAMP(3),
    "handoffReason" "HandoffReason",
    "lastAiConfidence" DOUBLE PRECISION,
    "lastAiDecision" JSONB,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeadAutomationState_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutomationJob" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "leadId" TEXT,
    "type" "AutomationJobType" NOT NULL,
    "status" "AutomationJobStatus" NOT NULL DEFAULT 'PENDING',
    "priority" INTEGER NOT NULL DEFAULT 100,
    "runAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leaseExpiresAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 6,
    "dedupeKey" TEXT,
    "payload" JSONB NOT NULL,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AutomationJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProviderEvent" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT,
    "provider" "ProviderEventSource" NOT NULL,
    "externalEventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    "processStatus" "ProviderProcessStatus" NOT NULL DEFAULT 'PENDING',
    "error" TEXT,

    CONSTRAINT "ProviderEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentTurnTrace" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "leadId" TEXT,
    "conversationId" TEXT,
    "agentId" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "triggerSource" TEXT NOT NULL,
    "status" "AgentTurnTraceStatus" NOT NULL DEFAULT 'QUEUED',
    "dedupeKey" TEXT,
    "automationJobId" TEXT,
    "providerEventId" TEXT,
    "inboundExternalMessageId" TEXT,
    "messageContent" TEXT,
    "provider" TEXT,
    "model" TEXT,
    "systemPrompt" TEXT,
    "promptLayers" JSONB,
    "conversationHistory" JSONB,
    "runtimeContext" JSONB,
    "knowledgeMatches" JSONB,
    "availableTools" JSONB,
    "executedTools" JSONB,
    "finalPayload" JSONB,
    "finalReplyText" TEXT,
    "diagnostics" JSONB,
    "errorStage" TEXT,
    "errorMessage" TEXT,
    "usedDirectAiFallback" BOOLEAN NOT NULL DEFAULT false,
    "usedTechnicalFallback" BOOLEAN NOT NULL DEFAULT false,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentTurnTrace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CallLog" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "providerCallId" TEXT NOT NULL,
    "provider" "CallProvider" NOT NULL DEFAULT 'VAPI',
    "status" "CallStatus" NOT NULL DEFAULT 'INITIATED',
    "duration" INTEGER,
    "transcript" TEXT,
    "summary" TEXT,
    "outcome" "CallOutcome",
    "recordingUrl" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "CallLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Booking" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "consultantId" TEXT,
    "calendarEventId" TEXT,
    "title" TEXT NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3) NOT NULL,
    "meetingLink" TEXT,
    "notes" TEXT,
    "source" "BookingSource" NOT NULL DEFAULT 'WHATSAPP',
    "metadata" JSONB,
    "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KnowledgeBase" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KnowledgeBase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KnowledgeDocument" (
    "id" TEXT NOT NULL,
    "knowledgeBaseId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "label" TEXT,
    "guide" TEXT,
    "sourceType" "DocumentSource" NOT NULL,
    "content" TEXT,
    "fileUrl" TEXT,
    "fileName" TEXT,
    "fileSize" INTEGER,
    "mimeType" TEXT,
    "chunkCount" INTEGER NOT NULL DEFAULT 0,
    "status" "DocumentStatus" NOT NULL DEFAULT 'PROCESSING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KnowledgeDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentChunk" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "embedding" vector,
    "metadata" JSONB,
    "chunkIndex" INTEGER NOT NULL,

    CONSTRAINT "DocumentChunk_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmConfig" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "provider" "CrmProvider" NOT NULL,
    "apiKey" TEXT NOT NULL,
    "instanceUrl" TEXT,
    "refreshToken" TEXT,
    "accessToken" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "syncOnQualify" BOOLEAN NOT NULL DEFAULT true,
    "syncOnBooked" BOOLEAN NOT NULL DEFAULT true,
    "fieldMapping" JSONB,
    "minScoreToSync" INTEGER NOT NULL DEFAULT 70,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CrmConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrmSyncLog" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "provider" "CrmProvider" NOT NULL,
    "crmRecordId" TEXT,
    "action" "CrmSyncAction" NOT NULL,
    "status" "CrmSyncStatus" NOT NULL DEFAULT 'PENDING',
    "payload" JSONB,
    "response" JSONB,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrmSyncLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Subscription" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "stripeCustomerId" TEXT NOT NULL,
    "stripeSubscriptionId" TEXT,
    "stripePriceId" TEXT,
    "plan" TEXT NOT NULL DEFAULT 'FREE',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "currentPeriodStart" TIMESTAMP(3),
    "currentPeriodEnd" TIMESTAMP(3),
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "trialEndsAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UsageRecord" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "metric" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "period" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UsageRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "resource" TEXT NOT NULL,
    "resourceId" TEXT,
    "details" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApiKey" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "keyPrefix" TEXT NOT NULL,
    "lastUsedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,

    CONSTRAINT "ApiKey_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationPreference" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "newLead" BOOLEAN NOT NULL DEFAULT true,
    "leadQualified" BOOLEAN NOT NULL DEFAULT true,
    "leadScoreChange" BOOLEAN NOT NULL DEFAULT false,
    "sequenceComplete" BOOLEAN NOT NULL DEFAULT true,
    "sequenceFailed" BOOLEAN NOT NULL DEFAULT true,
    "newBooking" BOOLEAN NOT NULL DEFAULT true,
    "bookingReminder" BOOLEAN NOT NULL DEFAULT true,
    "weeklyDigest" BOOLEAN NOT NULL DEFAULT true,
    "billingAlerts" BOOLEAN NOT NULL DEFAULT true,
    "teamUpdates" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SecurityThrottle" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "resetAt" TIMESTAMP(3) NOT NULL,
    "blockedUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SecurityThrottle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_loginId_key" ON "User"("loginId");

-- CreateIndex
CREATE UNIQUE INDEX "Account_provider_providerAccountId_key" ON "Account"("provider", "providerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_sessionToken_key" ON "Session"("sessionToken");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_token_key" ON "VerificationToken"("token");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_identifier_token_key" ON "VerificationToken"("identifier", "token");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_token_key" ON "PasswordResetToken"("token");

-- CreateIndex
CREATE INDEX "PasswordResetToken_email_idx" ON "PasswordResetToken"("email");

-- CreateIndex
CREATE UNIQUE INDEX "EmailVerificationToken_token_key" ON "EmailVerificationToken"("token");

-- CreateIndex
CREATE INDEX "EmailVerificationToken_email_idx" ON "EmailVerificationToken"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Workspace_slug_key" ON "Workspace"("slug");

-- CreateIndex
CREATE INDEX "Workspace_ownerId_idx" ON "Workspace"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkspaceMember_workspaceId_userId_key" ON "WorkspaceMember"("workspaceId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkspaceInvitation_token_key" ON "WorkspaceInvitation"("token");

-- CreateIndex
CREATE INDEX "WorkspaceInvitation_token_idx" ON "WorkspaceInvitation"("token");

-- CreateIndex
CREATE UNIQUE INDEX "WorkspaceInvitation_workspaceId_email_key" ON "WorkspaceInvitation"("workspaceId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppConfig_workspaceId_key" ON "WhatsAppConfig"("workspaceId");

-- CreateIndex
CREATE INDEX "WhatsAppTokenRenewalLog_workspaceId_createdAt_idx" ON "WhatsAppTokenRenewalLog"("workspaceId", "createdAt");

-- CreateIndex
CREATE INDEX "WhatsAppTokenRenewalLog_whatsappConfigId_createdAt_idx" ON "WhatsAppTokenRenewalLog"("whatsappConfigId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "VapiConfig_workspaceId_key" ON "VapiConfig"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "CalendarConfig_workspaceId_provider_key" ON "CalendarConfig"("workspaceId", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "AIConfig_workspaceId_key" ON "AIConfig"("workspaceId");

-- CreateIndex
CREATE INDEX "Lead_workspaceId_assignedConsultantId_idx" ON "Lead"("workspaceId", "assignedConsultantId");

-- CreateIndex
CREATE INDEX "Lead_workspaceId_status_idx" ON "Lead"("workspaceId", "status");

-- CreateIndex
CREATE INDEX "Lead_workspaceId_createdAt_idx" ON "Lead"("workspaceId", "createdAt");

-- CreateIndex
CREATE INDEX "Lead_workspaceId_updatedAt_idx" ON "Lead"("workspaceId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_workspaceId_whatsappPhone_key" ON "Lead"("workspaceId", "whatsappPhone");

-- CreateIndex
CREATE INDEX "Consultant_workspaceId_isActive_sortOrder_idx" ON "Consultant"("workspaceId", "isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "Consultant_workspaceId_email_idx" ON "Consultant"("workspaceId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "Consultant_workspaceId_userId_key" ON "Consultant"("workspaceId", "userId");

-- CreateIndex
CREATE INDEX "Conversation_workspaceId_leadId_idx" ON "Conversation"("workspaceId", "leadId");

-- CreateIndex
CREATE INDEX "Conversation_workspaceId_leadId_isActive_updatedAt_idx" ON "Conversation"("workspaceId", "leadId", "isActive", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Message_whatsappMsgId_key" ON "Message"("whatsappMsgId");

-- CreateIndex
CREATE INDEX "Message_conversationId_createdAt_idx" ON "Message"("conversationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "OutboundMessage_externalMessageId_key" ON "OutboundMessage"("externalMessageId");

-- CreateIndex
CREATE INDEX "OutboundMessage_workspaceId_leadId_status_createdAt_idx" ON "OutboundMessage"("workspaceId", "leadId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "OutboundMessage_conversationId_createdAt_idx" ON "OutboundMessage"("conversationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "BusinessAsset_publicToken_key" ON "BusinessAsset"("publicToken");

-- CreateIndex
CREATE INDEX "BusinessAsset_workspaceId_assetType_createdAt_idx" ON "BusinessAsset"("workspaceId", "assetType", "createdAt");

-- CreateIndex
CREATE INDEX "BusinessAsset_workspaceId_isActive_createdAt_idx" ON "BusinessAsset"("workspaceId", "isActive", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "LeadMemory_leadId_key" ON "LeadMemory"("leadId");

-- CreateIndex
CREATE INDEX "LeadMemory_workspaceId_updatedAt_idx" ON "LeadMemory"("workspaceId", "updatedAt");

-- CreateIndex
CREATE INDEX "LeadMemory_workspaceId_lastInteractionAt_idx" ON "LeadMemory"("workspaceId", "lastInteractionAt");

-- CreateIndex
CREATE INDEX "LeadTimelineEvent_workspaceId_leadId_occurredAt_idx" ON "LeadTimelineEvent"("workspaceId", "leadId", "occurredAt");

-- CreateIndex
CREATE INDEX "LeadTimelineEvent_leadId_occurredAt_idx" ON "LeadTimelineEvent"("leadId", "occurredAt");

-- CreateIndex
CREATE INDEX "LeadTimelineEvent_workspaceId_type_occurredAt_idx" ON "LeadTimelineEvent"("workspaceId", "type", "occurredAt");

-- CreateIndex
CREATE INDEX "WhatsAppTemplate_workspaceId_status_idx" ON "WhatsAppTemplate"("workspaceId", "status");

-- CreateIndex
CREATE INDEX "WhatsAppTemplate_workspaceId_generatedByAgent_idx" ON "WhatsAppTemplate"("workspaceId", "generatedByAgent");

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppTemplate_workspaceId_name_key" ON "WhatsAppTemplate"("workspaceId", "name");

-- CreateIndex
CREATE INDEX "WhatsAppTemplateLearning_workspaceId_createdAt_idx" ON "WhatsAppTemplateLearning"("workspaceId", "createdAt");

-- CreateIndex
CREATE INDEX "WhatsAppTemplateLearning_workspaceId_source_idx" ON "WhatsAppTemplateLearning"("workspaceId", "source");

-- CreateIndex
CREATE INDEX "WhatsAppTemplateLearning_templateId_idx" ON "WhatsAppTemplateLearning"("templateId");

-- CreateIndex
CREATE INDEX "Sequence_workspaceId_idx" ON "Sequence"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "SequenceNode_sequenceId_nodeId_key" ON "SequenceNode"("sequenceId", "nodeId");

-- CreateIndex
CREATE INDEX "SequenceEnrollment_sequenceId_status_idx" ON "SequenceEnrollment"("sequenceId", "status");

-- CreateIndex
CREATE INDEX "SequenceEnrollment_leadId_idx" ON "SequenceEnrollment"("leadId");

-- CreateIndex
CREATE INDEX "SequenceEnrollment_leadId_status_idx" ON "SequenceEnrollment"("leadId", "status");

-- CreateIndex
CREATE INDEX "SequenceEnrollment_status_startedAt_idx" ON "SequenceEnrollment"("status", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "LeadAutomationState_leadId_key" ON "LeadAutomationState"("leadId");

-- CreateIndex
CREATE INDEX "LeadAutomationState_workspaceId_status_nextActionAt_idx" ON "LeadAutomationState"("workspaceId", "status", "nextActionAt");

-- CreateIndex
CREATE UNIQUE INDEX "AutomationJob_dedupeKey_key" ON "AutomationJob"("dedupeKey");

-- CreateIndex
CREATE INDEX "AutomationJob_status_runAt_priority_idx" ON "AutomationJob"("status", "runAt", "priority");

-- CreateIndex
CREATE INDEX "AutomationJob_status_leaseExpiresAt_idx" ON "AutomationJob"("status", "leaseExpiresAt");

-- CreateIndex
CREATE INDEX "AutomationJob_workspaceId_leadId_status_idx" ON "AutomationJob"("workspaceId", "leadId", "status");

-- CreateIndex
CREATE INDEX "ProviderEvent_provider_processStatus_receivedAt_idx" ON "ProviderEvent"("provider", "processStatus", "receivedAt");

-- CreateIndex
CREATE INDEX "ProviderEvent_workspaceId_receivedAt_idx" ON "ProviderEvent"("workspaceId", "receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProviderEvent_provider_externalEventId_key" ON "ProviderEvent"("provider", "externalEventId");

-- CreateIndex
CREATE UNIQUE INDEX "AgentTurnTrace_dedupeKey_key" ON "AgentTurnTrace"("dedupeKey");

-- CreateIndex
CREATE INDEX "AgentTurnTrace_workspaceId_createdAt_idx" ON "AgentTurnTrace"("workspaceId", "createdAt");

-- CreateIndex
CREATE INDEX "AgentTurnTrace_workspaceId_status_createdAt_idx" ON "AgentTurnTrace"("workspaceId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "AgentTurnTrace_leadId_createdAt_idx" ON "AgentTurnTrace"("leadId", "createdAt");

-- CreateIndex
CREATE INDEX "AgentTurnTrace_conversationId_createdAt_idx" ON "AgentTurnTrace"("conversationId", "createdAt");

-- CreateIndex
CREATE INDEX "AgentTurnTrace_automationJobId_idx" ON "AgentTurnTrace"("automationJobId");

-- CreateIndex
CREATE INDEX "AgentTurnTrace_providerEventId_idx" ON "AgentTurnTrace"("providerEventId");

-- CreateIndex
CREATE UNIQUE INDEX "CallLog_providerCallId_key" ON "CallLog"("providerCallId");

-- CreateIndex
CREATE INDEX "CallLog_leadId_idx" ON "CallLog"("leadId");

-- CreateIndex
CREATE INDEX "CallLog_leadId_status_createdAt_idx" ON "CallLog"("leadId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "Booking_workspaceId_startTime_idx" ON "Booking"("workspaceId", "startTime");

-- CreateIndex
CREATE INDEX "Booking_workspaceId_consultantId_idx" ON "Booking"("workspaceId", "consultantId");

-- CreateIndex
CREATE INDEX "Booking_leadId_idx" ON "Booking"("leadId");

-- CreateIndex
CREATE INDEX "KnowledgeBase_workspaceId_idx" ON "KnowledgeBase"("workspaceId");

-- CreateIndex
CREATE INDEX "KnowledgeDocument_knowledgeBaseId_idx" ON "KnowledgeDocument"("knowledgeBaseId");

-- CreateIndex
CREATE INDEX "DocumentChunk_documentId_idx" ON "DocumentChunk"("documentId");

-- CreateIndex
CREATE UNIQUE INDEX "CrmConfig_workspaceId_key" ON "CrmConfig"("workspaceId");

-- CreateIndex
CREATE INDEX "CrmSyncLog_workspaceId_createdAt_idx" ON "CrmSyncLog"("workspaceId", "createdAt");

-- CreateIndex
CREATE INDEX "CrmSyncLog_leadId_idx" ON "CrmSyncLog"("leadId");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_workspaceId_key" ON "Subscription"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_stripeCustomerId_key" ON "Subscription"("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_stripeSubscriptionId_key" ON "Subscription"("stripeSubscriptionId");

-- CreateIndex
CREATE INDEX "Subscription_stripeCustomerId_idx" ON "Subscription"("stripeCustomerId");

-- CreateIndex
CREATE INDEX "UsageRecord_workspaceId_period_idx" ON "UsageRecord"("workspaceId", "period");

-- CreateIndex
CREATE UNIQUE INDEX "UsageRecord_workspaceId_metric_period_key" ON "UsageRecord"("workspaceId", "metric", "period");

-- CreateIndex
CREATE INDEX "AuditLog_workspaceId_createdAt_idx" ON "AuditLog"("workspaceId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_userId_idx" ON "AuditLog"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ApiKey_keyHash_key" ON "ApiKey"("keyHash");

-- CreateIndex
CREATE INDEX "ApiKey_workspaceId_idx" ON "ApiKey"("workspaceId");

-- CreateIndex
CREATE INDEX "ApiKey_keyHash_idx" ON "ApiKey"("keyHash");

-- CreateIndex
CREATE INDEX "NotificationPreference_workspaceId_idx" ON "NotificationPreference"("workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationPreference_userId_workspaceId_key" ON "NotificationPreference"("userId", "workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "SecurityThrottle_key_key" ON "SecurityThrottle"("key");

-- CreateIndex
CREATE INDEX "SecurityThrottle_scope_resetAt_idx" ON "SecurityThrottle"("scope", "resetAt");

-- CreateIndex
CREATE INDEX "SecurityThrottle_scope_blockedUntil_idx" ON "SecurityThrottle"("scope", "blockedUntil");

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Workspace" ADD CONSTRAINT "Workspace_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkspaceMember" ADD CONSTRAINT "WorkspaceMember_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkspaceMember" ADD CONSTRAINT "WorkspaceMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkspaceInvitation" ADD CONSTRAINT "WorkspaceInvitation_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppConfig" ADD CONSTRAINT "WhatsAppConfig_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppTokenRenewalLog" ADD CONSTRAINT "WhatsAppTokenRenewalLog_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppTokenRenewalLog" ADD CONSTRAINT "WhatsAppTokenRenewalLog_whatsappConfigId_fkey" FOREIGN KEY ("whatsappConfigId") REFERENCES "WhatsAppConfig"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VapiConfig" ADD CONSTRAINT "VapiConfig_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalendarConfig" ADD CONSTRAINT "CalendarConfig_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIConfig" ADD CONSTRAINT "AIConfig_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_assignedConsultantId_fkey" FOREIGN KEY ("assignedConsultantId") REFERENCES "Consultant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Consultant" ADD CONSTRAINT "Consultant_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Consultant" ADD CONSTRAINT "Consultant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutboundMessage" ADD CONSTRAINT "OutboundMessage_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutboundMessage" ADD CONSTRAINT "OutboundMessage_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutboundMessage" ADD CONSTRAINT "OutboundMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessAsset" ADD CONSTRAINT "BusinessAsset_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadMemory" ADD CONSTRAINT "LeadMemory_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadMemory" ADD CONSTRAINT "LeadMemory_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadTimelineEvent" ADD CONSTRAINT "LeadTimelineEvent_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadTimelineEvent" ADD CONSTRAINT "LeadTimelineEvent_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppTemplate" ADD CONSTRAINT "WhatsAppTemplate_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppTemplateLearning" ADD CONSTRAINT "WhatsAppTemplateLearning_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhatsAppTemplateLearning" ADD CONSTRAINT "WhatsAppTemplateLearning_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "WhatsAppTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sequence" ADD CONSTRAINT "Sequence_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SequenceNode" ADD CONSTRAINT "SequenceNode_sequenceId_fkey" FOREIGN KEY ("sequenceId") REFERENCES "Sequence"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SequenceEnrollment" ADD CONSTRAINT "SequenceEnrollment_sequenceId_fkey" FOREIGN KEY ("sequenceId") REFERENCES "Sequence"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SequenceEnrollment" ADD CONSTRAINT "SequenceEnrollment_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadAutomationState" ADD CONSTRAINT "LeadAutomationState_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadAutomationState" ADD CONSTRAINT "LeadAutomationState_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomationJob" ADD CONSTRAINT "AutomationJob_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomationJob" ADD CONSTRAINT "AutomationJob_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProviderEvent" ADD CONSTRAINT "ProviderEvent_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentTurnTrace" ADD CONSTRAINT "AgentTurnTrace_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentTurnTrace" ADD CONSTRAINT "AgentTurnTrace_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentTurnTrace" ADD CONSTRAINT "AgentTurnTrace_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CallLog" ADD CONSTRAINT "CallLog_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_consultantId_fkey" FOREIGN KEY ("consultantId") REFERENCES "Consultant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KnowledgeBase" ADD CONSTRAINT "KnowledgeBase_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KnowledgeDocument" ADD CONSTRAINT "KnowledgeDocument_knowledgeBaseId_fkey" FOREIGN KEY ("knowledgeBaseId") REFERENCES "KnowledgeBase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentChunk" ADD CONSTRAINT "DocumentChunk_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "KnowledgeDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmConfig" ADD CONSTRAINT "CrmConfig_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmSyncLog" ADD CONSTRAINT "CrmSyncLog_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmSyncLog" ADD CONSTRAINT "CrmSyncLog_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UsageRecord" ADD CONSTRAINT "UsageRecord_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApiKey" ADD CONSTRAINT "ApiKey_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApiKey" ADD CONSTRAINT "ApiKey_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Custom production hardening from prisma/migrations/20260522103000_harden_workspace_ingestion_integrity/migration.sql

-- Harden manually ingested workspace data so runtime records cannot silently
-- drift across tenants or create nondeterministic active conversations.

-- Remove or repair orphaned records before adding foreign keys.
DELETE FROM "OutboundMessage" om
WHERE NOT EXISTS (SELECT 1 FROM "Workspace" w WHERE w.id = om."workspaceId")
   OR NOT EXISTS (SELECT 1 FROM "Lead" l WHERE l.id = om."leadId");

UPDATE "OutboundMessage" om
SET "conversationId" = NULL
WHERE om."conversationId" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "Conversation" c WHERE c.id = om."conversationId");

DELETE FROM "LeadAutomationState" las
WHERE NOT EXISTS (SELECT 1 FROM "Workspace" w WHERE w.id = las."workspaceId")
   OR NOT EXISTS (SELECT 1 FROM "Lead" l WHERE l.id = las."leadId");

DELETE FROM "AutomationJob" aj
WHERE NOT EXISTS (SELECT 1 FROM "Workspace" w WHERE w.id = aj."workspaceId");

UPDATE "AutomationJob" aj
SET "leadId" = NULL
WHERE aj."leadId" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "Lead" l WHERE l.id = aj."leadId");

UPDATE "ProviderEvent" pe
SET "workspaceId" = NULL
WHERE pe."workspaceId" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "Workspace" w WHERE w.id = pe."workspaceId");

DELETE FROM "UsageRecord" ur
WHERE NOT EXISTS (SELECT 1 FROM "Workspace" w WHERE w.id = ur."workspaceId");

DELETE FROM "AuditLog" al
WHERE NOT EXISTS (SELECT 1 FROM "Workspace" w WHERE w.id = al."workspaceId");

UPDATE "AuditLog" al
SET "userId" = NULL
WHERE al."userId" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "User" u WHERE u.id = al."userId");

DELETE FROM "ApiKey" ak
WHERE NOT EXISTS (SELECT 1 FROM "Workspace" w WHERE w.id = ak."workspaceId")
   OR NOT EXISTS (SELECT 1 FROM "User" u WHERE u.id = ak."createdBy");

DELETE FROM "NotificationPreference" np
WHERE NOT EXISTS (SELECT 1 FROM "Workspace" w WHERE w.id = np."workspaceId")
   OR NOT EXISTS (SELECT 1 FROM "User" u WHERE u.id = np."userId");

-- Deactivate older duplicate active conversations before enforcing one active
-- conversation per workspace, lead, and channel.
WITH ranked AS (
  SELECT
    id,
    row_number() OVER (
      PARTITION BY "workspaceId", "leadId", channel
      ORDER BY "updatedAt" DESC, "createdAt" DESC, id DESC
    ) AS rn
  FROM "Conversation"
  WHERE "isActive" = true
)
UPDATE "Conversation" c
SET "isActive" = false
FROM ranked r
WHERE c.id = r.id
  AND r.rn > 1;

-- Add foreign keys Prisma now models explicitly. These DO blocks keep the
-- migration idempotent for repaired production databases.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'OutboundMessage_workspaceId_fkey') THEN
    ALTER TABLE "OutboundMessage" ADD CONSTRAINT "OutboundMessage_workspaceId_fkey"
      FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'OutboundMessage_leadId_fkey') THEN
    ALTER TABLE "OutboundMessage" ADD CONSTRAINT "OutboundMessage_leadId_fkey"
      FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'OutboundMessage_conversationId_fkey') THEN
    ALTER TABLE "OutboundMessage" ADD CONSTRAINT "OutboundMessage_conversationId_fkey"
      FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LeadAutomationState_workspaceId_fkey') THEN
    ALTER TABLE "LeadAutomationState" ADD CONSTRAINT "LeadAutomationState_workspaceId_fkey"
      FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LeadAutomationState_leadId_fkey') THEN
    ALTER TABLE "LeadAutomationState" ADD CONSTRAINT "LeadAutomationState_leadId_fkey"
      FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AutomationJob_workspaceId_fkey') THEN
    ALTER TABLE "AutomationJob" ADD CONSTRAINT "AutomationJob_workspaceId_fkey"
      FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AutomationJob_leadId_fkey') THEN
    ALTER TABLE "AutomationJob" ADD CONSTRAINT "AutomationJob_leadId_fkey"
      FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProviderEvent_workspaceId_fkey') THEN
    ALTER TABLE "ProviderEvent" ADD CONSTRAINT "ProviderEvent_workspaceId_fkey"
      FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'UsageRecord_workspaceId_fkey') THEN
    ALTER TABLE "UsageRecord" ADD CONSTRAINT "UsageRecord_workspaceId_fkey"
      FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AuditLog_workspaceId_fkey') THEN
    ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_workspaceId_fkey"
      FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AuditLog_userId_fkey') THEN
    ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ApiKey_workspaceId_fkey') THEN
    ALTER TABLE "ApiKey" ADD CONSTRAINT "ApiKey_workspaceId_fkey"
      FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ApiKey_createdBy_fkey') THEN
    ALTER TABLE "ApiKey" ADD CONSTRAINT "ApiKey_createdBy_fkey"
      FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'NotificationPreference_workspaceId_fkey') THEN
    ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_workspaceId_fkey"
      FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'NotificationPreference_userId_fkey') THEN
    ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "Conversation_active_workspace_lead_channel_key"
ON "Conversation"("workspaceId", "leadId", "channel")
WHERE "isActive" = true;

CREATE INDEX IF NOT EXISTS "DocumentChunk_embedding_hnsw_idx"
ON "DocumentChunk" USING hnsw ("embedding" vector_cosine_ops)
WHERE "embedding" IS NOT NULL;

CREATE OR REPLACE FUNCTION enforce_same_workspace_reference()
RETURNS trigger AS $$
DECLARE
  source_workspace text;
  related_id text;
  related_workspace text;
BEGIN
  source_workspace := to_jsonb(NEW)->>'workspaceId';
  related_id := to_jsonb(NEW)->>TG_ARGV[0];

  IF related_id IS NULL OR related_id = '' THEN
    RETURN NEW;
  END IF;

  EXECUTE format('SELECT "workspaceId" FROM %I WHERE id = $1', TG_ARGV[1])
    INTO related_workspace
    USING related_id;

  IF related_workspace IS NULL THEN
    RAISE EXCEPTION '% references missing %.id %', TG_TABLE_NAME, TG_ARGV[1], related_id;
  END IF;

  IF related_workspace <> source_workspace THEN
    RAISE EXCEPTION '% workspaceId % does not match %.workspaceId % for % %',
      TG_TABLE_NAME,
      source_workspace,
      TG_ARGV[1],
      related_workspace,
      TG_ARGV[0],
      related_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "Conversation_lead_same_workspace" ON "Conversation";
CREATE TRIGGER "Conversation_lead_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "leadId" ON "Conversation"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('leadId', 'Lead');

DROP TRIGGER IF EXISTS "Lead_assigned_consultant_same_workspace" ON "Lead";
CREATE TRIGGER "Lead_assigned_consultant_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "assignedConsultantId" ON "Lead"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('assignedConsultantId', 'Consultant');

DROP TRIGGER IF EXISTS "Booking_lead_same_workspace" ON "Booking";
CREATE TRIGGER "Booking_lead_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "leadId" ON "Booking"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('leadId', 'Lead');

DROP TRIGGER IF EXISTS "Booking_consultant_same_workspace" ON "Booking";
CREATE TRIGGER "Booking_consultant_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "consultantId" ON "Booking"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('consultantId', 'Consultant');

DROP TRIGGER IF EXISTS "LeadMemory_lead_same_workspace" ON "LeadMemory";
CREATE TRIGGER "LeadMemory_lead_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "leadId" ON "LeadMemory"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('leadId', 'Lead');

DROP TRIGGER IF EXISTS "LeadTimelineEvent_lead_same_workspace" ON "LeadTimelineEvent";
CREATE TRIGGER "LeadTimelineEvent_lead_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "leadId" ON "LeadTimelineEvent"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('leadId', 'Lead');

DROP TRIGGER IF EXISTS "OutboundMessage_lead_same_workspace" ON "OutboundMessage";
CREATE TRIGGER "OutboundMessage_lead_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "leadId" ON "OutboundMessage"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('leadId', 'Lead');

DROP TRIGGER IF EXISTS "OutboundMessage_conversation_same_workspace" ON "OutboundMessage";
CREATE TRIGGER "OutboundMessage_conversation_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "conversationId" ON "OutboundMessage"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('conversationId', 'Conversation');

DROP TRIGGER IF EXISTS "LeadAutomationState_lead_same_workspace" ON "LeadAutomationState";
CREATE TRIGGER "LeadAutomationState_lead_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "leadId" ON "LeadAutomationState"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('leadId', 'Lead');

DROP TRIGGER IF EXISTS "AutomationJob_lead_same_workspace" ON "AutomationJob";
CREATE TRIGGER "AutomationJob_lead_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "leadId" ON "AutomationJob"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('leadId', 'Lead');

DROP TRIGGER IF EXISTS "AgentTurnTrace_lead_same_workspace" ON "AgentTurnTrace";
CREATE TRIGGER "AgentTurnTrace_lead_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "leadId" ON "AgentTurnTrace"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('leadId', 'Lead');

DROP TRIGGER IF EXISTS "AgentTurnTrace_conversation_same_workspace" ON "AgentTurnTrace";
CREATE TRIGGER "AgentTurnTrace_conversation_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "conversationId" ON "AgentTurnTrace"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('conversationId', 'Conversation');

DROP TRIGGER IF EXISTS "CrmSyncLog_lead_same_workspace" ON "CrmSyncLog";
CREATE TRIGGER "CrmSyncLog_lead_same_workspace"
BEFORE INSERT OR UPDATE OF "workspaceId", "leadId" ON "CrmSyncLog"
FOR EACH ROW EXECUTE FUNCTION enforce_same_workspace_reference('leadId', 'Lead');
