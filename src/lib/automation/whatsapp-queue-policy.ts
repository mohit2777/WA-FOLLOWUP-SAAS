export type WhatsAppQueuePolicyEnv = Record<string, string | undefined>;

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
  if (explicit !== null) {
    return explicit;
  }

  // If a standalone worker is running, let it handle jobs.
  if (readBooleanEnv("AUTOMATION_WORKER_MODE", env) === true) {
    return false;
  }

  // On Vercel Hobby there is no minute-level cron. Keep inline enabled unless
  // a real worker/cron path has explicitly been configured.
  return true;
}

export function shouldFallbackInlineWhenQueueKickFails(
  env: WhatsAppQueuePolicyEnv = process.env
) {
  const configured = readBooleanEnv(
    "WHATSAPP_WEBHOOK_INLINE_FALLBACK_ON_KICK_FAILURE",
    env
  );
  return configured ?? true;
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
