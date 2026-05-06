const baseUrl = (process.env.APP_URL || process.env.NEXTAUTH_URL || "").replace(
  /\/$/,
  ""
);
const cronSecret = process.env.CRON_SECRET;
const concurrency = clampNumber(process.env.AUTOMATION_WORKER_CONCURRENCY, 8, 1, 32);
const limit = clampNumber(process.env.AUTOMATION_JOB_BATCH_SIZE, 50, 1, 250);
const pollMs = clampNumber(process.env.AUTOMATION_WORKER_POLL_MS, 250, 100, 10000);

if (!baseUrl) {
  console.error("automation-worker: APP_URL or NEXTAUTH_URL is required.");
  process.exit(1);
}

if (!cronSecret) {
  console.error("automation-worker: CRON_SECRET is required.");
  process.exit(1);
}

let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    stopping = true;
  });
}

console.log("automation-worker: started", {
  baseUrl,
  limit,
  concurrency,
  pollMs,
});

while (!stopping) {
  const startedAt = Date.now();
  try {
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
    });

    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("automation-worker: request failed", {
        status: response.status,
        body,
      });
    } else if (Number(body.processed || 0) > 0 || Number(body.leased || 0) > 0) {
      console.log("automation-worker: processed", body);
    }
  } catch (error) {
    console.error("automation-worker: request error", error);
  }

  const elapsed = Date.now() - startedAt;
  await sleep(Math.max(0, pollMs - elapsed));
}

console.log("automation-worker: stopped");

function clampNumber(value, fallback, min, max) {
  const numeric = Number(value);
  const next = Number.isFinite(numeric) ? numeric : fallback;
  return Math.max(min, Math.min(max, Math.round(next)));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
