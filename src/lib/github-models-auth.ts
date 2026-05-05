import crypto from "crypto";

import { createLogger } from "@/lib/logging";

const GITHUB_DEVICE_CODE_URL = "https://github.com/login/device/code";
const GITHUB_ACCESS_TOKEN_URL = "https://github.com/login/oauth/access_token";
const GITHUB_VIEWER_URL = "https://api.github.com/user";
// Public OAuth client id used by OpenClaw's GitHub Copilot device flow.
// Device flow does not require a client secret, and the user approves access
// directly on github.com/login/device with the one-time code.
const GITHUB_COPILOT_DEVICE_CLIENT_ID = "Iv1.b507a08c87ecfe98";
const GITHUB_COPILOT_DEVICE_SCOPE = "read:user";
const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const DEFAULT_REFRESH_BUFFER_MS = 15 * 60 * 1000;
const DEFAULT_GITHUB_AUTH_TIMEOUT_MS = 15_000;
const TOKEN_EXPIRY_GRACE_MS = 30_000;

const logger = createLogger({ component: "githubModelsAuth" });

type GitHubTokenResponse = {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  refresh_token_expires_in?: number;
  token_type?: string;
  scope?: string;
  error?: string;
  error_description?: string;
  interval?: number;
};

type GitHubDeviceCodeResponse = {
  device_code?: string;
  user_code?: string;
  verification_uri?: string;
  expires_in?: number;
  interval?: number;
  error?: string;
  error_description?: string;
};

export type GitHubDeviceFlowStart = {
  deviceCode: string;
  userCode: string;
  verificationUri: string;
  expiresIn: number;
  interval: number;
};

export type GitHubDeviceFlowPollResult =
  | {
      status: "pending";
      error: "authorization_pending" | "slow_down";
      interval: number;
      message: string;
    }
  | {
      status: "error";
      error:
        | "expired_token"
        | "access_denied"
        | "incorrect_client_credentials"
        | "device_flow_disabled"
        | "unsupported_grant_type"
        | "incorrect_device_code"
        | "unknown_error";
      message: string;
    }
  | ({
      status: "authorized";
    } & Awaited<ReturnType<typeof requestGitHubToken>>);

function trimOrNull(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function readBoundedNumberEnv(
  name: string,
  fallback: number,
  min: number,
  max: number,
) {
  const raw = process.env[name];
  if (!raw) {
    return fallback;
  }

  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    logger.warn("githubAuth.invalidNumericEnv", {
      name,
      value: raw,
      fallback,
    });
    return fallback;
  }

  return Math.min(Math.max(parsed, min), max);
}

function getGitHubAuthTimeoutMs() {
  return readBoundedNumberEnv(
    "GITHUB_AUTH_TIMEOUT_MS",
    DEFAULT_GITHUB_AUTH_TIMEOUT_MS,
    3_000,
    60_000,
  );
}

export function getGitHubTokenRefreshBufferMs() {
  return readBoundedNumberEnv(
    "GITHUB_TOKEN_REFRESH_BUFFER_MINUTES",
    DEFAULT_REFRESH_BUFFER_MS / 60_000,
    1,
    180,
  ) * 60_000;
}

async function fetchGitHubJson<T>(
  url: string,
  init: RequestInit,
  operation: string,
) {
  const timeoutMs = getGitHubAuthTimeoutMs();

  try {
    const response = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const result = (await response.json().catch(() => ({}))) as T;
    return { response, result };
  } catch (error) {
    if (isAbortError(error)) {
      throw new Error(`${operation} timed out after ${timeoutMs}ms.`);
    }
    throw error;
  }
}

function isAbortError(error: unknown) {
  return (
    error instanceof DOMException && error.name === "TimeoutError"
  ) || (
    error instanceof Error &&
    (error.name === "AbortError" || error.name === "TimeoutError")
  );
}

function getGitHubModelsEncryptionKey() {
  const secret =
    process.env.GITHUB_TOKEN_ENCRYPTION_SECRET ||
    process.env.ADMIN_CREDENTIALS_SECRET ||
    process.env.NEXTAUTH_SECRET;

  if (!secret) {
    throw new Error(
      "Missing GITHUB_TOKEN_ENCRYPTION_SECRET, ADMIN_CREDENTIALS_SECRET, or NEXTAUTH_SECRET for GitHub Models token encryption.",
    );
  }

  return crypto.createHash("sha256").update(secret).digest();
}

export function isGitHubModelsDeviceFlowConfigured() {
  return Boolean(trimOrNull(GITHUB_COPILOT_DEVICE_CLIENT_ID));
}

export async function refreshGitHubModelsUserAccessToken(refreshToken: string) {
  return requestGitHubToken({
    client_id: GITHUB_COPILOT_DEVICE_CLIENT_ID,
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });
}

export async function startGitHubModelsDeviceFlow() {
  const { response, result } = await fetchGitHubJson<GitHubDeviceCodeResponse>(
    GITHUB_DEVICE_CODE_URL,
    {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: GITHUB_COPILOT_DEVICE_CLIENT_ID,
      scope: GITHUB_COPILOT_DEVICE_SCOPE,
    }),
    },
    "GitHub device flow start",
  );

  if (!response.ok || result.error) {
    const message =
      result.error === "device_flow_disabled"
        ? "GitHub device login is built into the app, but Device Flow is not enabled for the registered GitHub OAuth client yet."
        : result.error_description ||
          result.error ||
          `GitHub device flow start failed (${response.status})`;
    throw new Error(message);
  }

  const deviceCode = trimOrNull(result.device_code);
  const userCode = trimOrNull(result.user_code);
  const verificationUri = trimOrNull(result.verification_uri);
  const expiresIn =
    typeof result.expires_in === "number" && Number.isFinite(result.expires_in)
      ? result.expires_in
      : 900;
  const interval =
    typeof result.interval === "number" && Number.isFinite(result.interval)
      ? result.interval
      : 5;

  if (!deviceCode || !userCode || !verificationUri) {
    throw new Error(
      "GitHub device flow did not return a complete verification payload.",
    );
  }

  return {
    deviceCode,
    userCode,
    verificationUri,
    expiresIn,
    interval,
  } satisfies GitHubDeviceFlowStart;
}

export async function pollGitHubModelsDeviceFlow(
  deviceCode: string,
  currentIntervalSeconds?: number | null,
): Promise<GitHubDeviceFlowPollResult> {
  const { response, result } = await fetchGitHubJson<GitHubTokenResponse>(
    GITHUB_ACCESS_TOKEN_URL,
    {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: GITHUB_COPILOT_DEVICE_CLIENT_ID,
      device_code: deviceCode,
      grant_type: "urn:ietf:params:oauth:grant-type:device_code",
    }),
    },
    "GitHub device flow poll",
  );

  if (
    result.error === "authorization_pending" ||
    result.error === "slow_down"
  ) {
    const currentInterval =
      typeof currentIntervalSeconds === "number" &&
      Number.isFinite(currentIntervalSeconds) &&
      currentIntervalSeconds > 0
        ? currentIntervalSeconds
        : 5;
    const returnedInterval =
      typeof result.interval === "number" && Number.isFinite(result.interval)
        ? result.interval
        : null;
    const interval =
      result.error === "slow_down"
        ? Math.max(returnedInterval || 0, currentInterval + 5)
        : returnedInterval || currentInterval;

    return {
      status: "pending",
      error: result.error,
      interval,
      message:
        result.error_description ||
        (result.error === "slow_down"
          ? "GitHub asked the app to slow down polling."
          : "Waiting for GitHub authorization to complete."),
    };
  }

  if (!response.ok || result.error) {
    const normalizedError =
      result.error === "expired_token" ||
      result.error === "access_denied" ||
      result.error === "incorrect_client_credentials" ||
      result.error === "device_flow_disabled" ||
      result.error === "unsupported_grant_type" ||
      result.error === "incorrect_device_code"
        ? result.error
        : "unknown_error";

    return {
      status: "error",
      error: normalizedError,
      message:
        result.error === "device_flow_disabled"
          ? "GitHub device login is built into the app, but Device Flow is not enabled for the registered GitHub OAuth client yet."
          : result.error_description ||
            result.error ||
            `GitHub device flow failed (${response.status})`,
    };
  }

  return {
    status: "authorized",
    ...mapGitHubTokenResponse(result),
  };
}

export async function fetchGitHubViewerLogin(accessToken: string) {
  const { response, result } = await fetchGitHubJson<Record<string, unknown>>(
    GITHUB_VIEWER_URL,
    {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2026-03-10",
    },
    },
    "GitHub viewer lookup",
  );

  if (!response.ok) {
    const rawMessage = result?.message;
    const message =
      typeof rawMessage === "string" && rawMessage.trim()
        ? rawMessage.trim()
        : `GitHub viewer lookup failed (${response.status})`;
    throw new Error(message);
  }

  const login = trimOrNull(result?.login);
  if (!login) {
    throw new Error("GitHub viewer lookup did not return a login.");
  }

  return login;
}

export function encryptGitHubRefreshToken(refreshToken: string) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(
    ALGORITHM,
    getGitHubModelsEncryptionKey(),
    iv,
  );
  const encrypted = Buffer.concat([
    cipher.update(refreshToken, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [iv, authTag, encrypted]
    .map((value) => value.toString("base64url"))
    .join(".");
}

export function decryptGitHubRefreshToken(
  ciphertext: string | null | undefined,
) {
  if (!ciphertext) {
    return null;
  }

  const [ivPart, authTagPart, encryptedPart] = ciphertext.split(".");
  if (!ivPart || !authTagPart || !encryptedPart) {
    return null;
  }

  try {
    const decipher = crypto.createDecipheriv(
      ALGORITHM,
      getGitHubModelsEncryptionKey(),
      Buffer.from(ivPart, "base64url"),
    );
    decipher.setAuthTag(Buffer.from(authTagPart, "base64url"));

    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encryptedPart, "base64url")),
      decipher.final(),
    ]);

    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

export function expiresAtFromSeconds(seconds: number | null | undefined) {
  if (
    typeof seconds !== "number" ||
    !Number.isFinite(seconds) ||
    seconds <= 0
  ) {
    return null;
  }

  return new Date(Date.now() + seconds * 1000);
}

export function shouldRefreshGitHubToken(expiresAt: Date | null | undefined) {
  if (!expiresAt) {
    return false;
  }

  return expiresAt.getTime() <= Date.now() + getGitHubTokenRefreshBufferMs();
}

export function isGitHubTokenExpired(expiresAt: Date | null | undefined) {
  if (!expiresAt) {
    return false;
  }

  return expiresAt.getTime() <= Date.now() + TOKEN_EXPIRY_GRACE_MS;
}

async function requestGitHubToken(params: Record<string, string | undefined>) {
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (!value) {
      continue;
    }
    body.set(key, value);
  }

  const { response, result } = await fetchGitHubJson<GitHubTokenResponse>(
    GITHUB_ACCESS_TOKEN_URL,
    {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
    },
    "GitHub token exchange",
  );

  if (!response.ok || result.error) {
    const message =
      result.error_description ||
      result.error ||
      `GitHub token exchange failed (${response.status})`;
    throw new Error(message);
  }

  return mapGitHubTokenResponse(result);
}

function mapGitHubTokenResponse(result: GitHubTokenResponse) {
  const accessToken = trimOrNull(result.access_token);
  if (!accessToken) {
    throw new Error("GitHub token exchange did not return an access token.");
  }

  return {
    accessToken,
    accessTokenExpiresAt: expiresAtFromSeconds(result.expires_in),
    refreshToken: trimOrNull(result.refresh_token),
    refreshTokenExpiresAt: expiresAtFromSeconds(
      result.refresh_token_expires_in,
    ),
    tokenType: trimOrNull(result.token_type),
    scope: trimOrNull(result.scope),
  };
}
