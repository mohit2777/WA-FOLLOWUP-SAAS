"use client";

import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  File,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { readJsonResponse } from "@/lib/http";
import { MAX_VERCEL_SAFE_UPLOAD_BYTES } from "@/lib/knowledge-base/upload-limits";

type KBDocument = {
  id: string;
  title: string;
  label: string | null;
  guide: string | null;
  sourceType: string;
  status: string;
  isActive: boolean;
  chunkCount: number;
  createdAt: string;
  updatedAt: string;
  fileName: string | null;
  fileSize: number | null;
  mimeType: string | null;
  lastSearchedAt: string | null;
  lastMatchedAt: string | null;
};

type KnowledgeBase = {
  id: string;
  name: string;
  description: string | null;
  documents: KBDocument[];
  readiness: {
    activeDocuments: number;
    readyDocuments: number;
    failedDocuments: number;
    processingDocuments: number;
    unusedReadyDocuments: number;
    searchable: boolean;
  };
};

type SearchResult = {
  query: string;
  answerable: boolean;
  noMatchPolicy: string | null;
  matchCount: number;
  matches: Array<{
    documentId: string;
    chunkId: string;
    chunkIndex: number;
    title: string;
    label: string | null;
    guide: string | null;
    sourceType: string;
    fileName: string | null;
    similarity: number;
    contentPreview: string;
  }>;
};

const initialDocForm = {
  title: "",
  label: "",
  guide: "",
  content: "",
};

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
  const [editingDoc, setEditingDoc] = useState<KBDocument | null>(null);
  const [editForm, setEditForm] = useState(initialDocForm);
  const [savingDoc, setSavingDoc] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<SearchResult | null>(null);

  const fetchBases = useCallback(
    async ({ background = false }: { background?: boolean } = {}) => {
      if (background) setRefreshing(true);
      else setLoading(true);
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
          error instanceof Error ? error.message : "Failed to load knowledge bases";
        setPageError(message);
        if (background) toast.error(message);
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
  const stats = useMemo(() => {
    const documents = bases.flatMap((base) => base.documents);
    return {
      bases: bases.length,
      total: documents.length,
      ready: documents.filter((doc) => doc.status === "READY" && doc.isActive).length,
      failed: documents.filter((doc) => doc.status === "FAILED" && doc.isActive).length,
      inactive: documents.filter((doc) => !doc.isActive).length,
      unused: documents.filter(
        (doc) => doc.status === "READY" && doc.isActive && !doc.lastMatchedAt
      ).length,
    };
  }, [bases]);

  async function createKB() {
    if (!createName.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/knowledge-base", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: createName, description: createDesc }),
      });
      await readJsonResponse<KnowledgeBase>(res, "Failed to create knowledge base");
      setShowCreate(false);
      setCreateName("");
      setCreateDesc("");
      toast.success("Knowledge base created");
      await fetchBases({ background: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create knowledge base");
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
      const doc = await readJsonResponse<{ status?: string }>(res, "Upload failed");
      toast.success(doc.status === "READY" ? "Document ready" : "Document processing");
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
      if (!sourceType) throw new Error("Only CSV and TXT files are supported.");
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
      const doc = await readJsonResponse<{ status?: string }>(res, "Upload failed");
      toast.success(doc.status === "READY" ? "File ready" : "File processing");
      resetUploadForm();
      await fetchBases({ background: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to upload file");
    } finally {
      setUploading(false);
      setUploadStatusText("");
    }
  }

  async function testSearch() {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await fetch("/api/knowledge-base/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery, topK: 5 }),
      });
      const result = await readJsonResponse<SearchResult>(res, "Knowledge search failed");
      setSearchResult(result);
      toast.success(result.answerable ? "Sources found" : "No source matched");
      await fetchBases({ background: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Knowledge search failed");
    } finally {
      setSearching(false);
    }
  }

  async function patchDocument(documentId: string, payload: Record<string, unknown>) {
    const res = await fetch(`/api/knowledge-base/documents/${documentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await readJsonResponse(res, "Document update failed");
    await fetchBases({ background: true });
  }

  async function saveDocument() {
    if (!editingDoc) return;
    setSavingDoc(true);
    try {
      await patchDocument(editingDoc.id, {
        title: editForm.title,
        label: editForm.label,
        guide: editForm.guide,
        ...(editingDoc.sourceType === "TEXT" && editForm.content.trim()
          ? { content: editForm.content }
          : {}),
      });
      toast.success("Document updated");
      setEditingDoc(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Document update failed");
    } finally {
      setSavingDoc(false);
    }
  }

  async function reprocessDocument(documentId: string) {
    await patchDocument(documentId, { action: "reprocess" });
    toast.success("Document reprocessed");
  }

  async function setDocumentActive(document: KBDocument, isActive: boolean) {
    await patchDocument(document.id, { isActive });
    toast.success(isActive ? "Document enabled" : "Document disabled");
  }

  async function deleteDocument(document: KBDocument) {
    if (!window.confirm(`Delete "${document.title}" and its chunks?`)) return;
    const res = await fetch(`/api/knowledge-base/documents/${document.id}`, {
      method: "DELETE",
    });
    await readJsonResponse(res, "Document delete failed");
    toast.success("Document deleted");
    await fetchBases({ background: true });
  }

  function openEdit(document: KBDocument) {
    setEditingDoc(document);
    setEditForm({
      title: document.title,
      label: document.label || "",
      guide: document.guide || "",
      content: "",
    });
  }

  function resetUploadForm() {
    setDocForm(initialDocForm);
    setUploadFile(null);
    setShowUpload(null);
    setUploadMode("text");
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
      toast.error(`Upload must be under ${formatBytes(MAX_VERCEL_SAFE_UPLOAD_BYTES)}.`);
      return;
    }
    setUploadFile(file);
  }

  if (loading) {
    return <div className="h-64 animate-pulse rounded-xl bg-card" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Knowledge Base</h1>
          <p className="text-sm text-muted-foreground">
            Manage the facts Priya and voice calls can use, then test which sources are returned.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => void fetchBases({ background: true })}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50"
          >
            {refreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Refresh
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            New Knowledge Base
          </button>
        </div>
      </div>

      {pageError ? (
        <Notice tone="amber" text={pageError} />
      ) : null}

      <div className="grid gap-3 md:grid-cols-5">
        <StatCard label="Bases" value={stats.bases} />
        <StatCard label="Documents" value={stats.total} />
        <StatCard label="Ready" value={stats.ready} />
        <StatCard label="Failed" value={stats.failed} />
        <StatCard label="Unused" value={stats.unused + stats.inactive} />
      </div>

      <section className="rounded-xl border bg-card p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="flex-1 space-y-1">
            <label className="text-sm font-medium">Test a lead question</label>
            <input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void testSearch();
              }}
              placeholder="e.g. What is the price of Skyline Heights 2 BHK?"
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
              tone={searchResult.answerable ? "green" : "amber"}
              text={
                searchResult.answerable
                  ? `${searchResult.matchCount} source match(es) found for "${searchResult.query}".`
                  : searchResult.noMatchPolicy || "No source matched."
              }
            />
            <h3 className="text-sm font-semibold">Source Matches</h3>
            <div className="grid gap-3">
              {searchResult.matches.map((match) => (
                <div key={match.chunkId} className="rounded-lg border bg-background p-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">{match.title}</span>
                    <span>{match.label || "Unlabeled"}</span>
                    <span>score {match.similarity}</span>
                    <span>Document ID: {match.documentId}</span>
                    <span>chunk {match.chunkIndex + 1}</span>
                  </div>
                  <p className="mt-2 text-sm leading-6">{match.contentPreview}</p>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {bases.length === 0 ? (
        <div className="rounded-xl border bg-card py-16 text-center">
          <FileText className="mx-auto mb-3 h-12 w-12 text-muted-foreground" />
          <p className="font-medium">No knowledge bases yet</p>
          <p className="mb-4 text-sm text-muted-foreground">
            Create a library for pricing, FAQs, policies, or project details.
          </p>
          <button
            onClick={() => setShowCreate(true)}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Create Knowledge Base
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {bases.map((kb) => (
            <section key={kb.id} className="rounded-xl border bg-card p-5">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="font-semibold">{kb.name}</h2>
                  {kb.description ? (
                    <p className="text-sm text-muted-foreground">{kb.description}</p>
                  ) : null}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {kb.readiness.readyDocuments} ready, {kb.readiness.failedDocuments} failed,
                    {" "}{kb.readiness.unusedReadyDocuments} unused
                  </p>
                </div>
                <button
                  onClick={() => setShowUpload(kb.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-medium hover:bg-accent/80"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Document
                </button>
              </div>

              {kb.documents.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  No documents yet.
                </p>
              ) : (
                <div className="grid gap-3">
                  {kb.documents.map((doc) => (
                    <article key={doc.id} className="rounded-lg border bg-background p-4">
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div className="flex items-start gap-3">
                          <File className="mt-0.5 h-4 w-4 text-muted-foreground" />
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-medium">{doc.title}</p>
                              <StatusBadge status={doc.status} />
                              {!doc.isActive ? <span className="text-xs text-muted-foreground">Disabled</span> : null}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {doc.sourceType} | {doc.chunkCount} chunks | updated{" "}
                              {new Date(doc.updatedAt || doc.createdAt).toLocaleString()}
                            </p>
                            {doc.fileName ? <p className="text-xs text-muted-foreground">File: {doc.fileName}</p> : null}
                            {doc.label ? <p className="text-xs">Label: {doc.label}</p> : null}
                            {doc.guide ? <p className="text-xs text-muted-foreground">{doc.guide}</p> : null}
                            <p className="text-xs text-muted-foreground">
                              Last matched: {doc.lastMatchedAt ? new Date(doc.lastMatchedAt).toLocaleString() : "Never"}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <SmallButton onClick={() => openEdit(doc)}>Edit</SmallButton>
                          <SmallButton onClick={() => void reprocessDocument(doc.id)}>
                            Reprocess
                          </SmallButton>
                          <SmallButton onClick={() => void setDocumentActive(doc, !doc.isActive)}>
                            {doc.isActive ? "Disable" : "Enable"}
                          </SmallButton>
                          <SmallButton danger onClick={() => void deleteDocument(doc)}>
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </SmallButton>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {showCreate ? (
        <Modal title="Create Knowledge Base" onClose={() => setShowCreate(false)}>
          <div className="space-y-3">
            <input
              value={createName}
              onChange={(event) => setCreateName(event.target.value)}
              placeholder="Name"
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
            />
            <textarea
              value={createDesc}
              onChange={(event) => setCreateDesc(event.target.value)}
              rows={3}
              placeholder="Description"
              className="w-full resize-none rounded-lg border bg-background px-3 py-2 text-sm"
            />
            <button
              onClick={() => void createKB()}
              disabled={creating || !createName.trim()}
              className="w-full rounded-lg bg-primary py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              {creating ? "Creating..." : "Create"}
            </button>
          </div>
        </Modal>
      ) : null}

      {showUpload && selectedBase ? (
        <Modal title={`Add Document to ${selectedBase.name}`} onClose={resetUploadForm} widthClassName="max-w-2xl">
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={docForm.title}
                onChange={(event) => setDocForm((current) => ({ ...current, title: event.target.value }))}
                placeholder="Document title"
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
              />
              <input
                value={docForm.label}
                onChange={(event) => setDocForm((current) => ({ ...current, label: event.target.value }))}
                placeholder="Label"
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
              />
            </div>
            <textarea
              value={docForm.guide}
              onChange={(event) => setDocForm((current) => ({ ...current, guide: event.target.value }))}
              rows={3}
              placeholder="Usage guide"
              className="w-full resize-none rounded-lg border bg-background px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-accent p-1">
              <ToggleButton active={uploadMode === "text"} onClick={() => setUploadMode("text")}>
                Raw Text
              </ToggleButton>
              <ToggleButton active={uploadMode === "file"} onClick={() => setUploadMode("file")}>
                CSV/TXT File
              </ToggleButton>
            </div>
            {uploadMode === "text" ? (
              <>
                <textarea
                  value={docForm.content}
                  onChange={(event) => setDocForm((current) => ({ ...current, content: event.target.value }))}
                  rows={10}
                  placeholder="Paste source content"
                  className="w-full resize-none rounded-lg border bg-background px-3 py-2 text-sm"
                />
                <PrimaryAction
                  onClick={() => void uploadText()}
                  disabled={uploading || !docForm.title.trim() || !docForm.content.trim()}
                  busy={uploading}
                >
                  Add Text Document
                </PrimaryAction>
              </>
            ) : (
              <>
                <label className="flex h-36 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed hover:bg-accent/50">
                  {uploadFile ? (
                    <div className="text-center text-sm">
                      <p className="font-medium">{uploadFile.name}</p>
                      <p className="text-muted-foreground">{formatBytes(uploadFile.size)} | {getSourceTypeForFile(uploadFile)}</p>
                    </div>
                  ) : (
                    <div className="text-center">
                      <Upload className="mx-auto mb-2 h-7 w-7 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">Select a CSV or TXT file</p>
                    </div>
                  )}
                  <input
                    type="file"
                    accept=".csv,.txt,text/plain,text/csv"
                    className="hidden"
                    onChange={(event) => handleFileSelection(event.target.files?.[0] || null)}
                  />
                </label>
                <PrimaryAction
                  onClick={() => void uploadFileDocument()}
                  disabled={uploading || !docForm.title.trim() || !uploadFile}
                  busy={uploading}
                >
                  {uploadStatusText || "Upload File"}
                </PrimaryAction>
              </>
            )}
          </div>
        </Modal>
      ) : null}

      {editingDoc ? (
        <Modal title={`Edit ${editingDoc.title}`} onClose={() => setEditingDoc(null)} widthClassName="max-w-2xl">
          <div className="space-y-3">
            <input
              value={editForm.title}
              onChange={(event) => setEditForm((current) => ({ ...current, title: event.target.value }))}
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
            />
            <input
              value={editForm.label}
              onChange={(event) => setEditForm((current) => ({ ...current, label: event.target.value }))}
              placeholder="Label"
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
            />
            <textarea
              value={editForm.guide}
              onChange={(event) => setEditForm((current) => ({ ...current, guide: event.target.value }))}
              rows={3}
              placeholder="Usage guide"
              className="w-full resize-none rounded-lg border bg-background px-3 py-2 text-sm"
            />
            {editingDoc.sourceType === "TEXT" ? (
              <textarea
                value={editForm.content}
                onChange={(event) => setEditForm((current) => ({ ...current, content: event.target.value }))}
                rows={8}
                placeholder="Optional replacement content. Leave blank to update metadata only."
                className="w-full resize-none rounded-lg border bg-background px-3 py-2 text-sm"
              />
            ) : (
              <Notice tone="amber" text="CSV and TXT file content is changed by uploading a replacement document. Metadata can be edited here." />
            )}
            <PrimaryAction
              onClick={() => void saveDocument()}
              disabled={savingDoc || !editForm.title.trim()}
              busy={savingDoc}
            >
              Save Document
            </PrimaryAction>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function getSourceTypeForFile(file: File) {
  const loweredName = file.name.toLowerCase();
  if (loweredName.endsWith(".csv")) return "CSV";
  if (loweredName.endsWith(".txt")) return "TXT";
  if (file.type === "text/csv" || file.type === "application/csv" || file.type === "application/vnd.ms-excel") return "CSV";
  if (file.type === "text/plain") return "TXT";
  return "";
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-sm font-medium">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === "READY") {
    return <span className="inline-flex items-center gap-1 text-xs text-green-600"><CheckCircle2 className="h-3.5 w-3.5" />Ready</span>;
  }
  if (status === "PROCESSING") {
    return <span className="inline-flex items-center gap-1 text-xs text-orange-600"><Loader2 className="h-3.5 w-3.5 animate-spin" />Processing</span>;
  }
  if (status === "FAILED") {
    return <span className="inline-flex items-center gap-1 text-xs text-destructive"><AlertTriangle className="h-3.5 w-3.5" />Failed</span>;
  }
  return <span className="text-xs text-muted-foreground">{status}</span>;
}

function SmallButton({
  children,
  onClick,
  danger = false,
}: {
  children: ReactNode;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent ${danger ? "text-destructive" : ""}`}
    >
      {children}
    </button>
  );
}

function ToggleButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-md px-3 py-2 text-sm font-medium ${active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}
    >
      {children}
    </button>
  );
}

function PrimaryAction({
  children,
  onClick,
  disabled,
  busy,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled: boolean;
  busy: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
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

function formatBytes(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
