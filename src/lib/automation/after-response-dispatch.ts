import { processAutomationJobsByIds } from "@/lib/automation/runner";
import { createLogger } from "@/lib/logging";

const logger = createLogger({ component: "automationAfterResponseDispatch" });

export async function processAutomationJobsAfterResponse(input: {
  jobIds: string[];
  source: string;
}) {
  const jobIds = Array.from(
    new Set(input.jobIds.map((jobId) => jobId.trim()).filter(Boolean))
  );
  if (jobIds.length === 0) {
    return;
  }

  try {
    const result = await processAutomationJobsByIds({
      jobIds,
      source: input.source,
      drainLeadQueue: true,
    });
    logger.info("processAutomationJobsAfterResponse.completed", {
      source: input.source,
      requestedJobCount: jobIds.length,
      leasedJobCount: result.leasedCount,
      processed: result.processed,
    });
  } catch (error) {
    logger.error("processAutomationJobsAfterResponse.failed", error, {
      source: input.source,
      jobIds,
    });
  }
}
