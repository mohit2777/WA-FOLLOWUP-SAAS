# Production Logging

This app now emits structured JSON logs for the main production-critical flows:

- `webhooks.whatsapp.*`
- `webhooks.vapi.*`
- `handleIncomingMessage*`
- `executeSequenceNode*`
- `triggerAICall*`
- `bookLeadUsingCalendar*`
- `syncLeadToCrm*`
- `processVapiServerMessage*`
- `enrichVapiAnalysis*`
- `cron.sequences.*`
- `processAutomationJob*`
- `enqueueAutomationJob*`
- `leaseDueAutomationJobs*`

## Environment controls

- `LOG_LEVEL=debug`
  Use this for the most detailed production troubleshooting.
- `LOG_LEVEL=info`
  Recommended default for day-to-day production.
- `LOG_LEVEL=warn`
  Only warnings and errors.
- `LOG_LEVEL=error`
  Errors only.
- `LOG_STACKS=false`
  Disable stack traces if you need smaller logs.

## Log shape

Every log line is JSON and includes:

- `timestamp`
- `level`
- `event`
- `component`
- correlation fields like `requestId`, `jobId`, `workspaceId`, `leadId`, `conversationId`, `callId`, `enrollmentId`
- `durationMs` on timed operations

Sensitive values such as tokens, secrets, authorization headers, and similar fields are automatically redacted.
Phone numbers and emails are masked in structured fields.

## Recommended production setting

For the next phase of real-client rollout:

- set `LOG_LEVEL=debug`
- keep it for the first live week
- then reduce to `info` after the main flows are stable
