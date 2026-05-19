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

  try {
    const session = await auth();

    if (!session?.user?.id) {
      redirect("/admin");
    }

    // Always verify against DB; stale sessions should fall back to /admin
    // instead of surfacing a hard 500 in the admin shell.
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { isSuperAdmin: true },
    });

    if (!user?.isSuperAdmin) {
      redirect("/dashboard");
    }
  } catch (error) {
    console.error("Admin layout failed to validate session:", error);
    redirect("/admin");
  }

  return <AdminShell>{children}</AdminShell>;
}
