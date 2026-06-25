"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Activity,
  Bot,
  LayoutDashboard,
  Users,
  MessageSquare,
  GitBranch,
  BookOpen,
  Calendar,
  ImageIcon,
  FileSearch,
  Settings,
  LogOut,
  ChevronLeft,
  BarChart3,
  Key,
  Menu,
  X,
  Blocks,
  Command,
} from "lucide-react";
import { useEffect, useState } from "react";

import WorkspaceSwitcher from "@/components/workspace-switcher";
import type { DashboardWorkspaceSummary } from "@/lib/dashboard-bootstrap";
import { cn } from "@/lib/utils";

type MemberRole = "OWNER" | "ADMIN" | "MEMBER";
type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  section: "Sales" | "Content" | "Setup" | "System";
  minimumRole?: MemberRole;
  superAdminOnly?: boolean;
};

function hasRole(role: MemberRole | null, minimum: MemberRole) {
  const levels: Record<MemberRole, number> = {
    MEMBER: 1,
    ADMIN: 2,
    OWNER: 3,
  };

  return role ? levels[role] >= levels[minimum] : false;
}

const navItems: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, section: "Sales", minimumRole: "ADMIN" },
  { href: "/dashboard/conversations", label: "Inbox", icon: MessageSquare, section: "Sales", minimumRole: "ADMIN" },
  { href: "/dashboard/leads", label: "Leads", icon: Users, section: "Sales", minimumRole: "ADMIN" },
  { href: "/dashboard/bookings", label: "Bookings", icon: Calendar, section: "Sales", minimumRole: "ADMIN" },
  { href: "/dashboard/consultants", label: "Consultants", icon: Users, section: "Sales", minimumRole: "ADMIN" },
  { href: "/dashboard/analytics", label: "Performance", icon: BarChart3, section: "Sales", minimumRole: "ADMIN" },
  { href: "/dashboard/knowledge-base", label: "Projects & Details", icon: BookOpen, section: "Content", minimumRole: "ADMIN" },
  { href: "/dashboard/assets", label: "Project Images", icon: ImageIcon, section: "Content", minimumRole: "ADMIN" },
  { href: "/dashboard/settings", label: "Setup", icon: Settings, section: "Setup", minimumRole: "ADMIN" },
  { href: "/dashboard/sequences", label: "Follow-up Rules", icon: GitBranch, section: "System", minimumRole: "ADMIN", superAdminOnly: true },
  { href: "/dashboard/agents", label: "Agent Internals", icon: Bot, section: "System", minimumRole: "ADMIN", superAdminOnly: true },
  { href: "/dashboard/ai-traces", label: "AI Traces", icon: Activity, section: "System", minimumRole: "ADMIN", superAdminOnly: true },
  { href: "/dashboard/prompt-preview", label: "Prompt Preview", icon: FileSearch, section: "System", minimumRole: "ADMIN", superAdminOnly: true },
  { href: "/dashboard/api-keys", label: "API Keys", icon: Key, section: "System", minimumRole: "ADMIN", superAdminOnly: true },
];

const navSections: NavItem["section"][] = ["Sales", "Content", "Setup", "System"];

export default function DashboardShell({
  children,
  isSuperAdmin,
  workspaceRole,
  workspaces,
}: {
  children: React.ReactNode;
  isSuperAdmin: boolean;
  workspaceRole: MemberRole | null;
  workspaces: DashboardWorkspaceSummary[];
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const visibleNavItems = navItems.filter((item) => {
    if (isSuperAdmin) return true;
    if (item.superAdminOnly && !isSuperAdmin) return false;
    return hasRole(workspaceRole, item.minimumRole || "MEMBER");
  });

  return (
    <div className="ops-shell flex min-h-screen bg-white text-black">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={cn(
          "z-50 flex flex-col border-r border-black bg-black text-white transition-all duration-300",
          collapsed ? "w-20" : "w-72",
          "fixed inset-y-0 left-0 md:static",
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        )}
      >
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white text-black">
            <Command className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="ops-label truncate text-white/70">
                LeadFlow AI
              </p>
              <p className="truncate text-[10px] text-white/55">
                Passive income generator, riding the AI era
              </p>
            </div>
          )}
          {!collapsed && (
            <button
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="ml-auto rounded-lg p-1 text-white/70 hover:bg-white/10 md:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="border-b border-white/12 px-2 py-3">
          <WorkspaceSwitcher collapsed={collapsed} initialWorkspaces={workspaces} />
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-2 py-4">
          {navSections.map((section) => {
            const items = visibleNavItems.filter((item) => item.section === section);
            if (items.length === 0) {
              return null;
            }

            return (
              <div key={section} className="space-y-1">
                {!collapsed && (
                  <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
                    {section}
                  </p>
                )}
                {items.map((item) => {
                  const isActive =
                    pathname === item.href ||
                    (item.href !== "/dashboard" && pathname.startsWith(item.href));
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                        isActive
                          ? "bg-white text-black"
                          : "text-white/70 hover:bg-white/10 hover:text-white"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {!collapsed && isSuperAdmin ? (
          <div className="mx-2 mb-2 rounded-lg border border-white/12 p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-white">
              <Blocks className="h-4 w-4 text-white" />
              System controls
            </div>
            <p className="mt-1 text-xs leading-5 text-white/55">
              Recovery, traces, prompts, and API access are super-admin only.
            </p>
          </div>
        ) : null}

        <div className="space-y-1 border-t border-white/10 p-2">
          {isSuperAdmin ? (
            <Link
              href="/admin/overview"
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <LayoutDashboard className="h-5 w-5 shrink-0" />
              {!collapsed ? <span>Super admin</span> : null}
            </Link>
          ) : null}
          <Link
            href="/consultant"
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Users className="h-5 w-5 shrink-0" />
            {!collapsed ? <span>Consultant desk</span> : null}
          </Link>
          <button
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            <ChevronLeft
              className={cn(
                "h-5 w-5 shrink-0 transition-transform",
                collapsed && "rotate-180"
              )}
            />
            {!collapsed && <span>Collapse</span>}
          </button>
          <button
            onClick={() => signOut({ callbackUrl: "/" })}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-5 w-5 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-auto bg-white text-black">
        <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-black/10 bg-white px-4 py-3 md:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            className="rounded-lg border border-black/10 p-1.5 text-black"
          >
            <Menu className="h-6 w-6" />
          </button>
          <Command className="h-6 w-6 text-black" />
          <div className="flex flex-col">
            <span className="font-semibold text-black leading-tight">LeadFlow AI</span>
            <span className="text-[10px] text-gray-500 leading-tight">Passive income generator, riding the AI era</span>
          </div>
        </div>
        <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
