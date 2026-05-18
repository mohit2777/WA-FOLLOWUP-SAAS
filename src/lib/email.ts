type EmailPayload = {
  to: string;
  subject: string;
  html: string;
};

function reportWorkspaceEmailNotConfigured(action: string, to: string) {
  console.warn(
    `${action} skipped for ${to}: deployment-level email delivery has been removed. Configure email per workspace before enabling outbound email.`
  );
}

export async function sendInviteEmail(params: {
  to: string;
  inviterName: string;
  workspaceName: string;
  token: string;
  role: string;
}) {
  reportWorkspaceEmailNotConfigured("Invite email", params.to);
  return null;
}

export async function sendWelcomeEmail(params: {
  to: string;
  name: string;
}) {
  reportWorkspaceEmailNotConfigured("Welcome email", params.to);
  return null;
}

export async function sendVerificationEmail(params: {
  to: string;
  name: string;
  token: string;
}) {
  reportWorkspaceEmailNotConfigured("Verification email", params.to);
  return null;
}

export async function sendResendVerificationEmail(params: {
  to: string;
  name: string;
  token: string;
}) {
  reportWorkspaceEmailNotConfigured("Resend verification email", params.to);
  return null;
}

export async function sendEmail(params: EmailPayload) {
  reportWorkspaceEmailNotConfigured("Generic email", params.to);
  return null;
}
