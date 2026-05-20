import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

import AdminShell from "./AdminShell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = (await headers()).get("x-pathname") || "";

  if (pathname === "/admin") {
    return <>{children}</>;
  }

  const session = await auth();
  if (!session?.user?.id) {
    redirect("/admin");
  }

  let isSuperAdmin = false;

  try {
    // Always verify against DB; stale sessions should fall back to /admin
    // instead of surfacing a hard 500 in the admin shell.
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { isSuperAdmin: true },
    });

    isSuperAdmin = Boolean(user?.isSuperAdmin);
  } catch (error) {
    console.error("Admin layout failed to validate session:", error);
    redirect("/admin");
  }

  if (!isSuperAdmin) {
    redirect("/dashboard");
  }

  return <AdminShell>{children}</AdminShell>;
}
