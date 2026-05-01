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
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { cn } from "@/lib/utils";

const adminNavItems = [
  { href: "/admin/overview", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/customers", label: "Customers", icon: Users },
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
    <div className="relative min-h-screen overflow-x-clip bg-[#050816] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(239,68,68,0.16),_transparent_28%),radial-gradient(circle_at_85%_12%,_rgba(56,189,248,0.12),_transparent_24%),linear-gradient(180deg,_rgba(5,8,22,0.98),_rgba(4,7,18,1))]" />
        <div className="absolute left-[18%] top-24 h-56 w-56 rounded-full bg-red-500/12 blur-3xl" />
        <div className="absolute bottom-0 right-[8%] h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />
      </div>

      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <div className="relative flex min-h-screen">
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-50 flex h-screen flex-col border-r border-white/10 bg-[#081120]/88 shadow-[0_18px_60px_rgba(0,0,0,0.36)] backdrop-blur-xl transition-all duration-300 lg:sticky lg:top-0",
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
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-red-400/30 bg-red-500/18 text-red-200 shadow-[0_0_0_1px_rgba(248,113,113,0.1)]">
                  <Shield className="h-5 w-5" />
                </div>
                {!collapsed ? (
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold tracking-[0.18em] text-red-200/80 uppercase">
                      LeadFlow AI
                    </p>
                    <p className="truncate text-lg font-semibold text-white">
                      Super Admin
                    </p>
                  </div>
                ) : null}
              </Link>

              <button
                onClick={() => setCollapsed((current) => !current)}
                className="ml-auto hidden h-9 w-9 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.08] lg:flex"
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
                className="ml-auto flex h-9 w-9 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.08] lg:hidden"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!collapsed ? (
              <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">
                  Platform status
                </p>
                <div className="mt-2 flex items-center gap-2 text-sm text-slate-200">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.65)]" />
                  Command center online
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
                    "group flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-medium transition-all",
                    isActive
                      ? "border border-red-400/20 bg-red-500/16 text-white shadow-[0_16px_32px_rgba(127,29,29,0.18)]"
                      : "border border-transparent text-slate-400 hover:border-white/10 hover:bg-white/[0.05] hover:text-white"
                  )}
                >
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl transition-colors",
                      isActive
                        ? "bg-red-500/20 text-red-200"
                        : "bg-white/[0.04] text-slate-300 group-hover:bg-white/[0.08] group-hover:text-white"
                    )}
                  >
                    <item.icon className="h-5 w-5" />
                  </div>
                  {!collapsed ? (
                    <div className="min-w-0">
                      <p className="truncate">{item.label}</p>
                      <p className="truncate text-xs text-slate-500">
                        {item.href === "/admin/overview"
                          ? "Platform pulse"
                          : item.href === "/admin/customers"
                            ? "Workspace roster"
                            : "Spend visibility"}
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
              className="flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-medium text-slate-300 transition hover:bg-white/[0.05] hover:text-white"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/[0.04]">
                <ArrowLeft className="h-5 w-5" />
              </div>
              {!collapsed ? <span>Back to app</span> : null}
            </Link>
            <button
              onClick={() => signOut({ callbackUrl: "/admin" })}
              className="mt-2 flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-sm font-medium text-slate-300 transition hover:bg-red-500/10 hover:text-red-200"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/[0.04]">
                <LogOut className="h-5 w-5" />
              </div>
              {!collapsed ? <span>Sign out</span> : null}
            </button>
          </div>
        </aside>

        <main className="relative flex min-h-screen min-w-0 flex-1 flex-col overflow-x-hidden">
          <header className="sticky top-0 z-30 border-b border-white/10 bg-[#050816]/78 backdrop-blur-xl">
            <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
              <button
                onClick={() => setMobileOpen(true)}
                className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-200 transition hover:bg-white/[0.08] lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-[0.26em] text-slate-500">
                  Super Admin
                </p>
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold text-white sm:text-base">
                    {activeItem.label}
                  </span>
                  <span className="hidden items-center gap-1 rounded-full border border-emerald-400/18 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-200 sm:inline-flex">
                    <Sparkles className="h-3.5 w-3.5" />
                    Live control room
                  </span>
                </div>
              </div>

              <div className="ml-auto hidden items-center gap-3 sm:flex">
                <Link
                  href="/dashboard"
                  className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-slate-200 transition hover:bg-white/[0.08] hover:text-white"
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
