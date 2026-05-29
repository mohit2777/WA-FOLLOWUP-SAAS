import { prisma } from "@/lib/db";
import { createLogger } from "@/lib/logging";
import { checkAndRenewWhatsAppAccessToken } from "@/lib/whatsapp-token-renewal";

const META_GRAPH_URL = "https://graph.facebook.com/v21.0";
const logger = createLogger({ component: "whatsappEmbeddedSignup" });

/**
 * WhatsApp Embedded Signup integration.
 *
 * Flow:
 * 1. Frontend loads Meta Facebook Login SDK & renders the "Login with Facebook" button
 *    with config_id pointing to your Embedded Signup configuration.
 * 2. User completes the flow → returns an auth code.
 * 3. Backend exchanges that code for a long-lived System User Access Token.
 * 4. Backend retrieves the WABA ID and Phone Number ID using the Graph API.
 * 5. Saves everything to WhatsAppConfig for the workspace.
 *
 * References:
 * - https://developers.facebook.com/docs/whatsapp/embedded-signup
 * - https://developers.facebook.com/docs/whatsapp/embedded-signup/manage-accounts
 */

interface EmbeddedSignupExchangeResult {
  accessToken: string;
  wabaId: string;
  phoneNumberId: string;
  displayPhoneNumber: string;
  businessAccountId: string;
}

/**
 * Exchange the short-lived code from the Embedded Signup popup
 * for a long-lived access token and provision the WhatsApp account.
 */
export async function exchangeEmbeddedSignupCode(
  code: string,
  input: {
    metaAppId: string;
    appSecret: string;
  },
): Promise<EmbeddedSignupExchangeResult> {
  // Step 1: Exchange code for access token
  const tokenRes = await fetch(
    `${META_GRAPH_URL}/oauth/access_token?` +
      new URLSearchParams({
        client_id: input.metaAppId,
        client_secret: input.appSecret,
        code,
      }),
    { method: "GET" }
  );

  if (!tokenRes.ok) {
    const err = await tokenRes.json();
    throw new Error(`Token exchange failed: ${JSON.stringify(err)}`);
  }

  const { access_token } = await tokenRes.json();

  // Step 2: Debug token to get the WABA info
  const debugRes = await fetch(
    `${META_GRAPH_URL}/debug_token?input_token=${access_token}&access_token=${input.metaAppId}|${input.appSecret}`
  );
  const debugData = await debugRes.json();
  const granularScopes = debugData.data?.granular_scopes || [];

  // Step 3: Get the WABA ID from scopes
  const whatsappScope = granularScopes.find(
    (s: any) => s.scope === "whatsapp_business_management"
  );
  const wabaId = whatsappScope?.target_ids?.[0];

  if (!wabaId) {
    throw new Error("Could not find WABA ID in embedded signup result");
  }

  // Step 4: Get phone numbers registered to this WABA
  const phoneRes = await fetch(
    `${META_GRAPH_URL}/${wabaId}/phone_numbers`,
    {
      headers: { Authorization: `Bearer ${access_token}` },
    }
  );
  const phoneData = await phoneRes.json();
  const phoneInfo = phoneData.data?.[0];

  if (!phoneInfo) {
    throw new Error("No phone number found on the WABA");
  }

  // Step 5: Subscribe the app to the WABA for webhooks
  await fetch(`${META_GRAPH_URL}/${wabaId}/subscribed_apps`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${access_token}`,
      "Content-Type": "application/json",
    },
  });

  return {
    accessToken: access_token,
    wabaId,
    phoneNumberId: phoneInfo.id,
    displayPhoneNumber: phoneInfo.display_phone_number,
    businessAccountId: wabaId,
  };
}

/**
 * Save the Embedded Signup result to the workspace.
 */
export async function saveEmbeddedSignupResult(
  workspaceId: string,
  result: EmbeddedSignupExchangeResult,
  input: {
    metaAppId: string;
    appSecret: string;
  },
) {
  const verifyToken = generateVerifyToken();

  const config = await prisma.whatsAppConfig.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      provider: "META",
      phoneNumberId: result.phoneNumberId,
      businessAccountId: result.businessAccountId,
      wabaId: result.wabaId,
      accessToken: result.accessToken,
      verifyToken,
      webhookSecret: input.appSecret,
      displayPhoneNumber: result.displayPhoneNumber,
      metaAppId: input.metaAppId,
      embeddedSignupCompleted: true,
      isActive: true,
    },
    update: {
      provider: "META",
      phoneNumberId: result.phoneNumberId,
      businessAccountId: result.businessAccountId,
      wabaId: result.wabaId,
      accessToken: result.accessToken,
      verifyToken,
      webhookSecret: input.appSecret,
      displayPhoneNumber: result.displayPhoneNumber,
      metaAppId: input.metaAppId,
      embeddedSignupCompleted: true,
      isActive: true,
    },
  });

  await checkAndRenewWhatsAppAccessToken(config, {
    source: "embedded_signup",
    createInformationalLog: true,
  }).catch((error) => {
    logger.warn("whatsapp.embeddedSignup.tokenCheckFailed", {
      workspaceId,
      error,
    });
  });

  return { verifyToken, displayPhoneNumber: result.displayPhoneNumber };
}

/**
 * Register the webhook URL for a specific WABA.
 */
export async function registerWebhook(wabaId: string, accessToken: string) {
  const webhookUrl = `${
    (process.env.APP_URL || process.env.NEXTAUTH_URL || "http://localhost:3000").replace(/\/$/, "")
  }/api/webhooks/whatsapp`;

  const res = await fetch(`${META_GRAPH_URL}/${wabaId}/subscribed_apps`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ override_callback_uri: webhookUrl }),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(`Webhook registration failed: ${JSON.stringify(err)}`);
  }

  return true;
}

function generateVerifyToken(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < bytes.length; i++) {
    result += chars[bytes[i] % chars.length];
  }
  return result;
}
