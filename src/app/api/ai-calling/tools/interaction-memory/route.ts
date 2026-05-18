import { NextRequest } from "next/server";

import { handleAICallingToolRequest } from "@/lib/ai-calling-tools";

export async function POST(req: NextRequest) {
  return handleAICallingToolRequest(req, "interaction-memory");
}
