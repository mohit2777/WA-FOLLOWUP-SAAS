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
  const pathname = headers().get("x-pathname") || "";

  if (pathname === "/admin") {
    return <>{children}</>;
  }

  const session = await auth();

  if (!session?.user?.id) {
    redirect("/admin");
  }

  // Always verify against DB — never trust JWT claims alone
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { isSuperAdmin: true },
  });

  if (!user?.isSuperAdmin) {
    redirect("/dashboard");
  }

  return <AdminShell>{children}</AdminShell>;
}
