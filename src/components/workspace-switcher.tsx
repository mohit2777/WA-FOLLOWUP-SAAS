"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Plus, Building2, Check } from "lucide-react";
import { toast } from "sonner";

interface Workspace {
  id: string;
  name: string;
  slug: string;
  _count?: { members: number; leads: number };
}

export default function WorkspaceSwitcher({ collapsed }: { collapsed: boolean }) {
  const router = useRouter();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [active, setActive] = useState<Workspace | null>(null);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");

  useEffect(() => {
    fetch("/api/workspaces")
      .then((r) => r.json())
      .then((data) => {
        setWorkspaces(data.workspaces || []);
        if (data.workspaces?.length > 0) {
          setActive(data.workspaces[0]);
        }
      });
  }, []);

  async function switchWorkspace(ws: Workspace) {
    try {
      await fetch("/api/workspaces/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId: ws.id }),
      });
      setActive(ws);
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Failed to switch workspace");
    }
  }

  async function createWorkspace() {
    if (!newName.trim()) return;
    try {
      const resp = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim() }),
      });
      if (!resp.ok) throw new Error();
      const { workspace } = await resp.json();
      setWorkspaces((prev) => [...prev, workspace]);
      await switchWorkspace(workspace);
      setCreating(false);
      setNewName("");
      toast.success("Workspace created");
    } catch {
      toast.error("Failed to create workspace");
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

            {creating ? (
              <div className="px-3 py-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-1.5 border rounded-lg text-sm bg-background"
                  placeholder="Workspace name"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") createWorkspace();
                    if (e.key === "Escape") {
                      setCreating(false);
                      setNewName("");
                    }
                  }}
                />
                <div className="flex gap-2 mt-2">
                  <button
                    onClick={() => {
                      setCreating(false);
                      setNewName("");
                    }}
                    className="flex-1 px-2 py-1 text-xs border rounded-lg hover:bg-accent"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={createWorkspace}
                    className="flex-1 px-2 py-1 text-xs bg-primary text-primary-foreground rounded-lg hover:bg-primary/90"
                  >
                    Create
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setCreating(true)}
                className="w-full flex items-center gap-3 px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
              >
                <Plus className="h-4 w-4" />
                New workspace
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
