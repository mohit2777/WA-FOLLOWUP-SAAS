"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  GitBranch,
  Plus,
  Play,
  Pause,
  Star,
  Users,
} from "lucide-react";
import { toast } from "sonner";

interface Sequence {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
  _count: { enrollments: number; nodes: number };
}

export default function SequencesPage() {
  const [sequences, setSequences] = useState<Sequence[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");

  useEffect(() => {
    loadSequences();
  }, []);

  async function loadSequences() {
    setLoading(true);
    const res = await fetch("/api/sequences");
    const data = await res.json();
    setSequences(data);
    setLoading(false);
  }

  async function createSequence() {
    if (!newName.trim()) return;
    const res = await fetch("/api/sequences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        flowData: {
          nodes: [
            {
              id: "trigger-1",
              type: "trigger",
              position: { x: 250, y: 50 },
              data: { label: "Lead enters sequence" },
            },
          ],
          edges: [],
        },
        nodes: [
          {
            id: "trigger-1",
            type: "TRIGGER",
            data: { label: "Lead enters sequence" },
            position: { x: 250, y: 50 },
            order: 0,
          },
        ],
      }),
    });

    if (res.ok) {
      toast.success("Sequence created");
      setNewName("");
      setCreating(false);
      loadSequences();
    }
  }

  async function toggleActive(id: string, isActive: boolean) {
    await fetch(`/api/sequences/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !isActive }),
    });
    loadSequences();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Follow-up Sequences</h1>
          <p className="text-muted-foreground">
            Build drag-and-drop follow-up flows with messages, delays, and AI calls
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="h-4 w-4" />
          New Sequence
        </button>
      </div>

      {/* Create modal */}
      {creating && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-card border rounded-xl p-6 w-full max-w-md">
            <h2 className="text-lg font-semibold mb-4">Create Sequence</h2>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Sequence name..."
              className="w-full px-3 py-2 border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary mb-4"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && createSequence()}
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => {
                  setCreating(false);
                  setNewName("");
                }}
                className="px-4 py-2 border rounded-lg text-sm"
              >
                Cancel
              </button>
              <button
                onClick={createSequence}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sequences list */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-24 bg-card border rounded-xl animate-pulse" />
          ))}
        </div>
      ) : sequences.length === 0 ? (
        <div className="bg-card border rounded-xl p-12 text-center">
          <GitBranch className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="font-semibold text-lg mb-2">No sequences yet</h3>
          <p className="text-muted-foreground text-sm mb-4">
            Create your first follow-up sequence to automate lead engagement
          </p>
          <button
            onClick={() => setCreating(true)}
            className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium"
          >
            Create a Sequence
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {sequences.map((seq) => (
            <div
              key={seq.id}
              className="bg-card border rounded-xl p-5 flex items-center justify-between hover:shadow-sm transition-shadow"
            >
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <Link
                    href={`/dashboard/sequences/${seq.id}`}
                    className="font-semibold hover:text-primary transition-colors"
                  >
                    {seq.name}
                  </Link>
                  {seq.isDefault && (
                    <span className="flex items-center gap-1 text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full">
                      <Star className="h-3 w-3" /> Default
                    </span>
                  )}
                </div>
                {seq.description && (
                  <p className="text-sm text-muted-foreground mt-1">
                    {seq.description}
                  </p>
                )}
                <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                  <span>{seq._count.nodes} nodes</span>
                  <span className="flex items-center gap-1">
                    <Users className="h-3 w-3" />
                    {seq._count.enrollments} enrolled
                  </span>
                  <span>Updated {new Date(seq.updatedAt).toLocaleDateString()}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => toggleActive(seq.id, seq.isActive)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    seq.isActive
                      ? "bg-green-100 text-green-700 hover:bg-green-200"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {seq.isActive ? (
                    <>
                      <Play className="h-3 w-3" /> Active
                    </>
                  ) : (
                    <>
                      <Pause className="h-3 w-3" /> Paused
                    </>
                  )}
                </button>
                <Link
                  href={`/dashboard/sequences/${seq.id}`}
                  className="px-3 py-1.5 border rounded-lg text-xs font-medium hover:bg-accent transition-colors"
                >
                  Edit Flow
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
