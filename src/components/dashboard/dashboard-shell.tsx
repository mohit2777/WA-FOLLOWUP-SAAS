"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Zap,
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
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, minimumRole: "MEMBER" },
  { href: "/dashboard/leads", label: "Leads", icon: Users, minimumRole: "MEMBER" },
  { href: "/dashboard/conversations", label: "Inbox", icon: MessageSquare, minimumRole: "MEMBER" },
  { href: "/dashboard/bookings", label: "Bookings", icon: Calendar, minimumRole: "MEMBER" },
  { href: "/dashboard/sequences", label: "Sequences", icon: GitBranch, minimumRole: "ADMIN" },
  { href: "/dashboard/knowledge-base", label: "Knowledge Base", icon: BookOpen, minimumRole: "ADMIN" },
  { href: "/dashboard/assets", label: "Assets", icon: ImageIcon, minimumRole: "ADMIN" },
  { href: "/dashboard/agents", label: "Agents", icon: FileSearch, minimumRole: "ADMIN" },
  { href: "/dashboard/ai-traces", label: "AI Traces", icon: FileSearch, minimumRole: "ADMIN" },
  { href: "/dashboard/prompt-preview", label: "AI Preview", icon: FileSearch, minimumRole: "ADMIN" },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3, minimumRole: "MEMBER" },
  { href: "/dashboard/api-keys", label: "API Keys", icon: Key, minimumRole: "ADMIN" },
  { href: "/dashboard/notifications", label: "Notifications", icon: Bell, minimumRole: "MEMBER" },
  { href: "/dashboard/admin", label: "Admin", icon: ShieldCheck, adminOnly: true },
  { href: "/dashboard/test", label: "Test Simulator", icon: FlaskConical, adminOnly: true },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, minimumRole: "ADMIN" },
];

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

  return (
    <div className="min-h-screen flex bg-muted/30">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={cn(
          "bg-sidebar border-r border-sidebar-border flex flex-col transition-all duration-200 z-50",
          collapsed ? "w-16" : "w-64",
          "fixed inset-y-0 left-0 md:static",
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        )}
      >
        <div className="h-16 flex items-center gap-2 px-4 border-b border-sidebar-border">
          <Zap className="h-7 w-7 text-primary shrink-0" />
          {!collapsed && (
            <span className="font-bold text-lg text-sidebar-foreground">
              LeadFlow AI
            </span>
          )}
          {!collapsed && (
            <button
              onClick={() => setMobileOpen(false)}
              className="ml-auto rounded-lg p-1 text-sidebar-foreground hover:bg-sidebar-accent md:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="px-2 pt-3 pb-1 border-b border-sidebar-border">
          <WorkspaceSwitcher collapsed={collapsed} initialWorkspaces={workspaces} />
        </div>

        <nav className="flex-1 py-4 px-2 space-y-1">
          {navItems
            .filter((item) => {
              if (item.adminOnly) return isSuperAdmin;
              if (isSuperAdmin) return true;
              return hasRole(workspaceRole, item.minimumRole || "MEMBER");
            })
            .map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href));
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-sidebar-foreground hover:bg-sidebar-accent"
                  )}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {!collapsed && <span>{item.label}</span>}
                </Link>
              );
            })}
        </nav>

        <div className="p-2 border-t border-sidebar-border space-y-1">
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-sidebar-foreground hover:bg-sidebar-accent w-full transition-colors"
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
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-sidebar-foreground hover:bg-destructive/10 hover:text-destructive w-full transition-colors"
          >
            <LogOut className="h-5 w-5 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-auto min-w-0">
        <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-sidebar-border bg-sidebar px-4 py-3 md:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-1.5 text-sidebar-foreground hover:bg-sidebar-accent"
          >
            <Menu className="h-6 w-6" />
          </button>
          <Zap className="h-6 w-6 text-primary" />
          <span className="font-bold text-sidebar-foreground">LeadFlow AI</span>
        </div>
        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">{children}</div>
      </main>
    </div>
  );
}
