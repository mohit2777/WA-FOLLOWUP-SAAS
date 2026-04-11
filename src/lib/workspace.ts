import { cookies } from "next/headers";

const ACTIVE_WORKSPACE_COOKIE = "active_workspace_id";

export function getActiveWorkspaceId(): string | undefined {
  const cookieStore = cookies();
  return cookieStore.get(ACTIVE_WORKSPACE_COOKIE)?.value;
}

export function setActiveWorkspaceId(workspaceId: string) {
  const cookieStore = cookies();
  cookieStore.set(ACTIVE_WORKSPACE_COOKIE, workspaceId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365, // 1 year
  });
}
