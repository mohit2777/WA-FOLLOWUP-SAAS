# V2 Data Model

## Ownership Rule

Almost every business row must belong to a workspace.

If a row can affect a lead, message, consultant, job, provider event, or dashboard view, it must be scoped by `workspaceId`.

## Core Records

Workspace:

- agency name
- status
- timezone
- WhatsApp configuration
- LLM configuration
- voice configuration

User:

- login identity
- role
- workspace access

Consultant:

- workspace
- name
- phone
- email
- active status
- assignment capacity later

Lead:

- workspace
- name
- phone
- email
- source
- status
- assigned consultant
- latest interaction timestamps

ConversationMessage:

- workspace
- lead
- channel
- direction
- message text
- external message id
- delivery status
- timestamp

LeadQualification:

- workspace
- lead
- intent
- budget
- location
- property type
- purpose
- timeline
- loan approval
- missing fields
- asked fields
- score
- summary
- next best action
- should trigger call

LeadMemory:

- workspace
- lead
- short summary
- latest intent
- useful notes
- objections
- last known stage

KnowledgeDocument:

- workspace
- title
- source type
- raw text or CSV text
- active status

KnowledgeChunk:

- workspace
- document
- searchable text
- tags
- project name if relevant

MediaAsset:

- workspace
- project name
- URL
- media type
- description
- tags
- approved status

ProviderEvent:

- workspace
- provider
- event type
- external id
- raw payload
- status
- processed job id

Job:

- workspace
- lead when applicable
- type
- payload
- status
- run time
- attempts
- max attempts
- lock owner
- lock time
- dedupe key
- last error

AgentTrace:

- workspace
- lead
- job
- stage
- status
- timing
- model
- prompt size
- failure reason

WorkerHeartbeat:

- worker id
- last seen
- current job count
- status

## Isolation Rules

- A lead can only be read through its workspace.
- A consultant can only see leads in their workspace.
- A WhatsApp phone number must resolve to exactly one active workspace.
- A job can only mutate rows in its workspace.
- A provider event can only complete a job in the same workspace.
- A media asset can only be sent for the same workspace.

## V1 Data Model Boundary

V1 only needs enough data to run:

- one workspace
- WhatsApp leads
- messages
- Priya qualification
- jobs
- traces
- consultant assignment
- control room health

Everything else waits.
