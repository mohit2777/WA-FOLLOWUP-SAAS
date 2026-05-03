# GitHub Provider Setup

This app supports GitHub-hosted model usage through two compatible runtime paths:

- GitHub Models catalog/inference
- GitHub Copilot-style runtime token exchange

In practical terms:

- choose the `GITHUB` provider in the app
- if your token fits GitHub Models, the app uses the GitHub Models catalog/inference endpoints
- if your token fits GitHub Copilot-style exchange, the app can exchange it for a short-lived Copilot runtime token automatically
- the app still does **not** borrow your IDE's private Copilot session

## What the app already supports

Current repo paths:

- chat inference: [src/lib/ai/llm.ts](../src/lib/ai/llm.ts)
- embedding inference: [src/lib/ai/embeddings.ts](../src/lib/ai/embeddings.ts)
- runtime credential resolution: [src/lib/ai/runtime-config.ts](../src/lib/ai/runtime-config.ts)
- token import: [src/app/api/integrations/github/token/route.ts](../src/app/api/integrations/github/token/route.ts)
- device login: [src/app/api/integrations/github/device/start/route.ts](../src/app/api/integrations/github/device/start/route.ts)
- callback flow: [src/app/api/integrations/github/callback/route.ts](../src/app/api/integrations/github/callback/route.ts)
- workspace token save + validation: [src/lib/github-models-connection.ts](../src/lib/github-models-connection.ts)

When a GitHub token is saved, the app verifies it by loading the live GitHub catalog/runtime path it can use for that credential.

## Recommended setup paths

### Path A: Fastest setup with no GitHub app

Use this when you want the quickest production path.

1. Create a fine-grained personal access token in GitHub.
2. Give it access to GitHub Models.
3. In this app, go to `Dashboard -> Settings -> AI`.
4. In `GitHub Models Access`, paste the token into `Token import`.
5. Save it.
6. Set:
   - `Primary Provider = GITHUB`
   - `Model = openai/gpt-5-mini`
7. In `Knowledge Base Embeddings`, set:
   - `Embedding Provider = GITHUB`
8. Click `Fetch Embedding Models` and choose one of the live model IDs returned for your token.
9. Save settings.

This is the simplest path because it does not require `GITHUB_APP_CLIENT_ID` or `GITHUB_APP_CLIENT_SECRET`.
If the token also supports Copilot-style exchange, the app can automatically choose that runtime instead of the GitHub Models endpoint.

### Path B: Dashboard login with a GitHub app

Use this when you want a cleaner operator experience from the dashboard.

1. Create a GitHub App.
2. In the GitHub App settings:
   - enable `Device Flow`
   - give the app `Models` account permission set to `Read-only`
   - keep user-to-server token expiration enabled
3. Add the environment variable:
   - `GITHUB_APP_CLIENT_ID`
4. Optional but recommended:
   - `GITHUB_TOKEN_ENCRYPTION_SECRET`
5. If you also want the older redirect/callback path, add:
   - `GITHUB_APP_CLIENT_SECRET`
   - callback URL: `https://<your-domain>/api/integrations/github/callback`
6. Redeploy.
7. In this app, go to `Dashboard -> Settings -> AI`.
8. Click `Start device login`.
9. Open the GitHub verification URL, paste the one-time code, and finish authorization.
10. Set:
   - `Primary Provider = GITHUB`
   - `Model = gpt-5-mini` or another live ID shown by the dashboard
11. Set embeddings:
   - `Embedding Provider = GITHUB`
12. Click `Fetch Embedding Models` and choose one of the live model IDs returned for your token.
13. Save settings.

## What model IDs to use

For GitHub Models catalog tokens, the safest default is:

- chat: `openai/gpt-5-mini`

For Copilot-style runtime tokens, the safer chat IDs are the unprefixed Copilot-style IDs returned by the live models list, for example:

- chat: `gpt-5-mini`
- chat: `claude-opus-4.7`

For embeddings, do not assume one fixed ID across every account. Use the live GitHub catalog in the settings page.

Based on GitHub's official sources checked on May 3, 2026:

- the GitHub Models embeddings API docs use `openai/text-embedding-3-small` as an official request example
- the public GitHub Models marketplace currently shows `OpenAI Text Embedding 3 (small)` and `OpenAI Text Embedding 3 (large)`

The definitive list for your token is still the live `GET https://models.github.ai/catalog/models` result, because that is the catalog GitHub documents as the source of supported model IDs.

## How the runtime chooses credentials

For `provider = GITHUB`, the app resolves credentials in this order:

1. saved GitHub app access token and refresh state
2. manually saved workspace GitHub token
3. environment fallback:
   - `GITHUB_MODELS_TOKEN`
   - `COPILOT_GITHUB_TOKEN`

The provider choice is not silently swapped. If the workspace is configured for `GITHUB`, the app will try to use GitHub-hosted credentials for that workspace.

## How to test it

1. Save the GitHub token or complete device login.
2. Set `Primary Provider = GITHUB`.
3. Save `openai/gpt-5-mini`.
4. Use `Prompt Preview` or a WhatsApp simulator test.
5. Check runtime logs for `resolveChatConfig.resolved`.

Good log signs:

- `provider: "GITHUB"`
- `model: "openai/gpt-5-mini"`
- `keySource: "github_models_connection_or_token"`

## Troubleshooting

### GitHub token saves but no models appear

Likely causes:

- the token does not have GitHub Models access
- the GitHub account or org does not have the needed Models entitlement
- SSO or org authorization is incomplete

### Device login is disabled in the dashboard

Set:

- `GITHUB_APP_CLIENT_ID`

Then redeploy.

### Callback login fails

Only the older redirect path needs:

- `GITHUB_APP_CLIENT_SECRET`
- the exact callback URL registered in GitHub

### Chat works but embeddings fail

Set embeddings separately:

- `Embedding Provider = GITHUB`
- click `Fetch Embedding Models`
- choose a model returned by the live GitHub catalog for your token

If no embedding models are returned, the usual causes are:

- the token does not have GitHub Models access
- the GitHub account or org does not have the needed Models entitlement
- org-level allowlists or policy settings are hiding those models for that account

## Official references used

- GitHub Models quickstart
- GitHub Models catalog API
- GitHub Models inference API
- GitHub Models embeddings API
- GitHub Models marketplace catalog
- GitHub Copilot supported models
- GitHub Copilot model hosting
- GitHub App user authorization and device flow docs
