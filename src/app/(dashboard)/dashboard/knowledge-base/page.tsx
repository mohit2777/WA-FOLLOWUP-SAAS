"use client";

import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import {
  Upload,
  FileText,
  Trash2,
  Plus,
  File,
  CheckCircle2,
  Loader2,
  X,
} from "lucide-react";

interface KBDocument {
  id: string;
  title: string;
  type: string;
  status: string;
  chunkCount: number;
  createdAt: string;
}

interface KnowledgeBase {
  id: string;
  name: string;
  description: string | null;
  documents: KBDocument[];
  _count: { documents: number };
}

export default function KnowledgeBasePage() {
  const [bases, setBases] = useState<KnowledgeBase[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createDesc, setCreateDesc] = useState("");
  const [showUpload, setShowUpload] = useState<string | null>(null);
  const [uploadType, setUploadType] = useState<"text" | "pdf">("text");
  const [textContent, setTextContent] = useState("");
  const [textTitle, setTextTitle] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const fetchBases = useCallback(async () => {
    const res = await fetch("/api/knowledge-base");
    const data = await res.json();
    setBases(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchBases();
  }, [fetchBases]);

  async function createKB() {
    if (!createName.trim()) return;
    await fetch("/api/knowledge-base", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: createName, description: createDesc }),
    });
    setShowCreate(false);
    setCreateName("");
    setCreateDesc("");
    toast.success("Knowledge base created");
    fetchBases();
  }

  async function uploadText() {
    if (!textTitle.trim() || !textContent.trim() || !showUpload) return;
    setUploading(true);
    try {
      await fetch("/api/knowledge-base/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          knowledgeBaseId: showUpload,
          title: textTitle,
          type: "TEXT",
          content: textContent,
        }),
      });
      toast.success("Document added — processing embeddings");
      setTextTitle("");
      setTextContent("");
      setShowUpload(null);
      fetchBases();
    } catch {
      toast.error("Failed to upload");
    } finally {
      setUploading(false);
    }
  }

  async function uploadPDF() {
    if (!uploadFile || !showUpload) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", uploadFile);
      formData.append("knowledgeBaseId", showUpload);
      formData.append("title", uploadFile.name);

      await fetch("/api/knowledge-base/upload", {
        method: "POST",
        body: formData,
      });
      toast.success("PDF uploaded — processing embeddings");
      setUploadFile(null);
      setShowUpload(null);
      fetchBases();
    } catch {
      toast.error("Failed to upload PDF");
    } finally {
      setUploading(false);
    }
  }

  if (loading) {
    return <div className="animate-pulse space-y-4">
      {[1, 2].map((i) => (
        <div key={i} className="h-32 bg-card rounded-xl" />
      ))}
    </div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Knowledge Base</h1>
          <p className="text-sm text-muted-foreground">
            Upload documents for AI-powered lead responses
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" /> New Knowledge Base
        </button>
      </div>

      {/* Create modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card rounded-2xl p-6 w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Create Knowledge Base</h2>
              <button onClick={() => setShowCreate(false)}>
                <X className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Name (e.g., Product FAQ)"
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                className="w-full px-3 py-2 border rounded-xl text-sm bg-background"
              />
              <textarea
                placeholder="Description (optional)"
                value={createDesc}
                onChange={(e) => setCreateDesc(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 border rounded-xl text-sm bg-background resize-none"
              />
              <button
                onClick={createKB}
                disabled={!createName.trim()}
                className="w-full bg-primary text-primary-foreground py-2.5 rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload modal */}
      {showUpload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card rounded-2xl p-6 w-full max-w-lg shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Add Document</h2>
              <button onClick={() => { setShowUpload(null); setUploadFile(null); }}>
                <X className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>

            <div className="flex gap-2 mb-4">
              <button
                onClick={() => setUploadType("text")}
                className={`flex-1 py-2 rounded-lg text-sm font-medium ${
                  uploadType === "text"
                    ? "bg-primary text-primary-foreground"
                    : "bg-accent text-muted-foreground"
                }`}
              >
                Text Content
              </button>
              <button
                onClick={() => setUploadType("pdf")}
                className={`flex-1 py-2 rounded-lg text-sm font-medium ${
                  uploadType === "pdf"
                    ? "bg-primary text-primary-foreground"
                    : "bg-accent text-muted-foreground"
                }`}
              >
                Upload PDF
              </button>
            </div>

            {uploadType === "text" ? (
              <div className="space-y-3">
                <input
                  type="text"
                  placeholder="Document title"
                  value={textTitle}
                  onChange={(e) => setTextTitle(e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl text-sm bg-background"
                />
                <textarea
                  placeholder="Paste your content here..."
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                  rows={8}
                  className="w-full px-3 py-2 border rounded-xl text-sm bg-background resize-none"
                />
                <button
                  onClick={uploadText}
                  disabled={uploading || !textTitle.trim() || !textContent.trim()}
                  className="w-full bg-primary text-primary-foreground py-2.5 rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {uploading ? "Processing..." : "Add Document"}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <label className="flex flex-col items-center justify-center h-40 border-2 border-dashed rounded-xl cursor-pointer hover:bg-accent/50 transition-colors">
                  {uploadFile ? (
                    <div className="flex items-center gap-2 text-sm">
                      <File className="h-5 w-5 text-primary" />
                      <span className="font-medium">{uploadFile.name}</span>
                      <span className="text-muted-foreground">
                        ({(uploadFile.size / 1024).toFixed(0)} KB)
                      </span>
                    </div>
                  ) : (
                    <div className="text-center">
                      <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">
                        Click to select a PDF file
                      </p>
                    </div>
                  )}
                  <input
                    type="file"
                    accept=".pdf"
                    className="hidden"
                    onChange={(e) =>
                      setUploadFile(e.target.files?.[0] || null)
                    }
                  />
                </label>
                <button
                  onClick={uploadPDF}
                  disabled={uploading || !uploadFile}
                  className="w-full bg-primary text-primary-foreground py-2.5 rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {uploading ? "Uploading..." : "Upload PDF"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Knowledge bases list */}
      {bases.length === 0 ? (
        <div className="text-center py-16 bg-card rounded-2xl border">
          <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
          <p className="font-medium">No knowledge bases yet</p>
          <p className="text-sm text-muted-foreground mb-4">
            Create one and upload your product docs, FAQs, or service info
          </p>
          <button
            onClick={() => setShowCreate(true)}
            className="bg-primary text-primary-foreground px-4 py-2 rounded-xl text-sm font-medium"
          >
            Create Knowledge Base
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {bases.map((kb) => (
            <div key={kb.id} className="bg-card border rounded-2xl p-5">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold">{kb.name}</h3>
                  {kb.description && (
                    <p className="text-sm text-muted-foreground">{kb.description}</p>
                  )}
                </div>
                <button
                  onClick={() => setShowUpload(kb.id)}
                  className="flex items-center gap-1.5 bg-accent px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-accent/80"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Document
                </button>
              </div>

              {kb.documents.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  No documents yet — add text or upload a PDF
                </p>
              ) : (
                <div className="space-y-2">
                  {kb.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between bg-accent/50 rounded-xl px-4 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <File className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">{doc.title}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {doc.type} · {doc.chunkCount} chunks ·{" "}
                            {new Date(doc.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {doc.status === "PROCESSED" ? (
                          <span className="flex items-center gap-1 text-xs text-green-600">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                          </span>
                        ) : doc.status === "PROCESSING" ? (
                          <span className="flex items-center gap-1 text-xs text-orange-600">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Processing
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {doc.status}
                          </span>
                        )}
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
