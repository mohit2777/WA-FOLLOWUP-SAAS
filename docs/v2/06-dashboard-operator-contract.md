# V2 Dashboard And Operator Contract

## Dashboard Purpose

The dashboard exists to help humans convert leads and detect failures.

It is not decoration. If the system fails, the dashboard must show where and why.

## Required Screens For V1

Workspace settings:

- agency name
- WhatsApp credentials status
- LLM credentials status
- consultant setup

Lead inbox:

- latest leads
- latest message
- status
- assigned consultant
- qualification stage
- next action

Lead detail:

- conversation timeline
- Priya qualification summary
- data points
- missing fields
- asked fields
- consultant next best action
- automation state
- job/trace history

Consultant desk:

- assigned leads
- priority leads
- what to say next
- latest Priya summary
- booking or follow-up status

Control room:

- worker heartbeat
- pending jobs
- oldest pending job
- failed jobs
- stuck jobs
- provider events
- recent traces
- retry action

Knowledge:

- upload TXT/CSV only
- show parsed rows/snippets
- active/inactive status
- no PDF in v1

## Operator Questions The Dashboard Must Answer

For any lead:

- did we receive the message?
- did we reply?
- what did Priya understand?
- what is missing?
- what is the next action?
- did a job fail?
- can I retry it?
- has a consultant taken over?

For the system:

- is the worker alive?
- are jobs backing up?
- are WhatsApp sends failing?
- is the LLM failing?
- are leads stuck without reply?

## V1 Visual Standard

The dashboard can be simple.

It must be:

- clear
- fast
- truthful
- operationally useful

Do not spend v1 time on heavy animations or decorative redesign before the control room tells the truth.
