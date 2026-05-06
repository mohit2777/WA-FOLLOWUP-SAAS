/**
 * Core service layer — backward-compatible re-export facade.
 *
 * All business logic has been split into focused modules:
 *   - whatsapp-agent.ts  — inbound message handling + AI agent turns
 *   - booking.ts         — calendar booking
 *   - sequences.ts       — sequence enrollment, starting, and node execution
 *   - vapi-calls.ts      — Vapi AI call triggering
 *   - knowledge.ts       — knowledge document processing
 *   - crm-sync.ts        — CRM synchronization
 *
 * This file re-exports all public functions so existing import paths
 * (e.g. `import { handleIncomingMessage } from "@/lib/services/pipeline"`)
 * continue to work without modification.
 */

// ─── WhatsApp Agent ───────────────────────────────────────────
export { handleIncomingMessage } from "./whatsapp-agent";

// ─── Booking ──────────────────────────────────────────────────
export {
  bookLeadUsingCalendar,
  formatBookingReply,
  inferPreferredTimeWindow,
  extractPreferredDate,
  extractPreferredTime,
} from "./booking";

// ─── Sequences ────────────────────────────────────────────────
export {
  enrollInDefaultSequence,
  startSequence,
  executeSequenceNode,
  cancelSequencesOnReply,
} from "./sequences";
export type { SequenceNodeExecutionResult } from "./sequences";

// ─── Vapi Calls ───────────────────────────────────────────────
export { triggerAICall, getAppBaseUrl } from "./vapi-calls";
export type { TriggerAICallResult } from "./vapi-calls";

// ─── Knowledge ────────────────────────────────────────────────
export { processKnowledgeDocument } from "./knowledge";

// ─── CRM Sync ─────────────────────────────────────────────────
export { syncLeadToCrm } from "./crm-sync";
