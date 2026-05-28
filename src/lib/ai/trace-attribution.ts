/**
 * Trace Attribution - maps error stages and messages to human-readable
 * failure categories for the dashboard trace viewer.
 *
 * Categories: memory | prompt | queue | provider | tool | model
 */

export type FailureAttribution =
  | "memory"
  | "prompt"
  | "queue"
  | "provider"
  | "tool"
  | "model";

/**
 * Given an error stage and optional error message from the pipeline,
 * determine which system layer caused the failure.
 */
export function attributeFailure(
  errorStage: string,
  errorMessage?: string | null
): FailureAttribution {
  const stage = (errorStage || "").toLowerCase();
  const message = (errorMessage || "").toLowerCase();

  // Memory/context building failures
  if (stage === "build_context" || stage === "memory_refresh") {
    return "memory";
  }

  // Prompt composition failures
  if (stage.includes("prompt") || stage.includes("instruction")) {
    return "prompt";
  }

  // Queue / automation failures
  if (
    stage.includes("queue") ||
    stage.includes("lease") ||
    stage.includes("automation") ||
    stage.includes("dead_letter")
  ) {
    return "queue";
  }

  // Runtime resolution failures - provider is down or misconfigured
  if (stage === "resolve_runtime" || stage === "load_workspace_config") {
    return "provider";
  }

  // Agent execution failures - need further disambiguation
  if (stage === "agent_execution") {
    if (message.includes("timeout") || message.includes("timed out")) {
      return "provider";
    }
    if (
      message.includes("tool") ||
      message.includes("function") ||
      message.includes("bookcustomerappointment") ||
      message.includes("lookupknowledgebase") ||
      message.includes("lookupleadcontext") ||
      message.includes("lookupknowledge") ||
      message.includes("requestimagesend") ||
      message.includes("requesthumanhandoff") ||
      message.includes("finalizepriyawhatsappturn")
    ) {
      return "tool";
    }
    if (
      message.includes("rate limit") ||
      message.includes("quota") ||
      message.includes("429") ||
      message.includes("503")
    ) {
      return "provider";
    }
    return "model";
  }

  // Booking/CRM/send failures - these are tool-level issues
  if (
    stage === "crm_sync" ||
    stage.includes("booking")
  ) {
    return "tool";
  }

  // WhatsApp reply send failures - external provider
  if (
    stage === "whatsapp_reply_send" ||
    stage.includes("whatsapp") ||
    stage.includes("reply")
  ) {
    return "provider";
  }

  // Lead update failures
  if (stage === "lead_update" || stage === "automation_state") {
    return "memory";
  }

  // Default: blame the model
  return "model";
}

/**
 * Returns a human-readable explanation for the failure attribution.
 */
export function describeAttribution(attribution: FailureAttribution): string {
  switch (attribution) {
    case "memory":
      return "The failure originated in the memory or context-building layer. The lead data, conversation history, or memory refresh could not complete.";
    case "prompt":
      return "The failure originated in the prompt composition layer. The system prompt could not be assembled correctly.";
    case "queue":
      return "The failure originated in the queue or job orchestration layer. The job could not be leased, processed, or recovered.";
    case "provider":
      return "The failure originated from an external provider (AI runtime, WhatsApp API, or calendar). The service was unavailable or returned an error.";
    case "tool":
      return "The failure originated from a tool execution (booking, knowledge lookup, asset search, or CRM sync). The tool returned an error or unexpected result.";
    case "model":
      return "The failure originated from the AI model itself. The model produced an unexpected response, refused to use tools, or returned malformed output.";
  }
}
