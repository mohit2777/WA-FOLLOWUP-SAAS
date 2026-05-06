const DEFAULT_WORKER_CONCURRENCY = 20;
const DEFAULT_JOB_BATCH_SIZE = 100;
const DEFAULT_LEAD_DRAIN_LIMIT = 5;
const DEFAULT_WORKER_POLL_MS = 150;
const DEFAULT_REPLY_SLA_MS = 5000;
const DEFAULT_CANDIDATE_SCAN_MULTIPLIER = 8;

type EnvLike = Record<string, string | undefined>;

function readNumber(env: EnvLike, key: string, fallback: number) {
  const value = Number(env[key]);
  return Number.isFinite(value) ? value : fallback;
}

function clampInteger(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function getAutomationWorkerConcurrency(
  env: EnvLike = process.env,
  override?: number
) {
  const value =
    override ?? readNumber(env, "AUTOMATION_WORKER_CONCURRENCY", DEFAULT_WORKER_CONCURRENCY);

  return clampInteger(value, 1, 64);
}

export function getAutomationJobBatchSize(env: EnvLike = process.env) {
  return clampInteger(
    readNumber(env, "AUTOMATION_JOB_BATCH_SIZE", DEFAULT_JOB_BATCH_SIZE),
    1,
    500
  );
}

export function getAutomationLeadDrainLimit(env: EnvLike = process.env) {
  return clampInteger(
    readNumber(env, "AUTOMATION_LEAD_DRAIN_LIMIT", DEFAULT_LEAD_DRAIN_LIMIT),
    0,
    10
  );
}

export function getAutomationWorkerPollMs(env: EnvLike = process.env) {
  return clampInteger(
    readNumber(env, "AUTOMATION_WORKER_POLL_MS", DEFAULT_WORKER_POLL_MS),
    100,
    10000
  );
}

export function getWhatsAppReplySlaMs(env: EnvLike = process.env) {
  return clampInteger(
    readNumber(env, "WHATSAPP_REPLY_SLA_MS", DEFAULT_REPLY_SLA_MS),
    1000,
    60000
  );
}

export function getAutomationCandidateScanLimit(
  leaseLimit: number,
  env: EnvLike = process.env
) {
  const multiplier = clampInteger(
    readNumber(
      env,
      "AUTOMATION_CANDIDATE_SCAN_MULTIPLIER",
      DEFAULT_CANDIDATE_SCAN_MULTIPLIER
    ),
    1,
    20
  );

  return clampInteger(Math.max(leaseLimit, leaseLimit * multiplier), leaseLimit, 500);
}

export function getAutomationKickLimit(
  requestedLimit?: number,
  env: EnvLike = process.env
) {
  const requested =
    typeof requestedLimit === "number" && Number.isFinite(requestedLimit)
      ? requestedLimit
      : 1;
  const concurrency = getAutomationWorkerConcurrency(env);
  const batchSize = getAutomationJobBatchSize(env);

  return clampInteger(Math.max(requested, concurrency), 1, batchSize);
}
