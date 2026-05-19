import TraceDetailClient from "@/components/ai-traces/trace-detail-client";

export default async function AiTraceDetailsPage({
  params,
}: {
  params: Promise<{ traceId: string }>;
}) {
  const { traceId } = await params;

  return <TraceDetailClient traceId={traceId} />;
}
