# V2 Cutover And Archive Plan

## Rule

Do not delete the existing system without a recoverable backup.

The current app is messy, but it contains product learning. It should be archived, not blindly destroyed.

## Before Reset

Required:

1. Commit or stash current work.
2. Create a backup branch or tag.
3. Create a filesystem backup outside the repo.
4. Save important docs.
5. Save schema and migration references.
6. Save env template references without secrets.
7. Record what is intentionally not carried forward.

## Recommended Backup

Create:

- `backup/pre-v2-reset-YYYYMMDD` branch or tag
- `D:\Follow up system backups\WA-FOLLOWUP-SAAS-pre-v2-YYYYMMDD`

Do not expose secrets in the backup summary.

## What To Salvage

Keep as reference:

- workspace concept
- lead concept
- consultant concept
- Priya JSON contract
- deterministic routing rules
- WhatsApp webhook learnings
- provider event concept
- job/trace concept
- TXT/CSV knowledge decision
- Vapi/Bolna provider-neutral idea
- production diagnosis docs

Do not copy blindly:

- serverless-first assumptions
- Inngest dependency
- n8n workflow dependency
- old prompt layering
- old tool-agent fallback chain
- decorative sequence builder work
- Supabase-specific storage/auth assumptions

## Reset Options

Preferred:

- create a new clean folder `leadflow-v2`
- keep old repo untouched as reference

Acceptable:

- create a new branch `v2-rebuild`
- move old app to archive folder inside repo

Riskier:

- delete files in place after backup

The preferred option is safest because it prevents accidental loss while still giving a clean build.

## Cutover Rule

Do not point real WhatsApp traffic to v2 until:

- worker is running
- webhook passes
- Priya reply passes
- dashboard shows lead state
- duplicate webhook test passes
- worker restart recovery passes
- control room shows failures

## Archive Rule

The old app becomes reference material only after v2 Milestone 1 passes.

Until then, the old app is the backup of product learning.
