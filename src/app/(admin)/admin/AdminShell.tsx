"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  ArrowLeft,
  ChevronLeft,
  DollarSign,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { cn } from "@/lib/utils";

const adminNavItems = [
  { href: "/admin/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/customers", label: "Client Workspaces", icon: Users },
  { href: "/admin/expenditure", label: "Expenditure", icon: DollarSign },
];

export default function AdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const activeItem = useMemo(
    () =>
      adminNavItems.find((item) =>
        item.href === "/admin/overview"
          ? pathname === item.href
          : pathname.startsWith(item.href)
      ) || adminNavItems[0],
    [pathname]
  );

  return (
    <div className="ops-shell bg-white text-black">
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <div className="relative flex min-h-screen">
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-50 flex h-screen flex-col border-r border-black bg-black text-white transition-all duration-300 lg:sticky lg:top-0",
            collapsed ? "w-20" : "w-72",
            mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          )}
        >
          <div className="border-b border-white/10 px-4 py-4">
            <div className="flex items-center gap-3">
              <Link
                href="/admin/overview"
                className="flex min-w-0 items-center gap-3"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white text-black">
                  <Shield className="h-5 w-5" />
                </div>
                {!collapsed ? (
                  <div className="min-w-0">
                    <p className="ops-label truncate text-white/70">
                      LeadFlow AI - Passive income generator , riding the AI era
                    </p>
                    <p className="truncate text-lg font-semibold text-white">
                      Admin
                    </p>
                  </div>
                ) : null}
              </Link>

              <button
                onClick={() => setCollapsed((current) => !current)}
                className="ml-auto hidden h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-white/70 transition hover:bg-white/10 hover:text-white lg:flex"
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                <ChevronLeft
                  className={cn(
                    "h-4 w-4 transition-transform",
                    collapsed ? "rotate-180" : ""
                  )}
                />
              </button>

              <button
                onClick={() => setMobileOpen(false)}
                className="ml-auto flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-white/70 transition hover:bg-white/10 hover:text-white lg:hidden"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!collapsed ? (
              <div className="mt-4 rounded-lg border border-white/12 px-4 py-3">
                <p className="ops-label text-white/45">
                  Session
                </p>
                <div className="mt-2 flex items-center gap-2 text-sm text-white">
                  <span className="h-2.5 w-2.5 rounded-full bg-white" />
                  Super admin access
                </div>
              </div>
            ) : null}
          </div>

          <nav className="flex-1 space-y-2 overflow-y-auto px-3 py-5">
            {adminNavItems.map((item) => {
              const isActive =
                item.href === "/admin/overview"
                  ? pathname === item.href
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "group flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition",
                    isActive
                      ? "bg-white text-black"
                      : "text-white/70 hover:bg-white/10 hover:text-white"
                  )}
                >
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors",
                      isActive
                        ? "bg-black text-white"
                        : "bg-white/10 text-white group-hover:bg-white/15 group-hover:text-white"
                    )}
                  >
                    <item.icon className="h-5 w-5" />
                  </div>
                  {!collapsed ? (
                    <div className="min-w-0">
                      <p className="truncate">{item.label}</p>
                      <p className={cn("truncate text-xs", isActive ? "text-black/60" : "text-white/45")}>
                        {item.href === "/admin/overview"
                          ? "Metrics and rollout"
                          : item.href === "/admin/customers"
                            ? "Tenants and config"
                            : "Usage and costs"}
                      </p>
                    </div>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-white/10 p-3">
            <Link
              href="/dashboard"
              className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-white/70 transition hover:bg-white/10 hover:text-white"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10">
                <ArrowLeft className="h-5 w-5" />
              </div>
              {!collapsed ? <span>Back to app</span> : null}
            </Link>
            <button
              onClick={() => signOut({ callbackUrl: "/admin" })}
              className="mt-2 flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-white/70 transition hover:bg-white/10 hover:text-white"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10">
                <LogOut className="h-5 w-5" />
              </div>
              {!collapsed ? <span>Sign out</span> : null}
            </button>
          </div>
        </aside>

        <main className="relative flex min-h-screen min-w-0 flex-1 flex-col overflow-x-hidden">
          <header className="sticky top-0 z-30 border-b border-black/10 bg-white">
            <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
              <button
                onClick={() => setMobileOpen(true)}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-black/10 text-black lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-[0.26em] text-black/45">
                  Admin
                </p>
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold text-black sm:text-base">
                    {activeItem.label}
                  </span>
                </div>
              </div>

              <div className="ml-auto hidden items-center gap-3 sm:flex">
                <Link
                  href="/dashboard"
                  className="rounded-full border border-black/15 bg-white px-4 py-2 text-sm text-black transition hover:bg-black hover:text-white"
                >
                  Open workspace app
                </Link>
              </div>
            </div>
          </header>

          <div className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto w-full max-w-7xl">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
