# V2 Job System

## Purpose

The job system is the spine of the product. It makes the system reliable when a model is slow, WhatsApp fails, the server restarts, or a lead goes silent.

## Job Ownership

Jobs live in the database. The worker leases them.

The web app can create jobs. The worker executes jobs. The dashboard observes jobs and can retry failed jobs.

## Required Job Types

`PROCESS_WHATSAPP_INBOUND`

- created when a WhatsApp user sends a message
- sends Priya or deterministic reply
- updates qualification state

`SEND_WHATSAPP_FOLLOWUP`

- created when Priya asked a question and the lead did not reply
- sends one focused follow-up

`EVALUATE_LEAD_ROUTING`

- checks whether the lead should wait, get follow-up, get a call, or go to consultant

`TRIGGER_AI_CALL`

- starts an AI call only when rules allow it

`PROCESS_CALL_RESULT`

- stores call outcome
- updates qualification
- assigns consultant if needed

`REFRESH_LEAD_SUMMARY`

- optional slower job after reply
- refreshes summary without blocking WhatsApp response

## Statuses

`PENDING`

- job exists and is waiting for run time

`LEASED`

- worker is currently processing it

`SUCCEEDED`

- job completed successfully

`FAILED_RETRYABLE`

- temporary failure; job will run again

`FAILED_FINAL`

- permanent failure; operator must see it

`CANCELLED`

- no longer needed because lead replied or status changed

## Leasing Rules

- worker selects due jobs
- worker locks jobs with database-level row locking
- one lead should not have two state-mutating jobs running at the same time
- lock expires if worker dies
- expired lock is recovered by a later worker loop

## Retry Rules

Retry temporary failures:

- provider timeout
- network error
- temporary LLM error
- WhatsApp send rate limit

Do not retry permanent failures blindly:

- invalid workspace config
- missing WhatsApp token
- unknown workspace
- invalid lead ownership
- malformed provider payload

## Dedupe Rules

Every external event should have a dedupe key.

Examples:

- WhatsApp inbound message id
- WhatsApp delivery status id
- call provider event id
- follow-up key using lead id and step id

Dedupe prevents:

- duplicate replies
- duplicate calls
- duplicate follow-ups
- duplicate consultant handoff

## Worker Health

The worker must write a heartbeat.

Dashboard must show:

- worker last seen
- pending job count
- oldest pending job age
- leased job count
- expired lease count
- failed job count

## V1 Rule

If the job system is not reliable, the product is not ready. UI polish does not matter until the worker can recover and explain failures.
