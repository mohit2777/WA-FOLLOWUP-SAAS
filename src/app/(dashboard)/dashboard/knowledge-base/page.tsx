"use client";

import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  File,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Upload,
  X,
} from "lucide-react";
import { readJsonResponse } from "@/lib/http";
import {
  MAX_VERCEL_SAFE_UPLOAD_BYTES,
} from "@/lib/knowledge-base/upload-limits";

interface KBDocument {
  id: string;
  title: string;
  label: string | null;
  guide: string | null;
  sourceType: string;
  status: string;
  chunkCount: number;
  createdAt: string;
  fileName: string | null;
}

interface KnowledgeBase {
  id: string;
  name: string;
  description: string | null;
  documents: KBDocument[];
}

const initialDocForm = {
  title: "",
  label: "",
  guide: "",
  content: "",
};

async function readErrorMessage(
  response: Response,
  fallbackMessage: string
) {
  const text = await response.text();
  if (!text) return fallbackMessage;

  try {
    const parsed = JSON.parse(text);
    return parsed.error || parsed.message || fallbackMessage;
  } catch {
    return text;
  }
}

function getSourceTypeForFile(file: File) {
  const loweredName = file.name.toLowerCase();
  if (loweredName.endsWith(".csv")) return "CSV";
  if (loweredName.endsWith(".txt")) return "TXT";
  if (
    file.type === "text/csv" ||
    file.type === "application/csv" ||
    file.type === "application/vnd.ms-excel"
  ) {
    return "CSV";
  }
  if (file.type === "text/plain") return "TXT";
  return "";
}

export default function KnowledgeBasePage() {
  const [bases, setBases] = useState<KnowledgeBase[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pageError, setPageError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createDesc, setCreateDesc] = useState("");
  const [creating, setCreating] = useState(false);
  const [showUpload, setShowUpload] = useState<string | null>(null);
  const [uploadMode, setUploadMode] = useState<"text" | "file">("text");
  const [docForm, setDocForm] = useState(initialDocForm);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState("");

  const fetchBases = useCallback(
    async ({ background = false }: { background?: boolean } = {}) => {
      if (background) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setPageError("");

      try {
        const res = await fetch("/api/knowledge-base");
        const data = await readJsonResponse<KnowledgeBase[]>(
          res,
          "Failed to load knowledge bases"
        );

        setBases(Array.isArray(data) ? data : []);
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Failed to load knowledge bases";
        setPageError(message);
        if (background) {
          toast.error(message);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    void fetchBases();
  }, [fetchBases]);

  const selectedBase = useMemo(
    () => bases.find((base) => base.id === showUpload) || null,
    [bases, showUpload]
  );
  const totalDocuments = useMemo(
    () => bases.reduce((count, base) => count + base.documents.length, 0),
    [bases]
  );
  const readyDocuments = useMemo(
    () =>
      bases.reduce(
        (count, base) =>
          count + base.documents.filter((doc) => doc.status === "READY").length,
        0
      ),
    [bases]
  );
  const processingDocuments = useMemo(
    () =>
      bases.reduce(
        (count, base) =>
          count +
          base.documents.filter((doc) => doc.status === "PROCESSING").length,
        0
      ),
    [bases]
  );

  async function createKB() {
    if (!createName.trim()) return;

    setCreating(true);
    try {
      const res = await fetch("/api/knowledge-base", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: createName,
          description: createDesc,
        }),
      });

      if (!res.ok) {
        throw new Error(
          await readErrorMessage(res, "Failed to create knowledge base")
        );
      }

      setShowCreate(false);
      setCreateName("");
      setCreateDesc("");
      toast.success("Knowledge base created");
      await fetchBases({ background: true });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to create knowledge base"
      );
    } finally {
      setCreating(false);
    }
  }

  async function uploadText() {
    if (!showUpload || !docForm.title.trim() || !docForm.content.trim()) return;

    setUploading(true);
    try {
      const res = await fetch("/api/knowledge-base/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          knowledgeBaseId: showUpload,
          title: docForm.title,
          label: docForm.label,
          guide: docForm.guide,
          sourceType: "TEXT",
          content: docForm.content,
        }),
      });

      const doc = await readJsonResponse<{ status?: string }>(
        res,
        "Upload failed"
      );
      toast.success(
        doc?.status === "READY"
          ? "Document added and ready"
          : "Document added and processing"
      );
      resetUploadForm();
      await fetchBases({ background: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to upload");
    } finally {
      setUploading(false);
    }
  }

  async function uploadFileDocument() {
    if (!showUpload || !uploadFile || !docForm.title.trim()) return;

    setUploading(true);
    try {
      const sourceType = getSourceTypeForFile(uploadFile);
      if (!sourceType) {
        throw new Error("Only CSV and TXT files are supported.");
      }

      setUploadStatusText("Uploading file...");
      const formData = new FormData();
      formData.append("knowledgeBaseId", showUpload);
      formData.append("title", docForm.title);
      formData.append("label", docForm.label);
      formData.append("guide", docForm.guide);
      formData.append("sourceType", sourceType);
      formData.append("file", uploadFile);

      const res = await fetch("/api/knowledge-base/upload", {
        method: "POST",
        body: formData,
      });

      const doc = await readJsonResponse<{ status?: string }>(
        res,
        "Upload failed"
      );
      toast.success(
        doc?.status === "READY"
          ? "File uploaded and ready"
          : "File uploaded and processing"
      );
      resetUploadForm();
      await fetchBases({ background: true });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to upload file"
      );
    } finally {
      setUploading(false);
      setUploadStatusText("");
    }
  }

  function resetUploadForm() {
    setDocForm(initialDocForm);
    setUploadFile(null);
    setShowUpload(null);
    setUploadMode("text");
  }

  function updateDocForm(field: keyof typeof initialDocForm, value: string) {
    setDocForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function handleFileSelection(file: File | null) {
    if (!file) {
      setUploadFile(null);
      return;
    }

    if (!getSourceTypeForFile(file)) {
      toast.error("Only CSV and TXT files are supported.");
      return;
    }

    if (file.size > MAX_VERCEL_SAFE_UPLOAD_BYTES) {
      toast.error(
        `CSV and TXT uploads must be under ${formatBytes(
          MAX_VERCEL_SAFE_UPLOAD_BYTES
        )} on the hosted upload path.`
      );
      return;
    }

    setUploadFile(file);
  }

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        {[1, 2].map((i) => (
          <div key={i} className="h-32 rounded-xl bg-card" />
        ))}
      </div>
    );
  }

  if (pageError && bases.length === 0) {
    return (
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Knowledge Base</h1>
            <p className="text-sm text-muted-foreground">
              Upload CSVs, TXT files, or raw text and guide the AI on when to
              use each document.
            </p>
          </div>
          <button
            onClick={() => void fetchBases()}
            className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
        </div>

        <div className="rounded-2xl border bg-card p-8 text-center">
          <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
          <p className="font-medium">Knowledge base could not be loaded</p>
          <p className="mt-1 text-sm text-muted-foreground">{pageError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Knowledge Base</h1>
          <p className="text-sm text-muted-foreground">
            Upload CSVs, TXT files, or raw text and give each document a label
            plus a usage guide for the AI.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void fetchBases({ background: true })}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
          >
            {refreshing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Refresh
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            New Knowledge Base
          </button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <StatCard
          label="Knowledge Bases"
          value={String(bases.length)}
          detail="Separate business context into focused libraries."
        />
        <StatCard
          label="Documents"
          value={String(totalDocuments)}
          detail={`${readyDocuments} ready for retrieval`}
        />
        <StatCard
          label="Processing Queue"
          value={String(processingDocuments)}
          detail={
            processingDocuments
              ? "Uploads still processing"
              : "No pending document processing"
          }
        />
      </div>

      {pageError ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {pageError}
        </div>
      ) : null}

      {showCreate && (
        <Modal title="Create Knowledge Base" onClose={() => setShowCreate(false)}>
          <div className="space-y-3">
            <input
              type="text"
              placeholder="Name (e.g. Admissions SOP)"
              value={createName}
              onChange={(event) => setCreateName(event.target.value)}
              className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
            />
            <textarea
              placeholder="Description (optional)"
              value={createDesc}
              onChange={(event) => setCreateDesc(event.target.value)}
              rows={3}
              className="w-full resize-none rounded-xl border bg-background px-3 py-2 text-sm"
            />
            <button
              onClick={createKB}
              disabled={creating || !createName.trim()}
              className="w-full rounded-xl bg-primary py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {creating ? "Creating..." : "Create"}
            </button>
          </div>
        </Modal>
      )}

      {showUpload && selectedBase && (
        <Modal
          title={`Add Document to ${selectedBase.name}`}
          onClose={resetUploadForm}
          widthClassName="max-w-2xl"
        >
          <div className="space-y-4">
            <div className="rounded-xl bg-accent/60 p-4 text-sm text-muted-foreground">
              Documents are split into searchable text chunks immediately after
              upload.
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Document title"
                value={docForm.title}
                onChange={(event) => updateDocForm("title", event.target.value)}
                className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Label (e.g. Policies)"
                value={docForm.label}
                onChange={(event) => updateDocForm("label", event.target.value)}
                className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
              />
            </div>

            <textarea
              placeholder='Guide (e.g. "Use this to answer visiting policy, pricing policy, and procedures.")'
              value={docForm.guide}
              onChange={(event) => updateDocForm("guide", event.target.value)}
              rows={3}
              className="w-full resize-none rounded-xl border bg-background px-3 py-2 text-sm"
            />

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-accent p-1">
              <button
                onClick={() => setUploadMode("text")}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  uploadMode === "text"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground"
                }`}
              >
                Raw Text
              </button>
              <button
                onClick={() => setUploadMode("file")}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  uploadMode === "file"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground"
                }`}
              >
                File Upload
              </button>
            </div>

            {uploadMode === "text" ? (
              <div className="space-y-3">
                <textarea
                  placeholder="Paste the source content here..."
                  value={docForm.content}
                  onChange={(event) =>
                    updateDocForm("content", event.target.value)
                  }
                  rows={10}
                  className="w-full resize-none rounded-xl border bg-background px-3 py-2 text-sm"
                />
                <button
                  onClick={uploadText}
                  disabled={
                    uploading || !docForm.title.trim() || !docForm.content.trim()
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {uploading ? "Processing..." : "Add Text Document"}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <label className="flex h-40 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed transition-colors hover:bg-accent/50">
                  {uploadFile ? (
                    <div className="space-y-2 text-center text-sm">
                      <div className="flex items-center justify-center gap-2">
                        <File className="h-5 w-5 text-primary" />
                        <span className="font-medium">{uploadFile.name}</span>
                      </div>
                      <p className="text-muted-foreground">
                        {formatBytes(uploadFile.size)} |{" "}
                        {getSourceTypeForFile(uploadFile)}
                      </p>
                    </div>
                  ) : (
                    <div className="text-center">
                      <Upload className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        Select a CSV or TXT file
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Direct upload: up to {formatBytes(MAX_VERCEL_SAFE_UPLOAD_BYTES)}.
                      </p>
                    </div>
                  )}
                  <input
                    type="file"
                    accept=".csv,.txt,text/plain,text/csv"
                    className="hidden"
                    onChange={(event) =>
                      handleFileSelection(event.target.files?.[0] || null)
                    }
                  />
                </label>

                {uploadFile ? (
                  <button
                    type="button"
                    onClick={() => setUploadFile(null)}
                    className="inline-flex items-center justify-center rounded-xl border px-3 py-2 text-sm font-medium hover:bg-accent"
                  >
                    Remove selected file
                  </button>
                ) : null}

                <button
                  onClick={uploadFileDocument}
                  disabled={uploading || !docForm.title.trim() || !uploadFile}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {uploading ? uploadStatusText || "Uploading..." : "Upload File"}
                </button>
              </div>
            )}
          </div>
        </Modal>
      )}

      {bases.length === 0 ? (
        <div className="rounded-2xl border bg-card py-16 text-center">
          <FileText className="mx-auto mb-3 h-12 w-12 text-muted-foreground" />
          <p className="font-medium">No knowledge bases yet</p>
          <p className="mb-4 text-sm text-muted-foreground">
            Start by creating one for policies, pricing, FAQs, or procedures.
          </p>
          <button
            onClick={() => setShowCreate(true)}
            className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Create Knowledge Base
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {bases.map((kb) => (
            <div key={kb.id} className="rounded-2xl border bg-card p-5">
              <div className="mb-4 flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-semibold">{kb.name}</h3>
                  {kb.description ? (
                    <p className="text-sm text-muted-foreground">
                      {kb.description}
                    </p>
                  ) : null}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {kb.documents.length} document
                    {kb.documents.length === 1 ? "" : "s"} |{" "}
                    {kb.documents.filter((doc) => doc.status === "READY").length}{" "}
                    ready
                  </p>
                </div>
                <button
                  onClick={() => setShowUpload(kb.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium hover:bg-accent/80"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Document
                </button>
              </div>

              {kb.documents.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  No documents yet. Add labeled text, CSVs, or TXT files.
                </p>
              ) : (
                <div className="space-y-3">
                  {kb.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex flex-col gap-3 rounded-xl bg-accent/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-start gap-3">
                        <File className="mt-0.5 h-4 w-4 text-muted-foreground" />
                        <div className="space-y-1">
                          <p className="text-sm font-medium">{doc.title}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {doc.sourceType} | {doc.chunkCount} chunks |{" "}
                            {new Date(doc.createdAt).toLocaleString()}
                          </p>
                          {doc.fileName ? (
                            <p className="text-xs text-muted-foreground">
                              File: {doc.fileName}
                            </p>
                          ) : null}
                          {doc.label ? (
                            <p className="text-xs text-foreground/80">
                              <span className="font-medium">Label:</span>{" "}
                              {doc.label}
                            </p>
                          ) : null}
                          {doc.guide ? (
                            <p className="text-xs text-muted-foreground">
                              {doc.guide}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-start sm:self-center">
                        <StatusBadge status={doc.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-sm font-medium">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === "READY") {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-green-600">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Ready
      </span>
    );
  }

  if (status === "PROCESSING") {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-orange-600">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Processing
      </span>
    );
  }

  if (status === "FAILED") {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-destructive">
        <AlertTriangle className="h-3.5 w-3.5" />
        Failed
      </span>
    );
  }

  return <span className="text-xs text-muted-foreground">{status}</span>;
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
      <div
        className={`w-full ${widthClassName} rounded-2xl bg-card p-6 shadow-xl`}
      >
        <div className="mb-4 flex items-center justify-between">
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

function formatBytes(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
