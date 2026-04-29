"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AlertCircle,
  Key,
  Plus,
  Trash2,
  Copy,
  Check,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";

interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  rawKey?: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export default function ApiKeysPage() {
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [expiresInDays, setExpiresInDays] = useState<string>("90");
  const [creating, setCreating] = useState(false);
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void loadKeys();
  }, []);

  async function loadKeys() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/api-keys");
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load API keys");
      }
      setKeys(data.keys || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load API keys");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate() {
    if (!newKeyName.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newKeyName.trim(),
          expiresInDays: expiresInDays ? parseInt(expiresInDays) : null,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setNewlyCreatedKey(data.key.rawKey);
        setKeys((k) => [data.key, ...k]);
        setNewKeyName("");
        setShowCreate(false);
        toast.success("API key created");
      } else {
        const err = await res.json();
        throw new Error(err.error || "Failed to create key");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to create API key");
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(keyId: string) {
    if (!confirm("Revoke this API key? This cannot be undone.")) return;
    try {
      const res = await fetch(`/api/api-keys?id=${keyId}`, { method: "DELETE" });
      if (res.ok) {
        setKeys((k) => k.filter((x) => x.id !== keyId));
        toast.success("API key revoked");
      } else {
        const data = await res.json();
        throw new Error(data.error || "Failed to revoke API key");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete API key");
    }
  }

  function copyKey() {
    if (newlyCreatedKey) {
      navigator.clipboard.writeText(newlyCreatedKey);
      setCopied(true);
      toast.success("API key copied");
      setTimeout(() => setCopied(false), 2000);
    }
  }

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <RefreshCw className="h-6 w-6 animate-spin text-gray-400" />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">API Keys</h1>
          <p className="text-gray-500 mt-1">Manage API keys for programmatic access</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void loadKeys()}
            className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium hover:bg-accent"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 text-sm font-medium"
          >
            <Plus className="h-4 w-4" /> Create Key
          </button>
        </div>
      </div>

      {error ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-medium">API keys could not be loaded</p>
            <p>{error}</p>
          </div>
        </div>
      ) : null}

      {/* Newly Created Key Banner */}
      {newlyCreatedKey && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5 shrink-0" />
            <div className="flex-1">
              <p className="font-medium text-amber-800 mb-1">
                Copy your API key now — it won&apos;t be shown again
              </p>
              <div className="flex items-center gap-2 bg-white rounded-lg border px-3 py-2 font-mono text-sm">
                <span className="flex-1 break-all">{newlyCreatedKey}</span>
                <button onClick={copyKey} className="shrink-0 p-1 hover:bg-gray-100 rounded">
                  {copied ? (
                    <Check className="h-4 w-4 text-green-500" />
                  ) : (
                    <Copy className="h-4 w-4 text-gray-400" />
                  )}
                </button>
              </div>
              <button
                onClick={() => setNewlyCreatedKey(null)}
                className="text-sm text-amber-600 hover:text-amber-800 mt-2"
              >
                I&apos;ve copied it, dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Key Form */}
      {showCreate && (
        <div className="bg-white rounded-xl border p-6">
          <h3 className="font-semibold mb-4">Create New API Key</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Key Name</label>
              <input
                type="text"
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
                placeholder="e.g., Production Server"
                className="w-full rounded-lg border px-3 py-2 text-sm"
                maxLength={64}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Expires In</label>
              <select
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              >
                <option value="30">30 days</option>
                <option value="90">90 days</option>
                <option value="180">180 days</option>
                <option value="365">1 year</option>
                <option value="">Never</option>
              </select>
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleCreate}
                disabled={creating || !newKeyName.trim()}
                className="px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800 text-sm font-medium disabled:opacity-50"
              >
                {creating ? "Creating..." : "Create Key"}
              </button>
              <button
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Keys List */}
      <div className="bg-white rounded-xl border">
        <div className="divide-y">
          {keys.map((key) => (
            <div key={key.id} className="px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Key className="h-5 w-5 text-gray-400" />
                <div>
                  <p className="font-medium">{key.name}</p>
                  <p className="text-sm text-gray-500 font-mono">{key.keyPrefix}</p>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <div className="text-right text-sm">
                  <p className="text-gray-500">
                    Created {new Date(key.createdAt).toLocaleDateString()}
                  </p>
                  {key.expiresAt && (
                    <p className={`text-xs ${new Date(key.expiresAt) < new Date() ? "text-red-500" : "text-gray-400"}`}>
                      {new Date(key.expiresAt) < new Date()
                        ? "Expired"
                        : `Expires ${new Date(key.expiresAt).toLocaleDateString()}`}
                    </p>
                  )}
                  {key.lastUsedAt && (
                    <p className="text-xs text-gray-400">
                      Last used {new Date(key.lastUsedAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => handleDelete(key.id)}
                  className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                  title="Revoke key"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
          {keys.length === 0 && !showCreate && (
            <div className="px-6 py-12 text-center">
              <Key className="h-10 w-10 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No API keys yet</p>
              <p className="text-sm text-gray-400 mt-1">
                Create a key to access the API programmatically
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
