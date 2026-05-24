import { inngest } from "@/lib/inngest/client";
import { AUTOMATION_JOB_QUEUED_EVENT } from "@/lib/inngest/events";
import {
  processAutomationJobsByIds,
  processDueAutomationJobsBatch,
} from "@/lib/automation/runner";

const INNGEST_AUTOMATION_JOB_LEASE_MS = 75_000;
const INNGEST_AUTOMATION_SWEEP_SOURCE = "inngest_automation_sweep";

function readBoundedPositiveInteger(input: {
  name: string;
  defaultValue: number;
  min: number;
  max: number;
}) {
  const configured = Number(process.env[input.name] || input.defaultValue);
  if (!Number.isFinite(configured)) {
    return input.defaultValue;
  }

  return Math.max(input.min, Math.min(input.max, Math.round(configured)));
}

function getWorkspaceAutomationConcurrency() {
  return readBoundedPositiveInteger({
    name: "INNGEST_WORKSPACE_AUTOMATION_CONCURRENCY",
    defaultValue: 5,
    min: 1,
    max: 25,
  });
}

function getAutomationSweepLimit() {
  return readBoundedPositiveInteger({
    name: "INNGEST_AUTOMATION_SWEEP_LIMIT",
    defaultValue: 5,
    min: 1,
    max: 50,
  });
}

function getAutomationSweepConcurrency() {
  return readBoundedPositiveInteger({
    name: "INNGEST_AUTOMATION_SWEEP_CONCURRENCY",
    defaultValue: 2,
    min: 1,
    max: 10,
  });
}

export const processQueuedAutomationJob = inngest.createFunction(
  {
    id: "process-queued-automation-job",
    name: "Process queued automation job",
    triggers: [{ event: AUTOMATION_JOB_QUEUED_EVENT }],
    concurrency: [
      {
        key: "event.data.leadId",
        limit: 1,
      },
      {
        key: "event.data.workspaceId",
        limit: getWorkspaceAutomationConcurrency(),
      },
    ],
    idempotency: "event.data.jobId",
  },
  async ({ event, step }) => {
    const jobId =
      typeof event.data?.jobId === "string" ? event.data.jobId.trim() : "";

    if (!jobId) {
      throw new Error("Inngest automation event missing jobId.");
    }

    return step.run("lease-and-process-automation-job", async () => {
      const result = await processAutomationJobsByIds({
        jobIds: [jobId],
        leaseMs: INNGEST_AUTOMATION_JOB_LEASE_MS,
        source: "inngest_automation_job",
        concurrency: 1,
        drainLeadQueue: false,
      });

      return {
        jobId,
        leasedCount: result.leasedCount,
        processedCount: result.processed,
      };
    });
  }
);

export const sweepDueAutomationJobs = inngest.createFunction(
  {
    id: "sweep-due-automation-jobs",
    name: "Sweep due automation jobs",
    triggers: [
      {
        cron: process.env.INNGEST_AUTOMATION_SWEEP_CRON || "* * * * *",
      },
    ],
    concurrency: 1,
  },
  async ({ step }) =>
    step.run("recover-leases-and-process-due-jobs", async () => {
      const result = await processDueAutomationJobsBatch({
        limit: getAutomationSweepLimit(),
        leaseMs: INNGEST_AUTOMATION_JOB_LEASE_MS,
        source: INNGEST_AUTOMATION_SWEEP_SOURCE,
        concurrency: getAutomationSweepConcurrency(),
      });

      return {
        recoveredLeaseCount: result.recoveredLeaseCount,
        supersededInboundJobCount: result.supersededInboundJobCount,
        leasedCount: result.leasedCount,
        processedCount: result.processed,
        leasedJobIds: result.leasedJobs.map((job) => job.id),
      };
    })
);

export const automationFunctions = [
  processQueuedAutomationJob,
  sweepDueAutomationJobs,
];
