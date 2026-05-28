"use client";

import {
  useEffect,
  useState,
  useCallback,
  useRef,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Building,
  ChevronDown,
  ChevronUp,
  Clock,
  FileAudio,
  FileText,
  FileVideo,
  Image as ImageIcon,
  Loader2,
  Mail,
  Paperclip,
  Phone,
  RefreshCw,
  Send,
  Shield,
  Star,
  Tag,
  Upload,
  User,
  UserCheck,
  X,
} from "lucide-react";
import { readJsonResponse } from "@/lib/http";
import LeadMemoryPanel from "@/components/memory/lead-memory-panel";
import type { LeadMemoryDashboardView } from "@/lib/lead-memory-dashboard-view";
import type { LeadMemoryRefreshMode } from "@/lib/lead-memory-health";

const MAX_MEDIA_FILES = 5;
const MB = 1024 * 1024;
const ACCEPTED_MEDIA_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/3gpp",
  "audio/aac",
  "audio/mp4",
  "audio/mpeg",
  "audio/amr",
  "audio/ogg",
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/csv",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
];
const MEDIA_ACCEPT = ACCEPTED_MEDIA_TYPES.join(",");

type MediaKind = "image" | "video" | "audio" | "document";

type MediaDraft = {
  id: string;
  file: File;
  kind: MediaKind;
  caption: string;
  previewUrl: string;
};

type MessageMedia = {
  kind: MediaKind;
  url: string;
  fileName: string;
  mimeType: string;
  size: number;
  caption?: string | null;
};

interface Message {
  id: string;
  role: "USER" | "ASSISTANT" | "SYSTEM";
  content: string;
  createdAt: string;
  metadata?: {
    source?: string;
    media?: MessageMedia;
  } | null;
}

interface Lead {
  id: string;
  name: string | null;
  whatsappName: string | null;
  whatsappPhone: string;
  email: string | null;
  company: string | null;
  status: string;
  score: number;
  tags: string[];
  profilePictureUrl: string | null;
}

interface CallLog {
  id: string;
  status: string;
  duration: number | null;
  summary: string | null;
  transcript: string | null;
  outcome: string | null;
  createdAt: string;
  endedAt: string | null;
}

interface ConversationData {
  conversation: {
    id: string;
    channel: string;
    isAiEnabled: boolean;
    createdAt: string;
    hasMoreMessages?: boolean;
    lead: Lead;
    messages: Message[];
  };
  callLogs: CallLog[];
  memoryView?: LeadMemoryDashboardView | null;
}

export default function ConversationThreadPage() {
  const params = useParams();
  const conversationId = params.id as string;
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const mediaDraftsRef = useRef<MediaDraft[]>([]);

  const [data, setData] = useState<ConversationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [handoffSaving, setHandoffSaving] = useState(false);
  const [messageInput, setMessageInput] = useState("");
  const [mediaDrafts, setMediaDrafts] = useState<MediaDraft[]>([]);
  const [isDraggingMedia, setIsDraggingMedia] = useState(false);
  const [sending, setSending] = useState(false);
  const [expandedTranscript, setExpandedTranscript] = useState<string | null>(
    null
  );
  const [error, setError] = useState("");
  const [memoryRebuildingMode, setMemoryRebuildingMode] =
    useState<LeadMemoryRefreshMode | null>(null);

  const fetchConversation = useCallback(
    async ({ background = false }: { background?: boolean } = {}) => {
      if (background) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const res = await fetch(
          `/api/conversations/${conversationId}?messageLimit=150`,
          { cache: "no-store" }
        );
        const json = await readJsonResponse<ConversationData>(
          res,
          "Failed to load conversation"
        );

        setData(json);
        setError("");
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Failed to load conversation"
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [conversationId]
  );

  useEffect(() => {
    void fetchConversation();
    const interval = setInterval(() => {
      if (document.hidden) {
        return;
      }
      void fetchConversation({ background: true });
    }, 10000);
    return () => clearInterval(interval);
  }, [fetchConversation]);

  useEffect(() => {
    mediaDraftsRef.current = mediaDrafts;
  }, [mediaDrafts]);

  useEffect(() => {
    return () => {
      mediaDraftsRef.current.forEach((draft) => {
        URL.revokeObjectURL(draft.previewUrl);
      });
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [data?.conversation.messages.length]);

  async function toggleHandover() {
    if (!data) return;

    const nextIsAiEnabled = !data.conversation.isAiEnabled;
    setHandoffSaving(true);
    try {
      const res = await fetch(`/api/conversations/${conversationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAiEnabled: nextIsAiEnabled }),
      });
      const result = await readJsonResponse<{ isAiEnabled: boolean }>(
        res,
        "Failed to change conversation mode"
      );

      setData((current) =>
        current
          ? {
              ...current,
              conversation: {
                ...current.conversation,
                isAiEnabled: result.isAiEnabled,
              },
            }
          : current
      );

      toast.success(
        nextIsAiEnabled
          ? "AI chatbot re-enabled"
          : "Conversation switched to Human Mode"
      );
    } catch (toggleError) {
      toast.error(
        toggleError instanceof Error
          ? toggleError.message
          : "Failed to toggle handoff"
      );
    } finally {
      setHandoffSaving(false);
    }
  }

  function classifyMedia(file: File): MediaKind | null {
    if (file.type.startsWith("image/")) return "image";
    if (file.type.startsWith("video/")) return "video";
    if (file.type.startsWith("audio/")) return "audio";
    if (ACCEPTED_MEDIA_TYPES.includes(file.type)) return "document";
    return null;
  }

  function mediaLimitFor(kind: MediaKind) {
    if (kind === "image") return 5 * MB;
    if (kind === "video" || kind === "audio") return 16 * MB;
    return 25 * MB;
  }

  function addMediaFiles(files: FileList | File[]) {
    if (data?.conversation.isAiEnabled) {
      toast.info("Switch to Human Mode before attaching media.");
      return;
    }

    const incoming = Array.from(files);
    if (incoming.length === 0) return;

    setMediaDrafts((current) => {
      const slotsLeft = MAX_MEDIA_FILES - current.length;
      if (slotsLeft <= 0) {
        toast.error(`You can attach up to ${MAX_MEDIA_FILES} files at once.`);
        return current;
      }

      const nextDrafts: MediaDraft[] = [];
      const rejected: string[] = [];

      for (const file of incoming.slice(0, slotsLeft)) {
        const kind = classifyMedia(file);
        if (!kind || !ACCEPTED_MEDIA_TYPES.includes(file.type)) {
          rejected.push(`${file.name || "File"} is not supported.`);
          continue;
        }

        const maxBytes = mediaLimitFor(kind);
        if (file.size > maxBytes) {
          rejected.push(
            `${file.name || "File"} is too large for ${kind} upload.`
          );
          continue;
        }

        nextDrafts.push({
          id:
            typeof crypto !== "undefined" && "randomUUID" in crypto
              ? crypto.randomUUID()
              : `${Date.now()}-${Math.random()}`,
          file,
          kind,
          caption: "",
          previewUrl: URL.createObjectURL(file),
        });
      }

      if (incoming.length > slotsLeft) {
        rejected.push(`Only ${slotsLeft} more file(s) can be attached.`);
      }
      if (rejected.length > 0) {
        toast.error(rejected.slice(0, 2).join(" "));
      }

      return [...current, ...nextDrafts];
    });
  }

  function removeMediaDraft(id: string) {
    setMediaDrafts((current) => {
      const removed = current.find((draft) => draft.id === id);
      if (removed) {
        URL.revokeObjectURL(removed.previewUrl);
      }
      return current.filter((draft) => draft.id !== id);
    });
  }

  function updateMediaCaption(id: string, caption: string) {
    setMediaDrafts((current) =>
      current.map((draft) =>
        draft.id === id ? { ...draft, caption: caption.slice(0, 1024) } : draft
      )
    );
  }

  function clearMediaDrafts() {
    setMediaDrafts((current) => {
      current.forEach((draft) => URL.revokeObjectURL(draft.previewUrl));
      return [];
    });
    if (mediaInputRef.current) {
      mediaInputRef.current.value = "";
    }
  }

  function handleMediaInputChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) {
      addMediaFiles(event.target.files);
    }
    event.target.value = "";
  }

  function handleMediaDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    setIsDraggingMedia(false);
    if (event.dataTransfer.files.length > 0) {
      addMediaFiles(event.dataTransfer.files);
    }
  }

  function handleMediaDrag(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!data?.conversation.isAiEnabled) {
      setIsDraggingMedia(event.type === "dragover" || event.type === "dragenter");
    }
  }

  async function sendMessage() {
    if ((!messageInput.trim() && mediaDrafts.length === 0) || sending) return;

    setSending(true);
    try {
      const hasMedia = mediaDrafts.length > 0;
      const requestBody = hasMedia ? new FormData() : null;
      const trimmedMessage = messageInput.trim();
      let res: Response;

      if (requestBody) {
        requestBody.append("message", trimmedMessage);
        mediaDrafts.forEach((draft) => {
          requestBody.append("media", draft.file);
          requestBody.append("captions", draft.caption.trim());
        });
        res = await fetch(`/api/conversations/${conversationId}`, {
          method: "POST",
          body: requestBody,
        });
      } else {
        res = await fetch(`/api/conversations/${conversationId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: trimmedMessage }),
        });
      }

      const result = await readJsonResponse<{
        message?: Message | null;
        messages?: Message[];
      }>(
        res,
        "Failed to send manual reply"
      );
      const sentMessages =
        result.messages || (result.message ? [result.message] : []);

      setMessageInput("");
      clearMediaDrafts();
      if (sentMessages.length > 0) {
        setData((current) =>
          current
            ? {
                ...current,
                conversation: {
                  ...current.conversation,
                  messages: [...current.conversation.messages, ...sentMessages],
                },
              }
            : current
        );
      }
      void fetchConversation({ background: true });
    } catch (sendError) {
      toast.error(
        sendError instanceof Error ? sendError.message : "Failed to send"
      );
    } finally {
      setSending(false);
    }
  }

  async function updateLeadStatus(status: string) {
    if (!data) return;

    try {
      const res = await fetch(`/api/leads/${data.conversation.lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      await readJsonResponse(res, "Failed to update lead status");

      setData((current) =>
        current
          ? {
              ...current,
              conversation: {
                ...current.conversation,
                lead: { ...current.conversation.lead, status },
              },
            }
          : current
      );
      toast.success(`Lead marked as ${status}`);
    } catch (statusError) {
      toast.error(
        statusError instanceof Error
          ? statusError.message
          : "Failed to update status"
      );
    }
  }

  async function rebuildLeadMemory(mode: LeadMemoryRefreshMode) {
    if (!data || memoryRebuildingMode) return;

    setMemoryRebuildingMode(mode);
    try {
      const res = await fetch(
        `/api/leads/${data.conversation.lead.id}/memory/rebuild`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode }),
        }
      );
      const result = await res.json();
      if (result.memoryView) {
        setData((current) =>
          current ? { ...current, memoryView: result.memoryView } : current
        );
      }
      if (!res.ok) {
        throw new Error(result.error || "Failed to rebuild lead memory");
      }
      toast.success(
        mode === "full" ? "Full memory rebuild completed" : "Memory rebuilt"
      );
    } catch (rebuildError) {
      toast.error(
        rebuildError instanceof Error
          ? rebuildError.message
          : "Failed to rebuild lead memory"
      );
    } finally {
      setMemoryRebuildingMode(null);
    }
  }

  function timeAgo(date: string) {
    const diff = Date.now() - new Date(date).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  }

  function formatTime(date: string) {
    return new Date(date).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function formatFileSize(size: number) {
    if (size >= MB) return `${(size / MB).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(size / 1024))} KB`;
  }

  function mediaIcon(kind: MediaKind, className = "h-4 w-4") {
    if (kind === "image") return <ImageIcon className={className} />;
    if (kind === "video") return <FileVideo className={className} />;
    if (kind === "audio") return <FileAudio className={className} />;
    return <FileText className={className} />;
  }

  function renderMessageMedia(media: MessageMedia, isUser: boolean) {
    const label = media.caption || media.fileName;
    const linkClass = isUser
      ? "text-foreground underline-offset-2 hover:underline"
      : "text-primary-foreground underline-offset-2 hover:underline";

    return (
      <div className="space-y-2">
        {media.kind === "image" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={media.url}
            alt={media.caption || media.fileName}
            className="max-h-72 w-full rounded-lg object-contain"
          />
        ) : null}
        {media.kind === "video" ? (
          <video
            controls
            src={media.url}
            className="max-h-72 w-full rounded-lg"
          />
        ) : null}
        {media.kind === "audio" ? (
          <audio controls src={media.url} className="w-full" />
        ) : null}
        {media.kind === "document" ? (
          <a
            href={media.url}
            target="_blank"
            rel="noreferrer"
            className={`flex items-center gap-2 rounded-lg border border-current/15 px-3 py-2 text-xs ${linkClass}`}
          >
            <FileText className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{media.fileName}</span>
          </a>
        ) : null}
        {label ? <p className="whitespace-pre-wrap text-sm">{label}</p> : null}
        <p className="text-[10px] opacity-60">
          {media.kind.toUpperCase()} - {formatFileSize(media.size)}
        </p>
      </div>
    );
  }

  const statusColors: Record<string, string> = {
    NEW: "bg-blue-100 text-blue-700",
    QUALIFYING: "bg-yellow-100 text-yellow-700",
    INTERESTED: "bg-green-100 text-green-700",
    NOT_INTERESTED: "bg-gray-100 text-gray-500",
    QUALIFIED: "bg-emerald-100 text-emerald-700",
    BOOKED: "bg-purple-100 text-purple-700",
    CONVERTED: "bg-emerald-100 text-emerald-800",
    LOST: "bg-red-100 text-red-600",
  };

  const outcomeColors: Record<string, string> = {
    BOOKED: "text-purple-600",
    INTERESTED: "text-green-600",
    NOT_INTERESTED: "text-red-600",
    VOICEMAIL: "text-gray-500",
    NO_ANSWER: "text-gray-400",
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="py-16 text-center">
        <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
        <p className="text-muted-foreground">
          {error || "Conversation not found"}
        </p>
        <button
          onClick={() => void fetchConversation()}
          className="mt-3 inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium hover:bg-accent"
        >
          <RefreshCw className="h-4 w-4" />
          Retry
        </button>
        <Link
          href="/dashboard/conversations"
          className="mt-2 inline-block text-sm text-primary"
        >
          Back to inbox
        </Link>
      </div>
    );
  }

  const { conversation, callLogs } = data;
  const lead = conversation.lead;

  return (
    <div className="flex h-[calc(100vh-4rem)] gap-4">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="border-b pb-4">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/conversations"
              className="rounded-lg p-1.5 transition-colors hover:bg-accent"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent">
              {lead.profilePictureUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={lead.profilePictureUrl}
                  alt={lead.name || lead.whatsappName || "Lead"}
                  className="h-10 w-10 rounded-full object-cover"
                />
              ) : (
                <User className="h-5 w-5 text-muted-foreground" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate font-semibold">
                  {lead.name || lead.whatsappName || lead.whatsappPhone}
                </h2>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                    statusColors[lead.status] || "bg-gray-100 text-gray-500"
                  }`}
                >
                  {lead.status}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    conversation.isAiEnabled
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-orange-100 text-orange-700"
                  }`}
                >
                  {conversation.isAiEnabled ? (
                    <>
                      <Bot className="h-3 w-3" />
                      AI Active
                    </>
                  ) : (
                    <>
                      <UserCheck className="h-3 w-3" />
                      Human Mode
                    </>
                  )}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {lead.whatsappPhone}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={`/dashboard/leads/${lead.id}`}
                className="hidden items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-accent sm:inline-flex"
              >
                <Shield className="h-3.5 w-3.5" />
                Lead Profile
              </Link>
              <button
                onClick={() => void fetchConversation({ background: true })}
                disabled={refreshing}
                className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-accent disabled:opacity-50"
              >
                {refreshing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Refresh
              </button>
              <button
                onClick={toggleHandover}
                disabled={handoffSaving}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                  conversation.isAiEnabled
                    ? "bg-orange-100 text-orange-700 hover:bg-orange-200"
                    : "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                }`}
              >
                {handoffSaving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </>
                ) : conversation.isAiEnabled ? (
                  <>
                    <UserCheck className="h-3.5 w-3.5" />
                    Human handoff
                  </>
                ) : (
                  <>
                    <Bot className="h-3.5 w-3.5" />
                    Re-enable AI
                  </>
                )}
              </button>
              <div className="flex items-center gap-1 text-sm">
                <Star className="h-4 w-4 text-yellow-500" />
                <span className="font-medium">{lead.score}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto py-4">
          <div
            className={`rounded-xl border px-4 py-3 text-sm ${
              conversation.isAiEnabled
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-orange-200 bg-orange-50 text-orange-800"
            }`}
          >
            {conversation.isAiEnabled
              ? "AI is currently handling this conversation. Switch to Human Mode when your team wants to reply manually."
              : "Human Mode is active. Messages sent here will go out as manual replies from your team."}
          </div>

          {error ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              {error}
            </div>
          ) : null}

          {conversation.messages.map((message) => {
            const isUser = message.role === "USER";
            const isSystem = message.role === "SYSTEM";
            const isManualTeamMessage =
              message.metadata?.source === "human_agent";
            const messageMedia = message.metadata?.media || null;

            if (isSystem) {
              return (
                <div key={message.id} className="flex justify-center">
                  <span className="rounded-full bg-accent px-3 py-1 text-[11px] text-muted-foreground">
                    {message.content}
                  </span>
                </div>
              );
            }

            return (
              <div
                key={message.id}
                className={`flex ${isUser ? "justify-start" : "justify-end"}`}
              >
                <div
                  className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                    isUser
                      ? "rounded-bl-md bg-accent text-foreground"
                      : "rounded-br-md bg-primary text-primary-foreground"
                  }`}
                >
                  <div className="mb-0.5 flex items-center gap-1.5">
                    {isUser ? (
                      <User className="h-3 w-3 opacity-60" />
                    ) : isManualTeamMessage ? (
                      <UserCheck className="h-3 w-3 opacity-60" />
                    ) : (
                      <Bot className="h-3 w-3 opacity-60" />
                    )}
                    <span className="text-[10px] opacity-60">
                      {isUser
                        ? "Lead"
                        : isManualTeamMessage
                          ? "Team"
                          : "AI"}
                    </span>
                  </div>
                  {messageMedia ? (
                    renderMessageMedia(messageMedia, isUser)
                  ) : (
                    <p className="whitespace-pre-wrap text-sm">
                      {message.content}
                    </p>
                  )}
                  <p
                    className={`mt-1 text-[10px] ${
                      isUser ? "text-muted-foreground/60" : "opacity-50"
                    }`}
                  >
                    {formatTime(message.createdAt)}
                  </p>
                </div>
              </div>
            );
          })}

          <div ref={messagesEndRef} />
        </div>

        <div className="border-t pb-1 pt-3">
          <div
            onDrop={handleMediaDrop}
            onDragEnter={handleMediaDrag}
            onDragOver={handleMediaDrag}
            onDragLeave={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setIsDraggingMedia(false);
            }}
            className={`rounded-2xl border p-2 transition-colors ${
              isDraggingMedia
                ? "border-primary border-dashed bg-primary/5"
                : "border-transparent"
            }`}
          >
            <input
              ref={mediaInputRef}
              type="file"
              multiple
              accept={MEDIA_ACCEPT}
              onChange={handleMediaInputChange}
              className="hidden"
            />

            {isDraggingMedia && !conversation.isAiEnabled ? (
              <div className="mb-2 flex items-center justify-center gap-2 rounded-xl border border-dashed border-primary/40 bg-background px-3 py-3 text-xs font-medium text-primary">
                <Upload className="h-4 w-4" />
                Drop media files
              </div>
            ) : null}

            {mediaDrafts.length > 0 ? (
              <div className="mb-2 grid gap-2 sm:grid-cols-2">
                {mediaDrafts.map((draft) => (
                  <div
                    key={draft.id}
                    className="rounded-xl border bg-background p-2"
                  >
                    <div className="flex gap-2">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-accent text-muted-foreground">
                        {draft.kind === "image" ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={draft.previewUrl}
                            alt={draft.file.name}
                            className="h-full w-full object-cover"
                          />
                        ) : draft.kind === "video" ? (
                          <video
                            src={draft.previewUrl}
                            className="h-full w-full object-cover"
                            muted
                          />
                        ) : (
                          mediaIcon(draft.kind, "h-6 w-6")
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium">
                              {draft.file.name}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {draft.kind} - {formatFileSize(draft.file.size)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeMediaDraft(draft.id)}
                            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                            aria-label={`Remove ${draft.file.name}`}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={draft.caption}
                          onChange={(event) =>
                            updateMediaCaption(draft.id, event.target.value)
                          }
                          placeholder={
                            draft.kind === "audio"
                              ? "Optional note"
                              : "Optional caption"
                          }
                          className="mt-2 w-full rounded-lg border bg-background px-2 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => mediaInputRef.current?.click()}
                disabled={conversation.isAiEnabled || sending}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
                aria-label="Attach media"
                title="Attach media"
              >
                <Paperclip className="h-4 w-4" />
              </button>
              <textarea
                value={messageInput}
                onChange={(event) => setMessageInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void sendMessage();
                  }
                }}
                placeholder={
                  conversation.isAiEnabled
                    ? "AI is handling this conversation..."
                    : mediaDrafts.length > 0
                      ? "Optional message..."
                      : "Type a message..."
                }
                disabled={conversation.isAiEnabled}
                rows={1}
                className="min-h-10 flex-1 resize-none rounded-xl border bg-background px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              />
              <button
                onClick={() => void sendMessage()}
                disabled={
                  sending ||
                  conversation.isAiEnabled ||
                  (!messageInput.trim() && mediaDrafts.length === 0)
                }
                className="flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
          {conversation.isAiEnabled ? (
            <p className="mt-1 text-[10px] text-muted-foreground">
              Switch to Human Mode to send messages manually.
            </p>
          ) : mediaDrafts.length > 0 ? (
            <p className="mt-1 text-[10px] text-muted-foreground">
              {mediaDrafts.length}/{MAX_MEDIA_FILES} media files ready.
            </p>
          ) : (
            <p className="mt-1 text-[10px] text-muted-foreground">
              Manual replies are active for this thread. Drag files here or use the media button.
            </p>
          )}
        </div>
      </div>

      <div className="hidden w-72 space-y-5 overflow-y-auto border-l pl-4 lg:block">
        <div>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Ownership
          </h3>
          <div className="rounded-lg bg-accent/50 p-3 text-sm">
            <div className="flex items-center gap-2 font-medium">
              {conversation.isAiEnabled ? (
                <>
                  <Bot className="h-4 w-4 text-emerald-600" />
                  AI Active
                </>
              ) : (
                <>
                  <UserCheck className="h-4 w-4 text-orange-600" />
                  Human Mode
                </>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {conversation.isAiEnabled
                ? "The assistant will keep replying automatically until your team hands this thread off."
                : "Your team owns this thread right now, and manual replies are enabled."}
            </p>
          </div>
        </div>

        <LeadMemoryPanel
          memory={data.memoryView}
          compact
          onRebuild={(mode) => void rebuildLeadMemory(mode)}
          rebuildingMode={memoryRebuildingMode}
        />

        <div>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Lead Info
          </h3>
          <div className="space-y-2.5 text-sm">
            {lead.company ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Building className="h-3.5 w-3.5" />
                <span>{lead.company}</span>
              </div>
            ) : null}
            {lead.email ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Mail className="h-3.5 w-3.5" />
                <span className="truncate">{lead.email}</span>
              </div>
            ) : null}
            {lead.tags.length > 0 ? (
              <div className="flex items-start gap-2 text-muted-foreground">
                <Tag className="mt-0.5 h-3.5 w-3.5" />
                <div className="flex flex-wrap gap-1">
                  {lead.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded bg-accent px-1.5 py-0.5 text-[11px]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <div>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Qualification
          </h3>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              {
                status: "QUALIFIED",
                label: "Qualified",
                color: "bg-emerald-100 text-emerald-700 hover:bg-emerald-200",
              },
              {
                status: "INTERESTED",
                label: "Interested",
                color: "bg-green-100 text-green-700 hover:bg-green-200",
              },
              {
                status: "NOT_INTERESTED",
                label: "Not Interested",
                color: "bg-red-100 text-red-700 hover:bg-red-200",
              },
              {
                status: "BOOKED",
                label: "Booked",
                color: "bg-purple-100 text-purple-700 hover:bg-purple-200",
              },
            ].map(({ status, label, color }) => (
              <button
                key={status}
                onClick={() => void updateLeadStatus(status)}
                disabled={lead.status === status}
                className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors disabled:opacity-40 ${
                  lead.status === status ? `${color} ring-1 ring-offset-1` : color
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {callLogs.length > 0 ? (
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Call History
            </h3>
            <div className="space-y-3">
              {callLogs.map((call) => (
                <div
                  key={call.id}
                  className="space-y-1 rounded-lg bg-accent/50 p-2.5 text-sm"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Phone className="h-3 w-3" />
                      <span className="font-medium capitalize">
                        {call.status.toLowerCase().replace("_", " ")}
                      </span>
                    </div>
                    <span className="text-[10px] text-muted-foreground">
                      {timeAgo(call.createdAt)}
                    </span>
                  </div>
                  {call.outcome ? (
                    <p
                      className={`text-xs font-medium ${
                        outcomeColors[call.outcome] || "text-gray-500"
                      }`}
                    >
                      {call.outcome}
                    </p>
                  ) : null}
                  {call.duration ? (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      <span>
                        {Math.floor(call.duration / 60)}m {call.duration % 60}s
                      </span>
                    </div>
                  ) : null}
                  {call.summary ? (
                    <p className="line-clamp-3 text-xs text-muted-foreground">
                      {call.summary}
                    </p>
                  ) : null}
                  {call.transcript ? (
                    <div className="mt-1">
                      <button
                        onClick={() =>
                          setExpandedTranscript(
                            expandedTranscript === call.id ? null : call.id
                          )
                        }
                        className="flex items-center gap-1 text-[10px] text-primary hover:underline"
                      >
                        <FileText className="h-3 w-3" />
                        {expandedTranscript === call.id ? "Hide" : "View"}{" "}
                        Transcript
                        {expandedTranscript === call.id ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )}
                      </button>
                      {expandedTranscript === call.id ? (
                        <div className="mt-1.5 max-h-40 overflow-y-auto whitespace-pre-wrap rounded border bg-background p-2 text-[11px] text-muted-foreground">
                          {call.transcript}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
