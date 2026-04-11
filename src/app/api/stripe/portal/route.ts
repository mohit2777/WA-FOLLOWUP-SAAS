import { NextResponse } from "next/server";
import { getCurrentUser, getWorkspaceForAPI } from "@/lib/session";
import { createPortalSession } from "@/lib/stripe";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const membership = await getWorkspaceForAPI(user.id!);
  if (!membership) return NextResponse.json({ error: "No workspace" }, { status: 404 });

  if (!["OWNER", "ADMIN"].includes(membership.role)) {
    return NextResponse.json({ error: "Only owners can manage billing" }, { status: 403 });
  }

  try {
    const url = await createPortalSession(membership.workspaceId);
    return NextResponse.json({ url });
  } catch (error: any) {
    console.error("Portal error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
