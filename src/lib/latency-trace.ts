export type LatencyTraceSnapshot = {
  totalMs: number;
  stages: Record<string, number>;
  counts: Record<string, number>;
};

export type LatencyTrace = {
  measure<T>(stage: string, run: () => Promise<T>): Promise<T>;
  measureSync<T>(stage: string, run: () => T): T;
  record(stage: string, durationMs: number): void;
  snapshot(): LatencyTraceSnapshot;
};

export function createLatencyTrace(): LatencyTrace {
  const startedAt = Date.now();
  const stages: Record<string, number> = {};
  const counts: Record<string, number> = {};

  function record(stage: string, durationMs: number) {
    const normalizedStage = String(stage || "").trim();
    if (!normalizedStage) {
      return;
    }

    const safeDuration = Number.isFinite(durationMs)
      ? Math.max(0, Math.round(durationMs))
      : 0;
    stages[normalizedStage] = (stages[normalizedStage] || 0) + safeDuration;
    counts[normalizedStage] = (counts[normalizedStage] || 0) + 1;
  }

  return {
    async measure<T>(stage: string, run: () => Promise<T>) {
      const stageStartedAt = Date.now();
      try {
        return await run();
      } finally {
        record(stage, Date.now() - stageStartedAt);
      }
    },
    measureSync<T>(stage: string, run: () => T) {
      const stageStartedAt = Date.now();
      try {
        return run();
      } finally {
        record(stage, Date.now() - stageStartedAt);
      }
    },
    record,
    snapshot() {
      return {
        totalMs: Math.max(0, Math.round(Date.now() - startedAt)),
        stages: { ...stages },
        counts: { ...counts },
      };
    },
  };
}
