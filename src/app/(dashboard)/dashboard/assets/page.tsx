"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { AlertTriangle, ImagePlus, Loader2, RefreshCw, Upload, X } from "lucide-react";
import { toast } from "sonner";

type BusinessAsset = {
  id: string;
  title: string;
  description: string | null;
  usageGuide: string | null;
  fileName: string | null;
  fileSize: number | null;
  mimeType: string | null;
  tags: string[];
  previewUrl: string;
  createdAt: string;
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
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");

  const fetchAssets = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/assets");
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to load assets");
      }
      setAssets(Array.isArray(data) ? data : []);
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : "Failed to load assets"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAssets();
  }, [fetchAssets]);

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

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Failed to upload asset");
      }

      toast.success("Business image uploaded");
      setForm(initialForm);
      setSelectedFile(null);
      await fetchAssets();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Business Assets</h1>
          <p className="text-sm text-muted-foreground">
            Upload image assets with descriptions and usage notes so AI follow-ups can select the right visual.
          </p>
        </div>
        <button
          onClick={() => void fetchAssets()}
          className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      <div className="rounded-2xl border bg-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ImagePlus className="h-5 w-5 text-primary" />
          <h2 className="font-semibold">Upload Image</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Field
            label="Title"
            value={form.title}
            onChange={(value) => setForm((current) => ({ ...current, title: value }))}
            placeholder="e.g. Clinic lobby photo"
          />
          <Field
            label="Tags"
            value={form.tags}
            onChange={(value) => setForm((current) => ({ ...current, tags: value }))}
            placeholder="comma-separated, e.g. trust, clinic, reception"
          />
        </div>

        <TextAreaField
          label="Description"
          value={form.description}
          onChange={(value) => setForm((current) => ({ ...current, description: value }))}
          rows={3}
          placeholder="What the image shows. This is what the AI reads."
        />

        <TextAreaField
          label="Usage Guide"
          value={form.usageGuide}
          onChange={(value) => setForm((current) => ({ ...current, usageGuide: value }))}
          rows={3}
          placeholder="When this image should be used in chat or follow-up."
        />

        <div className="space-y-1">
          <label className="text-sm font-medium text-muted-foreground">Image File</label>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}
            className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
          />
          {selectedFile ? (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-accent/60 px-3 py-2 text-xs text-muted-foreground">
              <span>
                Selected: {selectedFile.name} ({Math.max(1, Math.round(selectedFile.size / 1024))} KB)
              </span>
              <button
                onClick={() => setSelectedFile(null)}
                className="inline-flex items-center gap-1 text-foreground hover:text-destructive"
              >
                <X className="h-3 w-3" />
                Clear
              </button>
            </div>
          ) : null}
        </div>

        <button
          onClick={uploadAsset}
          disabled={uploading}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
          Upload Asset
        </button>
      </div>

      {loading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-card" />
      ) : error ? (
        <div className="rounded-2xl border bg-card p-8 text-center">
          <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
          <p className="font-medium">Assets could not be loaded</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
        </div>
      ) : assets.length === 0 ? (
        <div className="rounded-2xl border bg-card p-8 text-center text-sm text-muted-foreground">
          No business images uploaded yet.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {assets.map((asset) => (
            <div key={asset.id} className="overflow-hidden rounded-2xl border bg-card">
              <Image
                src={asset.previewUrl}
                alt={asset.title}
                width={800}
                height={600}
                sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                className="h-48 w-full object-cover"
              />
              <div className="space-y-3 p-4">
                <div>
                  <h3 className="font-semibold">{asset.title}</h3>
                  <p className="text-xs text-muted-foreground">
                    {new Date(asset.createdAt).toLocaleDateString()}
                  </p>
                </div>
                {asset.description ? (
                  <p className="text-sm text-muted-foreground">{asset.description}</p>
                ) : null}
                {asset.usageGuide ? (
                  <p className="text-xs text-muted-foreground">
                    Usage: {asset.usageGuide}
                  </p>
                ) : null}
                {asset.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {asset.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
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
        className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
      />
    </div>
  );
}

function TextAreaField({
  label,
  value,
  onChange,
  rows,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows: number;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      <textarea
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full resize-none rounded-xl border bg-background px-3 py-2 text-sm"
      />
    </div>
  );
}
