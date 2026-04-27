import { Resend } from "resend";

let _resend: Resend | null = null;
function getResend(): Resend {
  if (!_resend) {
    _resend = new Resend(process.env.RESEND_API_KEY);
  }
  return _resend;
}

function getFromEmail(): string {
  return process.env.RESEND_FROM_EMAIL!;
}

const APP_URL = process.env.NEXTAUTH_URL;
if (!APP_URL) {
  console.error("CRITICAL: NEXTAUTH_URL environment variable is not set. Email links will not work.");
}

// S13: HTML escape helper to prevent XSS in email templates
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// â”€â”€â”€ SUPABASE EMAIL QUEUE (for heavy loads) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// When SUPABASE_EMAIL_QUEUE_URL is set, emails are enqueued to
// a Supabase Edge Function instead of sent directly via Resend.
const SUPABASE_EMAIL_QUEUE_URL = process.env.SUPABASE_EMAIL_QUEUE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

interface EmailPayload {
  from: string;
  to: string;
  subject: string;
  html: string;
}

async function sendOrQueueEmail(payload: EmailPayload) {
  // If Supabase Edge Function queue is configured, enqueue instead of direct send
  if (SUPABASE_EMAIL_QUEUE_URL && SUPABASE_SERVICE_ROLE_KEY) {
    const response = await fetch(SUPABASE_EMAIL_QUEUE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`Email queue failed (${response.status}): ${errBody}`);
    }

    return { id: "queued" };
  }

  // Direct send via Resend
  const { data, error } = await getResend().emails.send(payload);
  if (error) throw new Error(`Email send failed: ${error.message}`);
  return data;
}

export async function sendInviteEmail(params: {
  to: string;
  inviterName: string;
  workspaceName: string;
  token: string;
  role: string;
}) {
  const inviteUrl = `${APP_URL}/invite/${params.token}`;

  const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 40px 20px;">
        <div style="text-align: center; margin-bottom: 32px;">
          <div style="font-size: 28px; font-weight: 700; color: #111;">LeadFlow AI</div>
        </div>
        <div style="background: #f8f9fa; border-radius: 12px; padding: 32px; text-align: center;">
          <h2 style="font-size: 20px; font-weight: 600; color: #111; margin: 0 0 8px;">You've been invited!</h2>
          <p style="color: #666; font-size: 15px; margin: 0 0 24px;">
            <strong>${escapeHtml(params.inviterName)}</strong> has invited you to join <strong>${escapeHtml(params.workspaceName)}</strong> as a <strong>${escapeHtml(params.role)}</strong>.
          </p>
          <a href="${inviteUrl}" style="display: inline-block; background: #111; color: #fff; padding: 12px 32px; border-radius: 8px; font-size: 15px; font-weight: 500; text-decoration: none;">
            Accept Invitation
          </a>
          <p style="color: #999; font-size: 12px; margin: 24px 0 0;">
            This invitation expires in 7 days. If you didn't expect this, you can ignore this email.
          </p>
        </div>
      </div>
    `;

  return sendOrQueueEmail({
    from: getFromEmail(),
    to: params.to,
    subject: `${params.inviterName} invited you to ${params.workspaceName} on LeadFlow AI`,
    html,
  });
}

export async function sendWelcomeEmail(params: {
  to: string;
  name: string;
}) {
  const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 40px 20px;">
        <div style="text-align: center; margin-bottom: 32px;">
          <div style="font-size: 28px; font-weight: 700; color: #111;">LeadFlow AI</div>
        </div>
        <div style="background: #f8f9fa; border-radius: 12px; padding: 32px;">
          <h2 style="font-size: 20px; font-weight: 600; color: #111; margin: 0 0 8px;">Welcome, ${escapeHtml(params.name)}!</h2>
          <p style="color: #666; font-size: 15px; line-height: 1.6;">
            Your account is ready. Here's what to do next:
          </p>
          <ol style="color: #666; font-size: 14px; line-height: 1.8; padding-left: 20px;">
            <li>Connect your WhatsApp Business number</li>
            <li>Upload your knowledge base (product docs, FAQs)</li>
            <li>Set up your AI calling with Vapi</li>
            <li>Create your first follow-up sequence</li>
          </ol>
          <div style="text-align: center; margin-top: 24px;">
            <a href="${APP_URL}/dashboard/settings" style="display: inline-block; background: #111; color: #fff; padding: 12px 32px; border-radius: 8px; font-size: 15px; font-weight: 500; text-decoration: none;">
              Go to Dashboard
            </a>
          </div>
        </div>
      </div>
    `;

  try {
    return await sendOrQueueEmail({
      from: getFromEmail(),
      to: params.to,
      subject: "Welcome to LeadFlow AI",
      html,
    });
  } catch (err) {
    console.error("Welcome email error:", err);
    return null;
  }
}

export async function sendPasswordResetEmail(params: {
  to: string;
  token: string;
}) {
  const resetUrl = `${APP_URL}/reset-password?token=${params.token}`;

  const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 40px 20px;">
        <div style="text-align: center; margin-bottom: 32px;">
          <div style="font-size: 28px; font-weight: 700; color: #111;">LeadFlow AI</div>
        </div>
        <div style="background: #f8f9fa; border-radius: 12px; padding: 32px; text-align: center;">
          <h2 style="font-size: 20px; font-weight: 600; color: #111; margin: 0 0 8px;">Create New Login Details</h2>
          <p style="color: #666; font-size: 15px; margin: 0 0 24px;">
            Use this one-time secure link to create a new login ID and password. The link expires in 1 hour.
          </p>
          <a href="${resetUrl}" style="display: inline-block; background: #111; color: #fff; padding: 12px 32px; border-radius: 8px; font-size: 15px; font-weight: 500; text-decoration: none;">
            Create New Sign-In
          </a>
          <p style="color: #999; font-size: 12px; margin: 24px 0 0;">
            If you didn't request this, you can ignore this email.
          </p>
        </div>
      </div>
    `;

  return sendOrQueueEmail({
    from: getFromEmail(),
    to: params.to,
    subject: "Create a new sign-in - LeadFlow AI",
    html,
  });
}

// â”€â”€â”€ EMAIL VERIFICATION â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function sendVerificationEmail(params: {
  to: string;
  name: string;
  token: string;
}) {
  const verifyUrl = `${APP_URL}/verify-email?token=${params.token}`;

  const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 40px 20px;">
        <div style="text-align: center; margin-bottom: 32px;">
          <div style="font-size: 28px; font-weight: 700; color: #111;">LeadFlow AI</div>
        </div>
        <div style="background: #f8f9fa; border-radius: 12px; padding: 32px; text-align: center;">
          <h2 style="font-size: 20px; font-weight: 600; color: #111; margin: 0 0 8px;">Verify your email</h2>
          <p style="color: #666; font-size: 15px; margin: 0 0 8px;">
            Hi ${escapeHtml(params.name)}, thanks for signing up!
          </p>
          <p style="color: #666; font-size: 15px; margin: 0 0 24px;">
            Click the button below to verify your email address and activate your account.
          </p>
          <a href="${verifyUrl}" style="display: inline-block; background: #111; color: #fff; padding: 12px 32px; border-radius: 8px; font-size: 15px; font-weight: 500; text-decoration: none;">
            Verify Email Address
          </a>
          <p style="color: #999; font-size: 12px; margin: 24px 0 0;">
            This link expires in 24 hours. If you didn't create this account, you can ignore this email.
          </p>
        </div>
      </div>
    `;

  return sendOrQueueEmail({
    from: getFromEmail(),
    to: params.to,
    subject: "Verify your email - LeadFlow AI",
    html,
  });
}

// â”€â”€â”€ RESEND VERIFICATION (for expired tokens) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function sendResendVerificationEmail(params: {
  to: string;
  name: string;
  token: string;
}) {
  const verifyUrl = `${APP_URL}/verify-email?token=${params.token}`;

  const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 40px 20px;">
        <div style="text-align: center; margin-bottom: 32px;">
          <div style="font-size: 28px; font-weight: 700; color: #111;">LeadFlow AI</div>
        </div>
        <div style="background: #f8f9fa; border-radius: 12px; padding: 32px; text-align: center;">
          <h2 style="font-size: 20px; font-weight: 600; color: #111; margin: 0 0 8px;">New verification link</h2>
          <p style="color: #666; font-size: 15px; margin: 0 0 8px;">
            Hi ${params.name}, here's your new verification link.
          </p>
          <p style="color: #666; font-size: 15px; margin: 0 0 24px;">
            Click below to verify your email and access your account.
          </p>
          <a href="${verifyUrl}" style="display: inline-block; background: #111; color: #fff; padding: 12px 32px; border-radius: 8px; font-size: 15px; font-weight: 500; text-decoration: none;">
            Verify Email Address
          </a>
          <p style="color: #999; font-size: 12px; margin: 24px 0 0;">
            This link expires in 24 hours.
          </p>
        </div>
      </div>
    `;

  return sendOrQueueEmail({
    from: getFromEmail(),
    to: params.to,
    subject: "New verification link - LeadFlow AI",
    html,
  });
}

// â”€â”€â”€ GENERIC SEND EMAIL â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
}) {
  return sendOrQueueEmail({
    from: getFromEmail(),
    to: params.to,
    subject: params.subject,
    html: params.html,
  });
}

