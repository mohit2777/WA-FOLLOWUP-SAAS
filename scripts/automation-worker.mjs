/**
 * Standalone Automation Worker
 *
 * High-throughput job processor for handling hundreds of parallel messages
 * across multiple workspaces. Runs as a separate process from Next.js.
 *
 * Usage:
 *   AUTOMATION_WORKER_MODE=true node scripts/automation-worker.mjs
 *
 * Features:
 * - Continuous high-frequency polling (150ms default)
 * - Scales to 20+ concurrent job processors
 * - Workspace-fair round-robin scheduling (no workspace starvation)
 * - Automatic stale lease recovery every cycle
 * - Graceful shutdown on SIGINT/SIGTERM
 * - Adaptive polling: speeds up when jobs are found, slows down when idle
 */

const baseUrl = (process.env.APP_URL || process.env.NEXTAUTH_URL || "").replace(
  /\/$/,
  "",
);
const cronSecret = process.env.CRON_SECRET;

// Worker configuration with scale-ready defaults
const concurrency = clampNumber(
  process.env.AUTOMATION_WORKER_CONCURRENCY,
  20,
  1,
  64,
);
const limit = clampNumber(process.env.AUTOMATION_JOB_BATCH_SIZE, 100, 1, 500);
const pollMs = clampNumber(
  process.env.AUTOMATION_WORKER_POLL_MS,
  150,
  50,
  10000,
);
const idlePollMs = clampNumber(
  process.env.AUTOMATION_WORKER_IDLE_POLL_MS,
  500,
  100,
  10000,
);
const requestTimeoutMs = clampNumber(
  process.env.AUTOMATION_WORKER_REQUEST_TIMEOUT_MS,
  180000,
  30000,
  300000,
);

// Ensure AUTOMATION_WORKER_MODE is set so the app knows a worker is active
process.env.AUTOMATION_WORKER_MODE = "true";

if (!baseUrl) {
  console.error("automation-worker: APP_URL or NEXTAUTH_URL is required.");
  process.exit(1);
}

if (!cronSecret) {
  console.error("automation-worker: CRON_SECRET is required.");
  process.exit(1);
}

let stopping = false;
let activeRequests = 0;
let totalProcessed = 0;
let totalCycles = 0;
let consecutiveIdleCycles = 0;

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    console.log(`automation-worker: received ${signal}, draining...`);
    stopping = true;
  });
}

console.log("automation-worker: started", {
  baseUrl,
  limit,
  concurrency,
  pollMs,
  idlePollMs,
  requestTimeoutMs,
  pid: process.pid,
});

while (!stopping) {
  const startedAt = Date.now();
  totalCycles += 1;

  try {
    activeRequests += 1;
    const response = await fetch(`${baseUrl}/api/cron/sequences`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cronSecret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        automationOnly: true,
        limit,
        concurrency,
        source: "automation_worker",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(requestTimeoutMs),
    });
    activeRequests -= 1;

    const body = await response.json().catch(() => ({}));
    const processed = Number(body.processed || 0);
    const leased = Number(body.leased || 0);

    if (!response.ok) {
      console.error("automation-worker: request failed", {
        status: response.status,
        body,
        cycle: totalCycles,
      });
      consecutiveIdleCycles += 1;
    } else if (processed > 0 || leased > 0) {
      totalProcessed += processed;
      consecutiveIdleCycles = 0;
      console.log("automation-worker: processed", {
        processed,
        leased,
        totalProcessed,
        cycle: totalCycles,
        elapsed: Date.now() - startedAt,
      });
    } else {
      consecutiveIdleCycles += 1;
    }
  } catch (error) {
    activeRequests = Math.max(0, activeRequests - 1);
    consecutiveIdleCycles += 1;
    console.error("automation-worker: request error", {
      error: error instanceof Error ? error.message : String(error),
      cycle: totalCycles,
    });
  }

  // Adaptive polling: fast when busy, slower when idle
  const effectivePollMs = consecutiveIdleCycles > 10 ? idlePollMs : pollMs;
  const elapsed = Date.now() - startedAt;
  const sleepMs = Math.max(0, effectivePollMs - elapsed);

  if (sleepMs > 0) {
    await sleep(sleepMs);
  }
}

// Wait for in-flight requests to complete
if (activeRequests > 0) {
  console.log(
    `automation-worker: waiting for ${activeRequests} in-flight requests...`,
  );
  const drainStart = Date.now();
  while (activeRequests > 0 && Date.now() - drainStart < 30000) {
    await sleep(250);
  }
}

console.log("automation-worker: stopped", {
  totalCycles,
  totalProcessed,
});

function clampNumber(value, fallback, min, max) {
  const numeric = Number(value);
  const next = Number.isFinite(numeric) ? numeric : fallback;
  return Math.max(min, Math.min(max, Math.round(next)));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
