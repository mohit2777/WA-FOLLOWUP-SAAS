import { after, NextRequest, NextResponse } from "next/server";

import {
  processAutomationJobsByIds,
  processDueAutomationJobsBatch,
} from "@/lib/automation/runner";
import {
  getAutomationJobBatchSize,
  getAutomationWorkerConcurrency,
} from "@/lib/automation/worker-policy";
import { getAutomationQueueDispatchSecret } from "@/lib/automation/whatsapp-queue-policy";
import { createCorrelationId, createLogger } from "@/lib/logging";

export const maxDuration = 60;

type AutomationWorkerRunInput = {
  source: string;
  concurrency: number;
  limit: number;
  jobIds: string[];
  deferProcessing: boolean;
};

export async function POST(req: NextRequest) {
  const requestId = createCorrelationId("automation_worker");
  const logger = createLogger({ component: "automationWorkerApi", requestId });
  const authHeader = req.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : "";
  const expectedSecret = getAutomationQueueDispatchSecret();

  if (!expectedSecret || bearerToken !== expectedSecret) {
    logger.warn("automation.worker.unauthorized");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const source = normalizeSource(body?.source);
  const concurrency = normalizeConcurrency(body?.concurrency);
  const limit = normalizeLimit(body?.limit);
  const jobIds = normalizeJobIds(body?.jobIds, limit);
  const deferProcessing = body?.deferProcessing === true;
  const timer = logger.startTimer("automation.worker.post", {
    source,
    concurrency,
    limit,
    jobCount: jobIds.length,
    deferProcessing,
  });

  try {
    if (deferProcessing) {
      after(async () => {
        const deferredTimer = logger.startTimer("automation.worker.deferredRun", {
          source,
          concurrency,
          limit,
          jobCount: jobIds.length,
        });
        try {
          const result = await runAutomationWorker({
            source,
            concurrency,
            limit,
            jobIds,
            deferProcessing,
          });
          deferredTimer.success({
            leased: result.leasedCount,
            processed: result.processed,
          });
        } catch (error) {
          deferredTimer.fail(error, { source, limit, jobIds });
        }
      });

      timer.success({
        accepted: true,
        deferred: true,
      });

      return NextResponse.json(
        {
          mode: "app_worker",
          source,
          accepted: true,
          deferred: true,
          jobIds,
        },
        { status: 202 }
      );
    }

    const result = await runAutomationWorker({
      source,
      concurrency,
      limit,
      jobIds,
      deferProcessing,
    });

    timer.success({
      leased: result.leasedCount,
      processed: result.processed,
    });

    return NextResponse.json({
      mode: "app_worker",
      source,
      leased: result.leasedCount,
      processed: result.processed,
      jobIds,
    });
  } catch (error) {
    timer.fail(error, { source, limit, jobIds });
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}

async function runAutomationWorker(input: AutomationWorkerRunInput) {
  const limit = input.deferProcessing
    ? Math.min(input.limit, input.concurrency)
    : input.limit;
  const drainLeadQueue = !input.deferProcessing;

  return input.jobIds.length > 0
    ? processAutomationJobsByIds({
        jobIds: input.jobIds,
        concurrency: input.concurrency,
        source: input.source,
        drainLeadQueue,
      })
    : processDueAutomationJobsBatch({
        limit,
        concurrency: input.concurrency,
        source: input.source,
        drainLeadQueue,
      });
}

function normalizeSource(value: unknown) {
  return typeof value === "string" && value.trim()
    ? value.trim().slice(0, 120)
    : "automation_app_worker";
}

function normalizeLimit(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return getAutomationJobBatchSize();
  }
  return Math.max(1, Math.min(500, Math.round(value)));
}

function normalizeConcurrency(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return getAutomationWorkerConcurrency();
  }
  return getAutomationWorkerConcurrency(process.env, value);
}

function normalizeJobIds(value: unknown, limit: number) {
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(
    new Set(
      value
        .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
        .filter(Boolean)
    )
  ).slice(0, limit);
}
