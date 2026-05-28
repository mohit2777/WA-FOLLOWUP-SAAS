import { NextResponse } from "next/server";

import { AutomationRecoveryError } from "@/lib/automation/recovery";
import { getWorkspaceMembershipWithRole } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

export async function requireAutomationRecoveryAdmin() {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      membership: null,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const { membership, error } = await getWorkspaceMembershipWithRole(
    user.id!,
    "ADMIN"
  );
  if (!membership) {
    return {
      user: null,
      membership: null,
      response: NextResponse.json(
        {
          error:
            error === "Forbidden"
              ? "Admin access required for recovery actions."
              : "No workspace",
        },
        { status: error === "Forbidden" ? 403 : 404 }
      ),
    };
  }

  return { user, membership, response: null };
}

export function automationRecoveryErrorResponse(error: unknown) {
  if (error instanceof AutomationRecoveryError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status }
    );
  }

  const message =
    error instanceof Error ? error.message : "Automation recovery failed.";
  return NextResponse.json({ error: message }, { status: 500 });
}
