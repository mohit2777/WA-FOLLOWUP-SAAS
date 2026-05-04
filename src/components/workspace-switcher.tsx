"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Building2, Check } from "lucide-react";
import { toast } from "sonner";

import type { DashboardWorkspaceSummary } from "@/lib/dashboard-bootstrap";

type Workspace = DashboardWorkspaceSummary;

export default function WorkspaceSwitcher({
  collapsed,
  initialWorkspaces,
}: {
  collapsed: boolean;
  initialWorkspaces: Workspace[];
}) {
  const router = useRouter();
  const [workspaces, setWorkspaces] = useState<Workspace[]>(initialWorkspaces);
  const [active, setActive] = useState<Workspace | null>(
    initialWorkspaces.find((item) => item.active) || initialWorkspaces[0] || null
  );
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setWorkspaces(initialWorkspaces);
    setActive(
      initialWorkspaces.find((item) => item.active) || initialWorkspaces[0] || null
    );
  }, [initialWorkspaces]);

  async function switchWorkspace(ws: Workspace) {
    try {
      const response = await fetch("/api/workspaces/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId: ws.id }),
      });

      if (!response.ok) {
        throw new Error("Workspace switch failed");
      }

      setWorkspaces((items) =>
        items.map((item) => ({ ...item, active: item.id === ws.id }))
      );
      setActive({ ...ws, active: true });
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Failed to switch workspace");
    }
  }

  if (!active) return null;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-sidebar-accent transition-colors"
      >
        <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
          <Building2 className="h-4 w-4 text-primary" />
        </div>
        {!collapsed && (
          <>
            <span className="font-medium text-sidebar-foreground truncate flex-1 text-left">
              {active.name}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-muted-foreground transition-transform ${
                open ? "rotate-180" : ""
              }`}
            />
          </>
        )}
      </button>

      {open && (
        <>
          {/* Backdrop */}
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />

          {/* Dropdown */}
          <div className="absolute left-0 top-full mt-1 w-64 bg-popover border rounded-xl shadow-lg z-50 py-1">
            <div className="px-3 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Workspaces
            </div>

            {workspaces.map((ws) => (
              <button
                key={ws.id}
                onClick={() => switchWorkspace(ws)}
                className="w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-accent transition-colors"
              >
                <div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Building2 className="h-3.5 w-3.5 text-primary" />
                </div>
                <span className="truncate flex-1 text-left">{ws.name}</span>
                {ws.id === active.id && (
                  <Check className="h-4 w-4 text-primary shrink-0" />
                )}
              </button>
            ))}

            <div className="border-t my-1" />
            <div className="px-3 py-2 text-xs text-muted-foreground">
              Create and delete clients from the admin dashboard.
            </div>
          </div>
        </>
      )}
    </div>
  );
}
