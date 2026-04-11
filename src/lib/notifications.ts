import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email";

export type NotificationType =
  | "newLead"
  | "leadQualified"
  | "leadScoreChange"
  | "sequenceComplete"
  | "sequenceFailed"
  | "newBooking"
  | "bookingReminder"
  | "weeklyDigest"
  | "billingAlerts"
  | "teamUpdates";

/**
 * Send a notification email to a user, respecting their preferences.
 * Returns true if sent, false if preference is off or user not found.
 */
export async function sendNotification({
  userId,
  workspaceId,
  type,
  subject,
  html,
}: {
  userId: string;
  workspaceId: string;
  type: NotificationType;
  subject: string;
  html: string;
}): Promise<boolean> {
  // Get user email
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, name: true },
  });
  if (!user) return false;

  // Check notification preference
  const pref = await prisma.notificationPreference.findUnique({
    where: {
      userId_workspaceId: { userId, workspaceId },
    },
  });

  // If no preference record exists, use defaults (all enabled except leadScoreChange)
  const defaultsOff: NotificationType[] = ["leadScoreChange"];
  if (pref) {
    if (!(pref as any)[type]) return false;
  } else if (defaultsOff.includes(type)) {
    return false;
  }

  try {
    await sendEmail({
      to: user.email,
      subject,
      html,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Send a notification to all members of a workspace.
 */
export async function notifyWorkspaceMembers({
  workspaceId,
  type,
  subject,
  html,
  excludeUserId,
}: {
  workspaceId: string;
  type: NotificationType;
  subject: string;
  html: string;
  excludeUserId?: string;
}): Promise<number> {
  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId },
    select: { userId: true },
  });

  let sent = 0;
  for (const member of members) {
    if (excludeUserId && member.userId === excludeUserId) continue;
    const ok = await sendNotification({
      userId: member.userId,
      workspaceId,
      type,
      subject,
      html,
    });
    if (ok) sent++;
  }
  return sent;
}
