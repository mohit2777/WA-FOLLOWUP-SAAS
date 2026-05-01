import crypto from "crypto";

const GITHUB_AUTHORIZE_URL = "https://github.com/login/oauth/authorize";
const GITHUB_ACCESS_TOKEN_URL = "https://github.com/login/oauth/access_token";
const GITHUB_VIEWER_URL = "https://api.github.com/user";
const GITHUB_MODELS_CALLBACK_PATH = "/api/integrations/github/callback";
const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const REFRESH_BUFFER_MS = 5 * 60 * 1000;

type GitHubTokenResponse = {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  refresh_token_expires_in?: number;
  token_type?: string;
  scope?: string;
  error?: string;
  error_description?: string;
};

function trimOrNull(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function getGitHubModelsEncryptionKey() {
  const secret =
    process.env.GITHUB_TOKEN_ENCRYPTION_SECRET ||
    process.env.ADMIN_CREDENTIALS_SECRET ||
    process.env.NEXTAUTH_SECRET;

  if (!secret) {
    throw new Error(
      "Missing GITHUB_TOKEN_ENCRYPTION_SECRET, ADMIN_CREDENTIALS_SECRET, or NEXTAUTH_SECRET for GitHub Models token encryption."
    );
  }

  return crypto.createHash("sha256").update(secret).digest();
}

function getGitHubModelsClientId() {
  const clientId = trimOrNull(process.env.GITHUB_APP_CLIENT_ID);
  if (!clientId) {
    throw new Error("GITHUB_APP_CLIENT_ID is not configured.");
  }
  return clientId;
}

function getGitHubModelsClientSecret() {
  const clientSecret = trimOrNull(process.env.GITHUB_APP_CLIENT_SECRET);
  if (!clientSecret) {
    throw new Error("GITHUB_APP_CLIENT_SECRET is not configured.");
  }
  return clientSecret;
}

export function isGitHubModelsAppConfigured() {
  return Boolean(
    trimOrNull(process.env.GITHUB_APP_CLIENT_ID) &&
      trimOrNull(process.env.GITHUB_APP_CLIENT_SECRET)
  );
}

export function getGitHubModelsCallbackUrl() {
  const baseUrl = (
    process.env.APP_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");

  return `${baseUrl}${GITHUB_MODELS_CALLBACK_PATH}`;
}

export function buildGitHubModelsAuthorizeUrl(state: string) {
  const url = new URL(GITHUB_AUTHORIZE_URL);
  url.searchParams.set("client_id", getGitHubModelsClientId());
  url.searchParams.set("redirect_uri", getGitHubModelsCallbackUrl());
  url.searchParams.set("state", state);
  return url.toString();
}

export async function exchangeGitHubModelsCode(code: string) {
  return requestGitHubToken({
    client_id: getGitHubModelsClientId(),
    client_secret: getGitHubModelsClientSecret(),
    code,
    redirect_uri: getGitHubModelsCallbackUrl(),
  });
}

export async function refreshGitHubModelsUserAccessToken(refreshToken: string) {
  return requestGitHubToken({
    client_id: getGitHubModelsClientId(),
    client_secret: getGitHubModelsClientSecret(),
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });
}

export async function fetchGitHubViewerLogin(accessToken: string) {
  const response = await fetch(GITHUB_VIEWER_URL, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2026-03-10",
    },
    cache: "no-store",
  });

  const result = await response.json();
  if (!response.ok) {
    const message =
      result?.message || `GitHub viewer lookup failed (${response.status})`;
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
    iv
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
  ciphertext: string | null | undefined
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
      Buffer.from(ivPart, "base64url")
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
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) {
    return null;
  }

  return new Date(Date.now() + seconds * 1000);
}

export function shouldRefreshGitHubToken(expiresAt: Date | null | undefined) {
  if (!expiresAt) {
    return false;
  }

  return expiresAt.getTime() <= Date.now() + REFRESH_BUFFER_MS;
}

async function requestGitHubToken(params: Record<string, string>) {
  const response = await fetch(GITHUB_ACCESS_TOKEN_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams(params),
    cache: "no-store",
  });

  const result = (await response.json()) as GitHubTokenResponse;
  if (!response.ok || result.error) {
    const message =
      result.error_description ||
      result.error ||
      `GitHub token exchange failed (${response.status})`;
    throw new Error(message);
  }

  const accessToken = trimOrNull(result.access_token);
  if (!accessToken) {
    throw new Error("GitHub token exchange did not return an access token.");
  }

  return {
    accessToken,
    accessTokenExpiresAt: expiresAtFromSeconds(result.expires_in),
    refreshToken: trimOrNull(result.refresh_token),
    refreshTokenExpiresAt: expiresAtFromSeconds(
      result.refresh_token_expires_in
    ),
    tokenType: trimOrNull(result.token_type),
    scope: trimOrNull(result.scope),
  };
}
