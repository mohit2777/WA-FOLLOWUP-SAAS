# GitHub Provider Setup

This app now treats GitHub as a workspace-level provider that is configured from the dashboard UI.

There are 2 supported ways to supply GitHub credentials:

1. `Start device login` in `Dashboard -> Settings -> AI`
2. `Save token` in the same card

No GitHub deployment env vars are required for the normal product flow.

## What this means

- each workspace admin can connect a different GitHub account from the UI
- the saved GitHub credential is used for both chat and embeddings
- the runtime auto-detects whether the credential should run through:
  - GitHub Models catalog/inference
  - or a GitHub Copilot-style runtime exchange
- the app does not borrow a private IDE session

## Repo wiring

- device login start: [src/app/api/integrations/github/device/start/route.ts](../src/app/api/integrations/github/device/start/route.ts)
- device login poll: [src/app/api/integrations/github/device/poll/route.ts](../src/app/api/integrations/github/device/poll/route.ts)
- token import: [src/app/api/integrations/github/token/route.ts](../src/app/api/integrations/github/token/route.ts)
- workspace token save + validation: [src/lib/github-models-connection.ts](../src/lib/github-models-connection.ts)
- runtime credential resolution: [src/lib/ai/runtime-config.ts](../src/lib/ai/runtime-config.ts)
- GitHub runtime detection: [src/lib/ai/github-runtime.ts](../src/lib/ai/github-runtime.ts)
- model fetching: [src/lib/integration-metadata.ts](../src/lib/integration-metadata.ts)

## Recommended operator flow

1. Go to `Dashboard -> Settings -> AI`
2. In `GitHub Models Access`, click `Start device login`
3. Open the GitHub verification URL
4. Enter the one-time code
5. Wait for the dashboard to confirm the connected GitHub account
6. Set:
   - `Primary Provider = GITHUB`
7. Click `Fetch Chat Models`
8. Pick the live model returned for that account
9. Set:
   - `Embedding Provider = GITHUB`
10. Click `Fetch Embedding Models`
11. Pick the live embedding model returned for that account
12. Save settings

## Token import fallback

If device login is unavailable or you want a faster manual setup:

1. Paste a supported GitHub token in the same card
2. Click `Save token`
3. Fetch live chat and embedding models
4. Save the selected models

Supported token families for GitHub Copilot / GitHub-hosted usage:

- `gho_`
- `ghu_`
- `github_pat_`

## Model ID expectations

The exact IDs depend on the runtime GitHub allows for the connected account.

Typical chat IDs:

- `gpt-5-mini`
- `openai/gpt-5-mini`
- `claude-opus-4.7`

Typical embedding IDs:

- `text-embedding-3-small`
- `openai/text-embedding-3-small`

Always trust the live fetched model list over a hardcoded guess.

## Troubleshooting

### Device login starts but GitHub says device flow is disabled

The built-in GitHub OAuth client must have `Device Flow` enabled in GitHub developer settings.

### Token saves but no models load

Likely causes:

- the GitHub account does not have the required Models / Copilot entitlement
- the token lacks usable GitHub-hosted model access
- organization policy or SSO authorization blocks model access

### Chat works but embeddings do not

Fetch the live embedding list separately and save a GitHub embedding model for the workspace.
