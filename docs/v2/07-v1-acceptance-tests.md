# V1 Acceptance Tests

## Test 1: WhatsApp Inbound Reply

Given:

- workspace has valid WhatsApp and LLM settings
- lead sends a WhatsApp message

Expected:

- webhook returns fast
- provider event is saved
- lead is created or updated
- inbound message is saved
- job is created
- worker processes job
- Priya sends one WhatsApp reply
- qualification is stored
- dashboard shows the turn

## Test 2: JSON Never Leaks

Given:

- Priya returns structured JSON

Expected:

- only `message` is sent to WhatsApp
- internal fields are stored
- no score, summary object, or data point object appears in the lead-facing message

## Test 3: Duplicate Webhook Does Not Duplicate Reply

Given:

- Meta sends the same inbound message twice

Expected:

- provider event is deduped
- only one inbound message is processed
- only one outbound reply is sent

## Test 4: Worker Restart Recovery

Given:

- worker leases a job
- worker dies before completion

Expected:

- lease expires
- next worker cycle picks it up
- job is retried safely
- no duplicate reply is sent after a successful send

## Test 5: LLM Failure Is Visible

Given:

- LLM times out or fails

Expected:

- lead receives safe fallback when appropriate
- job/trace records failure
- dashboard shows the failure reason
- operator can retry if safe

## Test 6: No-Reply Follow-Up

Given:

- Priya asks for one missing field
- lead does not reply within wait window

Expected:

- follow-up job becomes due
- worker sends focused follow-up
- duplicate follow-up is prevented
- if lead replies before follow-up, follow-up is cancelled

## Test 7: Consultant Visibility

Given:

- lead has qualification data

Expected:

- consultant sees summary
- known data points
- missing data points
- next best action
- conversation history

## Test 8: Workspace Isolation

Given:

- two workspaces exist
- each has leads and WhatsApp config

Expected:

- workspace A cannot see workspace B leads
- workspace A job cannot mutate workspace B rows
- WhatsApp phone number resolves to only one active workspace

## Test 9: Control Room Truth

Given:

- pending jobs, failed jobs, and worker heartbeat exist

Expected:

- control room shows worker alive/dead
- pending count
- oldest pending age
- failed count
- retry action

## V1 Is Not Ready Until

All tests above pass locally and on the target Linux deployment.
