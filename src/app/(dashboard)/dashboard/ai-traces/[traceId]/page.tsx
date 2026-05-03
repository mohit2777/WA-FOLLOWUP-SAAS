import TraceDetailClient from "@/components/ai-traces/trace-detail-client";

export default function AiTraceDetailsPage({
  params,
}: {
  params: { traceId: string };
}) {
  return <TraceDetailClient traceId={params.traceId} />;
}
