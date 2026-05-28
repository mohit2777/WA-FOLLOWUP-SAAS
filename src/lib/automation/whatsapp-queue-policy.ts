export type WhatsAppQueuePolicyEnv = Record<string, string | undefined>;
export type AutomationDispatchProvider = "app_worker";

const TRUE_VALUES = new Set(["1", "true", "yes", "on"]);
const FALSE_VALUES = new Set(["0", "false", "no", "off"]);

export function readBooleanEnv(
  name: string,
  env: WhatsAppQueuePolicyEnv = process.env
) {
  const value = env[name]?.trim().toLowerCase();
  if (!value) {
    return null;
  }

  if (TRUE_VALUES.has(value)) {
    return true;
  }

  if (FALSE_VALUES.has(value)) {
    return false;
  }

  return null;
}

function readBoundedNumber(input: {
  env: WhatsAppQueuePolicyEnv;
  name: string;
  defaultValue: number;
  min: number;
  max: number;
}) {
  const configured = Number(input.env[input.name] ?? input.defaultValue);
  if (!Number.isFinite(configured)) {
    return input.defaultValue;
  }

  return Math.max(input.min, Math.min(input.max, Math.round(configured)));
}

export function shouldProcessInlineWhatsAppJobs(
  env: WhatsAppQueuePolicyEnv = process.env
) {
  const explicit = readBooleanEnv("WHATSAPP_WEBHOOK_INLINE_PROCESSING", env);
  return explicit === true && env.NODE_ENV !== "production";
}

export function shouldFallbackInlineWhenQueueKickFails(
  env: WhatsAppQueuePolicyEnv = process.env
) {
  const configured = readBooleanEnv(
    "WHATSAPP_WEBHOOK_INLINE_FALLBACK_ON_KICK_FAILURE",
    env
  );
  return configured === true && env.NODE_ENV !== "production";
}

export function hasAutomationQueueDispatchSecret(
  env: WhatsAppQueuePolicyEnv = process.env
) {
  return Boolean(getAutomationQueueDispatchSecret(env));
}

export function shouldUseExternalAutomationWorker(
  env: WhatsAppQueuePolicyEnv = process.env
) {
  return readBooleanEnv("AUTOMATION_EXTERNAL_WORKER_ENABLED", env) === true;
}

export function getAutomationQueueDispatchSecret(
  env: WhatsAppQueuePolicyEnv = process.env
) {
  return (
    env.AUTOMATION_WORKER_SECRET?.trim() ||
    env.CRON_SECRET?.trim() ||
    null
  );
}

export function getAutomationDispatchProvider(
  env: WhatsAppQueuePolicyEnv = process.env
): AutomationDispatchProvider {
  return "app_worker";
}

export function getInlineWhatsAppJobLimit(
  env: WhatsAppQueuePolicyEnv = process.env
) {
  return readBoundedNumber({
    env,
    name: "WHATSAPP_WEBHOOK_INLINE_JOB_LIMIT",
    defaultValue: 1,
    min: 0,
    max: 8,
  });
}

export function getInlineWhatsAppJobConcurrency(
  env: WhatsAppQueuePolicyEnv = process.env
) {
  return readBoundedNumber({
    env,
    name: "WHATSAPP_WEBHOOK_INLINE_JOB_CONCURRENCY",
    defaultValue: 1,
    min: 1,
    max: 4,
  });
}
