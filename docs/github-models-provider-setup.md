# AI Provider Setup

The dashboard has one LLM provider selector in `Dashboard -> Settings -> AI`.
It is intentionally limited to the production providers we support for the
WhatsApp chatbot agent:

- `GITHUB` - GitHub Copilot
- `OPENAI` - OpenAI
- `GROQ` - Groq
- `NVIDIA` - NVIDIA NIM
- `GEMINI` - Google Gemini
- `OPENROUTER` - OpenRouter

Knowledge-base lookup does not use embeddings. It stores TXT/CSV text chunks
and ranks them with deterministic keyword search, so no embedding provider is
configured in this app.

## Connection Methods

### GitHub Copilot

Use the device-code login inside the LLM Power card.

1. Select `GitHub Copilot`.
2. Click `Connect GitHub`.
3. Copy the one-time code.
4. Open the GitHub verification URL.
5. Paste the code and approve the account.
6. Save the selected Copilot model.

The app stores the workspace connection, refreshes it when possible, and
exchanges the GitHub token for Copilot runtime tokens when the chatbot runs.
No GitHub deployment env vars are required for the normal product flow.

Advanced fallback: paste a Copilot-enabled GitHub token in the advanced key
field if device login is not available.

### API-key Providers

OpenAI, Groq, NVIDIA NIM, Gemini, and OpenRouter use API keys.

1. Select the provider.
2. Paste the provider API key.
3. Choose one of the curated production models.
4. Optionally click `Fetch Chat Models` to verify live account access.
5. Save.

## Curated Chat Models

These are the models shown immediately in the dashboard before live fetch.

### GitHub Copilot

- `gpt-5-mini`
- `claude-haiku-4-5`
- `gemini-3.1-pro-preview`
- `raptor-mini`

### OpenAI

- `gpt-5-mini`

### Groq

- `openai/gpt-oss-120b`
- `openai/gpt-oss-20b`
- `llama-3.3-70b-versatile`
- `llama-3.1-8b-instant`
- `meta-llama/llama-4-scout-17b-16e-instruct`
- `qwen/qwen3-32b`

### NVIDIA NIM

- `meta/llama-3.3-70b-instruct`

### Gemini

- `gemini-3.1-pro-preview`
- `gemini-3-flash-preview`
- `gemini-3.1-flash-lite-preview`
- `gemini-2.5-flash`
- `gemini-2.5-flash-lite`
- `gemini-2.5-pro`

### OpenRouter

- `openai/gpt-5-mini`
- `google/gemini-3.1-pro-preview`
- `google/gemini-3-flash-preview`
- `openai/gpt-oss-120b`
- `openrouter/auto`

## Runtime Wiring

- OpenAI, Groq, NVIDIA NIM, OpenRouter, and GitHub Models legacy mode use the
  OpenAI-compatible tool-call contract.
- Gemini uses Google Gemini function declarations and function responses.
- GitHub Copilot GPT/Gemini/Raptor models use the Copilot Responses runtime.
- GitHub Copilot Claude models use the Copilot Anthropic Messages runtime.
- The WhatsApp chatbot still receives the same app tools:
  `lookupKnowledgeBase`, `listBusinessAssets`, `replyToLead`,
  `bookCustomerAppointment`, `requestHumanHandoff`,
  `enrollDefaultFollowUpSequence`, and `finalizeConversationTurn`.

## Important Note

Live model availability can still depend on account plan, organization policy,
and provider rollout status. If a model is rejected during validation, fetch the
live list for that provider and select an allowed model.
