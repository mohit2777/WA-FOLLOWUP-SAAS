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
  FlaskConical,
  BarChart3,
  ShieldCheck,
  Key,
  Menu,
  X,
  Bell,
  Blocks,
  Command,
  Home,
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
  section: "Operate" | "Automate" | "System";
  minimumRole?: MemberRole;
  adminOnly?: boolean;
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
  { href: "/dashboard", label: "Control Room", icon: LayoutDashboard, section: "Operate", minimumRole: "MEMBER" },
  { href: "/dashboard/thinkbig-demo", label: "Owner Demo", icon: Home, section: "Operate", minimumRole: "MEMBER" },
  { href: "/dashboard/conversations", label: "Inbox", icon: MessageSquare, section: "Operate", minimumRole: "MEMBER" },
  { href: "/dashboard/leads", label: "Leads", icon: Users, section: "Operate", minimumRole: "MEMBER" },
  { href: "/dashboard/bookings", label: "Bookings", icon: Calendar, section: "Operate", minimumRole: "MEMBER" },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3, section: "Operate", minimumRole: "MEMBER" },
  { href: "/dashboard/sequences", label: "Sequences", icon: GitBranch, section: "Automate", minimumRole: "ADMIN" },
  { href: "/dashboard/knowledge-base", label: "Knowledge", icon: BookOpen, section: "Automate", minimumRole: "ADMIN" },
  { href: "/dashboard/assets", label: "Assets", icon: ImageIcon, section: "Automate", minimumRole: "ADMIN" },
  { href: "/dashboard/agents", label: "Agents", icon: Bot, section: "System", minimumRole: "ADMIN" },
  { href: "/dashboard/ai-traces", label: "AI Traces", icon: Activity, section: "System", minimumRole: "ADMIN" },
  { href: "/dashboard/prompt-preview", label: "Prompt Preview", icon: FileSearch, section: "System", minimumRole: "ADMIN" },
  { href: "/dashboard/api-keys", label: "API Keys", icon: Key, section: "System", minimumRole: "ADMIN" },
  { href: "/dashboard/notifications", label: "Notifications", icon: Bell, section: "System", minimumRole: "MEMBER" },
  { href: "/dashboard/admin", label: "Admin", icon: ShieldCheck, section: "System", adminOnly: true },
  { href: "/dashboard/test", label: "Test Simulator", icon: FlaskConical, section: "System", adminOnly: true },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, section: "System", minimumRole: "ADMIN" },
];

const navSections: NavItem["section"][] = ["Operate", "Automate", "System"];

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
    if (item.adminOnly) return isSuperAdmin;
    if (isSuperAdmin) return true;
    return hasRole(workspaceRole, item.minimumRole || "MEMBER");
  });

  return (
    <div className="flex min-h-screen bg-background">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-foreground/35 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={cn(
          "z-50 flex flex-col border-r border-sidebar-border bg-sidebar transition-all duration-200",
          collapsed ? "w-16" : "w-72",
          "fixed inset-y-0 left-0 md:static",
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        )}
      >
        <div className="flex h-16 items-center gap-3 border-b border-sidebar-border px-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-background text-primary">
            <Command className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-sidebar-foreground">
                LeadFlow AI
              </p>
              <p className="truncate text-xs text-sidebar-foreground/60">
                Conversion operations
              </p>
            </div>
          )}
          {!collapsed && (
            <button
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="ml-auto rounded-md p-1 text-sidebar-foreground hover:bg-sidebar-accent md:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="border-b border-sidebar-border px-2 py-3">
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
                  <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/45">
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
                        "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                        isActive
                          ? "bg-sidebar-accent text-sidebar-accent-foreground ring-1 ring-sidebar-border"
                          : "text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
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

        {!collapsed && (
          <div className="mx-2 mb-2 rounded-lg border border-sidebar-border bg-background/70 p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-sidebar-foreground">
              <Blocks className="h-4 w-4 text-primary" />
              Queue-first mode
            </div>
            <p className="mt-1 text-xs leading-5 text-sidebar-foreground/60">
              Webhooks intake work; automation handles the heavy turns.
            </p>
          </div>
        )}

        <div className="space-y-1 border-t border-sidebar-border p-2">
          <button
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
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
            className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm text-sidebar-foreground/75 transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            <LogOut className="h-5 w-5 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-auto">
        <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-sidebar-border bg-sidebar px-4 py-3 md:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            className="rounded-md p-1.5 text-sidebar-foreground hover:bg-sidebar-accent"
          >
            <Menu className="h-6 w-6" />
          </button>
          <Command className="h-6 w-6 text-primary" />
          <span className="font-semibold text-sidebar-foreground">LeadFlow AI</span>
        </div>
        <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
