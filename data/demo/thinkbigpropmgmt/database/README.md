# ThinkBig Database Files

This folder contains the database-facing fixtures for the ThinkBig production demo.

## Files

- `default-follow-up-sequence.json`
  Default sequence loaded into `Sequence` and `SequenceNode`.
- `import-map.csv`
  Exact source-to-database map for the demo pack.
- `demo-env.template`
  Blank seed-time environment template. Keep filled values out of git.
- `workspace-profile.reference.md`
  Human-readable profile mirrored by the seed script into `Workspace.metadata`.

## Load Command

From the repo root:

```bash
npm run demo:seed:thinkbig -- --env-file data/demo/thinkbigpropmgmt/database/demo-env.local
```

For real RAG/vector search, include:

```bash
--embedding-api-key "sk-..." --index-knowledge true
```

For a dry demo without real providers:

```bash
npm run demo:seed:thinkbig -- --use-mock-providers true
```

## Activation Rule

The follow-up sequence is seeded as default but inactive. Activate it only after:

- WhatsApp config is active.
- AI config has a real provider connection.
- Vapi or Bolna calling is configured if the AI callback node remains in the sequence.
- A test lead can receive a WhatsApp reply successfully.

Use `THINKBIG_DEMO_ACTIVATE_SEQUENCE=true` only when those checks are complete.
