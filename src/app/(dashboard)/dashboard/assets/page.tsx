"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  RefreshCw,
  Search,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { readJsonResponse } from "@/lib/http";

type BusinessAsset = {
  id: string;
  title: string;
  description: string | null;
  usageGuide: string | null;
  fileName: string | null;
  fileSize: number | null;
  mimeType: string | null;
  tags: string[];
  isActive: boolean;
  previewUrl: string;
  createdAt: string;
  updatedAt: string;
  lastUsedAt: string | null;
  usage?: {
    sendCount: number;
    lastUsedAt: string | null;
    latestLeadId: string | null;
    latestConversationId: string | null;
  };
};

type AssetSearchResult = {
  query: string;
  matchCount: number;
  noMatchPolicy: string | null;
  matches: BusinessAsset[];
};

const initialForm = {
  title: "",
  description: "",
  usageGuide: "",
  tags: "",
};

export default function AssetsPage() {
  const [assets, setAssets] = useState<BusinessAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [editingAsset, setEditingAsset] = useState<BusinessAsset | null>(null);
  const [editForm, setEditForm] = useState(initialForm);
  const [replacementFile, setReplacementFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<AssetSearchResult | null>(null);

  const fetchAssets = useCallback(async ({ background = false } = {}) => {
    if (background) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/assets");
      const data = await readJsonResponse<BusinessAsset[]>(
        response,
        "Failed to load assets"
      );
      setAssets(Array.isArray(data) ? data : []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load assets");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchAssets();
  }, [fetchAssets]);

  const stats = useMemo(
    () => ({
      total: assets.length,
      active: assets.filter((asset) => asset.isActive).length,
      disabled: assets.filter((asset) => !asset.isActive).length,
      sent: assets.reduce((sum, asset) => sum + (asset.usage?.sendCount || 0), 0),
    }),
    [assets]
  );

  async function uploadAsset() {
    if (!form.title.trim() || !selectedFile) {
      toast.error("Title and image file are required");
      return;
    }

    setUploading(true);
    try {
      const payload = new FormData();
      payload.append("title", form.title);
      payload.append("description", form.description);
      payload.append("usageGuide", form.usageGuide);
      payload.append("tags", form.tags);
      payload.append("file", selectedFile);

      const response = await fetch("/api/assets", {
        method: "POST",
        body: payload,
      });
      await readJsonResponse<BusinessAsset>(response, "Failed to upload asset");

      toast.success("Business image uploaded");
      setForm(initialForm);
      setSelectedFile(null);
      await fetchAssets({ background: true });
    } catch (uploadError) {
      toast.error(uploadError instanceof Error ? uploadError.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function testSearch() {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const response = await fetch("/api/assets/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery, limit: 8 }),
      });
      const result = await readJsonResponse<AssetSearchResult>(
        response,
        "Asset search failed"
      );
      setSearchResult(result);
      toast.success(result.matchCount ? "Matching assets found" : "No matching asset");
    } catch (searchError) {
      toast.error(searchError instanceof Error ? searchError.message : "Asset search failed");
    } finally {
      setSearching(false);
    }
  }

  async function saveAsset() {
    if (!editingAsset) return;
    setSaving(true);
    try {
      const payload = new FormData();
      payload.append("title", editForm.title);
      payload.append("description", editForm.description);
      payload.append("usageGuide", editForm.usageGuide);
      payload.append("tags", editForm.tags);
      if (replacementFile) payload.append("file", replacementFile);

      const response = await fetch(`/api/assets/${editingAsset.id}`, {
        method: "PATCH",
        body: payload,
      });
      await readJsonResponse(response, "Asset update failed");
      toast.success("Asset updated");
      setEditingAsset(null);
      setReplacementFile(null);
      await fetchAssets({ background: true });
    } catch (saveError) {
      toast.error(saveError instanceof Error ? saveError.message : "Asset update failed");
    } finally {
      setSaving(false);
    }
  }

  async function setAssetActive(asset: BusinessAsset, isActive: boolean) {
    const response = await fetch(`/api/assets/${asset.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive }),
    });
    await readJsonResponse(response, "Asset update failed");
    toast.success(isActive ? "Asset enabled" : "Asset disabled");
    await fetchAssets({ background: true });
  }

  async function deleteAsset(asset: BusinessAsset) {
    if (!window.confirm(`Delete "${asset.title}" from the workspace asset catalog?`)) {
      return;
    }

    const response = await fetch(`/api/assets/${asset.id}`, {
      method: "DELETE",
    });
    await readJsonResponse(response, "Asset delete failed");
    toast.success("Asset deleted");
    await fetchAssets({ background: true });
  }

  function openEdit(asset: BusinessAsset) {
    setEditingAsset(asset);
    setEditForm({
      title: asset.title,
      description: asset.description || "",
      usageGuide: asset.usageGuide || "",
      tags: asset.tags.join(", "),
    });
    setReplacementFile(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Business Assets</h1>
          <p className="text-sm text-muted-foreground">
            Manage workspace-owned images Priya is allowed to request for WhatsApp.
          </p>
        </div>
        <button
          onClick={() => void fetchAssets({ background: true })}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50"
        >
          {refreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Refresh
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <StatCard label="Images" value={stats.total} />
        <StatCard label="Active" value={stats.active} />
        <StatCard label="Disabled" value={stats.disabled} />
        <StatCard label="Sent" value={stats.sent} />
      </div>

      <section className="rounded-xl border bg-card p-5">
        <h2 className="mb-3 font-semibold">Search Assets</h2>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="flex-1 space-y-1">
            <label className="text-sm font-medium">Test an image request</label>
            <input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void testSearch();
              }}
              placeholder="e.g. floor plan, brochure, location map"
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
            />
          </div>
          <button
            onClick={() => void testSearch()}
            disabled={searching || !searchQuery.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            Test Search
          </button>
        </div>
        {searchResult ? (
          <div className="mt-4 space-y-3">
            <Notice
              tone={searchResult.matchCount ? "green" : "amber"}
              text={
                searchResult.matchCount
                  ? `${searchResult.matchCount} matching image(s) found.`
                  : searchResult.noMatchPolicy || "No matching image found."
              }
            />
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {searchResult.matches.map((asset) => (
                <AssetCard key={asset.id} asset={asset} onEdit={() => openEdit(asset)} />
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <section className="space-y-4 rounded-xl border bg-card p-5">
        <div className="flex items-center gap-2">
          <ImagePlus className="h-5 w-5 text-primary" />
          <h2 className="font-semibold">Upload Image</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Title" value={form.title} onChange={(title) => setForm((current) => ({ ...current, title }))} />
          <Field label="Tags" value={form.tags} onChange={(tags) => setForm((current) => ({ ...current, tags }))} placeholder="brochure, floor-plan, map" />
        </div>
        <TextAreaField label="Description" value={form.description} onChange={(description) => setForm((current) => ({ ...current, description }))} rows={3} />
        <TextAreaField label="Usage Guide" value={form.usageGuide} onChange={(usageGuide) => setForm((current) => ({ ...current, usageGuide }))} rows={3} />
        <FilePicker file={selectedFile} onChange={setSelectedFile} />
        <button
          onClick={() => void uploadAsset()}
          disabled={uploading}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          Upload Asset
        </button>
      </section>

      {loading ? (
        <div className="h-40 animate-pulse rounded-xl bg-card" />
      ) : error ? (
        <div className="rounded-xl border bg-card p-8 text-center">
          <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
          <p className="font-medium">Assets could not be loaded</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
        </div>
      ) : assets.length === 0 ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
          No business images uploaded yet.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {assets.map((asset) => (
                <AssetCard
                  key={asset.id}
                  asset={asset}
                  onEdit={() => openEdit(asset)}
                  onToggle={() => void setAssetActive(asset, !asset.isActive)}
                  onDelete={() => void deleteAsset(asset)}
                />
              ))}
        </div>
      )}

      {editingAsset ? (
        <Modal title={`Edit ${editingAsset.title}`} onClose={() => setEditingAsset(null)} widthClassName="max-w-2xl">
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Title" value={editForm.title} onChange={(title) => setEditForm((current) => ({ ...current, title }))} />
              <Field label="Tags" value={editForm.tags} onChange={(tags) => setEditForm((current) => ({ ...current, tags }))} />
            </div>
            <TextAreaField label="Description" value={editForm.description} onChange={(description) => setEditForm((current) => ({ ...current, description }))} rows={3} />
            <TextAreaField label="Usage Guide" value={editForm.usageGuide} onChange={(usageGuide) => setEditForm((current) => ({ ...current, usageGuide }))} rows={3} />
            <FilePicker file={replacementFile} onChange={setReplacementFile} label="Replacement Image" />
            <button
              onClick={() => void saveAsset()}
              disabled={saving || !editForm.title.trim()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Save Asset
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function AssetCard({
  asset,
  onEdit,
  onToggle,
  onDelete,
}: {
  asset: BusinessAsset;
  onEdit: () => void;
  onToggle?: () => void;
  onDelete?: () => void;
}) {
  const lastUsedAt = asset.usage?.lastUsedAt || asset.lastUsedAt;

  return (
    <article className={`overflow-hidden rounded-xl border bg-card ${asset.isActive ? "" : "opacity-70"}`}>
      <Image
        src={asset.previewUrl}
        alt={asset.title}
        width={800}
        height={600}
        sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
        className="h-48 w-full object-cover"
      />
      <div className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold">{asset.title}</h3>
            <p className="text-xs text-muted-foreground">
              {asset.isActive ? "Active" : "Disabled"} | sent {asset.usage?.sendCount || 0} time(s)
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-green-600">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Image
          </span>
        </div>
        {asset.description ? <p className="text-sm text-muted-foreground">{asset.description}</p> : null}
        {asset.usageGuide ? <p className="text-xs text-muted-foreground">Usage: {asset.usageGuide}</p> : null}
        <p className="text-xs text-muted-foreground">
          Last used: {lastUsedAt ? new Date(lastUsedAt).toLocaleString() : "Never"}
        </p>
        {asset.tags.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {asset.tags.map((tag) => (
              <span key={tag} className="rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground">
                {tag}
              </span>
            ))}
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <SmallButton onClick={onEdit}>Edit</SmallButton>
          {onToggle ? (
            <SmallButton onClick={onToggle}>{asset.isActive ? "Disable" : "Enable"}</SmallButton>
          ) : null}
          {onDelete ? <SmallButton onClick={onDelete}>Delete</SmallButton> : null}
        </div>
      </div>
    </article>
  );
}

function FilePicker({
  file,
  onChange,
  label = "Image File",
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  label?: string;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(event) => onChange(event.target.files?.[0] || null)}
        className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
      />
      {file ? (
        <div className="flex items-center justify-between gap-3 rounded-lg bg-accent/60 px-3 py-2 text-xs text-muted-foreground">
          <span>{file.name} ({Math.max(1, Math.round(file.size / 1024))} KB)</span>
          <button onClick={() => onChange(null)} className="inline-flex items-center gap-1 text-foreground hover:text-destructive">
            <X className="h-3 w-3" />
            Clear
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
      />
    </div>
  );
}

function TextAreaField({
  label,
  value,
  onChange,
  rows,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows: number;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      <textarea
        rows={rows}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full resize-none rounded-lg border bg-background px-3 py-2 text-sm"
      />
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-sm font-medium">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function SmallButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent"
    >
      {children}
    </button>
  );
}

function Notice({ tone, text }: { tone: "green" | "amber"; text: string }) {
  const classes =
    tone === "green"
      ? "border-green-200 bg-green-50 text-green-900"
      : "border-amber-200 bg-amber-50 text-amber-900";
  return <div className={`rounded-lg border p-3 text-sm ${classes}`}>{text}</div>;
}

function Modal({
  title,
  onClose,
  children,
  widthClassName = "max-w-md",
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  widthClassName?: string;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className={`w-full ${widthClassName} rounded-xl bg-card p-6 shadow-xl`}>
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose}>
            <X className="h-5 w-5 text-muted-foreground" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
