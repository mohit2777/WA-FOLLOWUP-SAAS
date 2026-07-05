"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  BriefcaseBusiness,
  ChevronLeft,
  LayoutDashboard,
  LogOut,
  Menu,
  UserCheck,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

const consultantNav = [
  { href: "/consultant", label: "My Workbench", icon: UserCheck },
];

export default function ConsultantShell({
  children,
  userName,
  workspaceName,
  workspaceRole,
  isSuperAdmin,
}: {
  children: React.ReactNode;
  userName: string;
  workspaceName: string;
  workspaceRole: "OWNER" | "ADMIN" | "MEMBER" | null;
  isSuperAdmin: boolean;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <div className="ops-shell flex min-h-screen bg-white text-black">
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/55 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-black bg-black text-white transition-all duration-200 md:static",
          collapsed ? "w-20" : "w-72",
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        )}
      >
        <div className="flex h-16 items-center gap-3 border-b border-white/12 px-3">
          <Link
            href="/consultant"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white text-black"
          >
            <BriefcaseBusiness className="h-5 w-5" />
          </Link>
          {!collapsed ? (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{workspaceName}</p>
              <p className="truncate text-xs text-white/60">Consultant desk</p>
            </div>
          ) : null}
          {!collapsed ? (
            <button
              onClick={() => setMobileOpen(false)}
              className="ml-auto rounded-lg p-1 text-white/70 hover:bg-white/10 md:hidden"
              aria-label="Close consultant navigation"
            >
              <X className="h-5 w-5" />
            </button>
          ) : null}
        </div>

        {!collapsed ? (
          <div className="border-b border-white/12 px-4 py-4">
            <p className="text-xs uppercase tracking-[0.14em] text-white/45">
              Signed in
            </p>
            <p className="mt-1 truncate text-sm font-medium">{userName}</p>
          </div>
        ) : null}

        <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-4">
          {consultantNav.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                  active
                    ? "bg-white text-black"
                    : "text-white/70 hover:bg-white/10 hover:text-white"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed ? <span>{item.label}</span> : null}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-1 border-t border-white/12 p-2">
          {workspaceRole === "OWNER" || workspaceRole === "ADMIN" || isSuperAdmin ? (
            <Link
              href="/dashboard"
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/70 hover:bg-white/10 hover:text-white"
            >
              <LayoutDashboard className="h-5 w-5 shrink-0" />
              {!collapsed ? <span>Passive income generator, riding the AI era</span> : null}
            </Link>
          ) : null}
          <button
            onClick={() => setCollapsed((current) => !current)}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/70 hover:bg-white/10 hover:text-white"
          >
            <ChevronLeft
              className={cn("h-5 w-5 shrink-0 transition", collapsed && "rotate-180")}
            />
            {!collapsed ? <span>Collapse</span> : null}
          </button>
          <button
            onClick={() => signOut({ callbackUrl: "/" })}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/70 hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-5 w-5 shrink-0" />
            {!collapsed ? <span>Sign out</span> : null}
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-auto bg-white text-black">
        <div className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-black/10 bg-white px-4 md:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-black/10 p-1.5"
            aria-label="Open consultant navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-semibold">Consultant desk</span>
        </div>
        <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
