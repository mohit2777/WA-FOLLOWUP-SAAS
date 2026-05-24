import type { AutomationJobType } from "@prisma/client";

import { inngest } from "@/lib/inngest/client";

export const AUTOMATION_JOB_QUEUED_EVENT = "leadflow/automation.job.queued";

export type AutomationJobQueuedEventData = {
  jobId: string;
  workspaceId: string;
  leadId: string | null;
  type: AutomationJobType;
  source: string;
  traceId?: string | null;
  providerEventId?: string | null;
  inboundExternalMessageId?: string | null;
};

export type QueuedAutomationJobForDispatch = Omit<
  AutomationJobQueuedEventData,
  "source"
>;

export function hasInngestEventDispatchConfig(env = process.env) {
  return Boolean(env.INNGEST_EVENT_KEY?.trim() && env.INNGEST_SIGNING_KEY?.trim());
}

export async function dispatchQueuedAutomationJobsWithInngest(input: {
  jobs: QueuedAutomationJobForDispatch[];
  source: string;
}) {
  const events = input.jobs.map((job) => ({
    id: job.jobId,
    name: AUTOMATION_JOB_QUEUED_EVENT,
    data: {
      ...job,
      source: input.source,
    } satisfies AutomationJobQueuedEventData,
  }));

  if (events.length === 0) {
    return { dispatchedCount: 0 };
  }

  await inngest.send(events);
  return { dispatchedCount: events.length };
}
