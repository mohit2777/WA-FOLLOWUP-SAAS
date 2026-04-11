import { serve } from "inngest/next";
import { inngest } from "@/lib/inngest/client";
import {
  handleIncomingMessage,
  executeSequenceNode,
  startSequence,
  triggerAICall,
  processDocument,
  syncLeadToCrm,
} from "@/lib/inngest/functions";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    handleIncomingMessage,
    executeSequenceNode,
    startSequence,
    triggerAICall,
    processDocument,
    syncLeadToCrm,
  ],
});
