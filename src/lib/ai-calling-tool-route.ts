import { NextRequest } from "next/server";

import {
  handleAICallingToolRequest,
  type AICallingToolName,
} from "@/lib/ai-calling-tools";

export function createAICallingToolRoute(toolName: AICallingToolName) {
  return function POST(req: NextRequest) {
    return handleAICallingToolRequest(req, toolName);
  };
}
