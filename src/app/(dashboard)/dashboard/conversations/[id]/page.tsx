"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  User,
  Bot,
  Phone,
  Clock,
  Star,
  Building,
  Mail,
  Tag,
  UserCheck,
  Shield,
  Send,
  ChevronDown,
  ChevronUp,
  FileText,
} from "lucide-react";

interface Message {
  id: string;
  role: "USER" | "ASSISTANT" | "SYSTEM";
  content: string;
  createdAt: string;
  metadata?: any;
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
    lead: Lead;
    messages: Message[];
  };
  callLogs: CallLog[];
}

export default function ConversationThreadPage() {
  const params = useParams();
  const conversationId = params.id as string;
  const [data, setData] = useState<ConversationData | null>(null);
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [messageInput, setMessageInput] = useState("");
  const [sending, setSending] = useState(false);
  const [expandedTranscript, setExpandedTranscript] = useState<string | null>(null);

  const fetchConversation = useCallback(async () => {
    const res = await fetch(`/api/conversations/${conversationId}`);
    if (res.ok) {
      const json = await res.json();
      setData(json);
    }
    setLoading(false);
  }, [conversationId]);

  useEffect(() => {
    fetchConversation();
    // Poll for new messages every 5 seconds
    const interval = setInterval(fetchConversation, 5000);
    return () => clearInterval(interval);
  }, [fetchConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [data?.conversation.messages.length]);

  async function toggleHandover() {
    if (!data) return;
    const newVal = !data.conversation.isAiEnabled;
    try {
      const res = await fetch(`/api/conversations/${conversationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAiEnabled: newVal }),
      });
      if (res.ok) {
        setData((prev) => prev ? {
          ...prev,
          conversation: { ...prev.conversation, isAiEnabled: newVal },
        } : prev);
        toast.success(newVal ? "AI chatbot re-enabled" : "Switched to human agent");
      }
    } catch {
      toast.error("Failed to toggle handover");
    }
  }

  async function sendMessage() {
    if (!messageInput.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/conversations/${conversationId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: messageInput.trim() }),
      });
      if (res.ok) {
        setMessageInput("");
        fetchConversation();
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to send");
      }
    } catch {
      toast.error("Failed to send message");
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
      if (res.ok) {
        setData((prev) => prev ? {
          ...prev,
          conversation: {
            ...prev.conversation,
            lead: { ...prev.conversation.lead, status },
          },
        } : prev);
        toast.success(`Lead marked as ${status}`);
      }
    } catch {
      toast.error("Failed to update status");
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

  const statusColors: Record<string, string> = {
    NEW: "bg-blue-100 text-blue-700",
    QUALIFYING: "bg-yellow-100 text-yellow-700",
    INTERESTED: "bg-green-100 text-green-700",
    NOT_INTERESTED: "bg-gray-100 text-gray-500",
    QUALIFIED: "bg-emerald-100 text-emerald-700",
    BOOKED: "bg-purple-100 text-purple-700",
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
      <div className="flex items-center justify-center h-[60vh]">
        <div className="h-8 w-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground">Conversation not found</p>
        <Link
          href="/dashboard/conversations"
          className="text-primary text-sm mt-2 inline-block"
        >
          Back to conversations
        </Link>
      </div>
    );
  }

  const { conversation, callLogs } = data;
  const lead = conversation.lead;

  return (
    <div className="flex h-[calc(100vh-4rem)] gap-4">
      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="flex items-center gap-3 pb-4 border-b">
          <Link
            href="/dashboard/conversations"
            className="p-1.5 rounded-lg hover:bg-accent transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="h-10 w-10 rounded-full overflow-hidden bg-accent flex items-center justify-center shrink-0">
            {lead.profilePictureUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={lead.profilePictureUrl} alt={lead.name || lead.whatsappName || "Lead"} className="h-10 w-10 rounded-full object-cover" />
            ) : (
              <User className="h-5 w-5 text-muted-foreground" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-semibold truncate">
                {lead.name || lead.whatsappName || lead.whatsappPhone}
              </h2>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                  statusColors[lead.status] || "bg-gray-100 text-gray-500"
                }`}
              >
                {lead.status}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">{lead.whatsappPhone}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleHandover}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                conversation.isAiEnabled
                  ? "bg-green-100 text-green-700 hover:bg-green-200"
                  : "bg-orange-100 text-orange-700 hover:bg-orange-200"
              }`}
            >
              {conversation.isAiEnabled ? (
                <>
                  <Bot className="h-3.5 w-3.5" /> AI Active
                </>
              ) : (
                <>
                  <UserCheck className="h-3.5 w-3.5" /> Human Mode
                </>
              )}
            </button>
            <div className="flex items-center gap-1 text-sm">
              <Star className="h-4 w-4 text-yellow-500" />
              <span className="font-medium">{lead.score}</span>
            </div>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto py-4 space-y-3">
          {conversation.messages.map((msg) => {
            const isUser = msg.role === "USER";
            const isSystem = msg.role === "SYSTEM";

            if (isSystem) {
              return (
                <div key={msg.id} className="flex justify-center">
                  <span className="text-[11px] text-muted-foreground bg-accent px-3 py-1 rounded-full">
                    {msg.content}
                  </span>
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className={`flex ${isUser ? "justify-start" : "justify-end"}`}
              >
                <div
                  className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                    isUser
                      ? "bg-accent text-foreground rounded-bl-md"
                      : "bg-primary text-primary-foreground rounded-br-md"
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-0.5">
                    {isUser ? (
                      <User className="h-3 w-3 opacity-60" />
                    ) : (
                      <Bot className="h-3 w-3 opacity-60" />
                    )}
                    <span className="text-[10px] opacity-60">
                      {isUser ? "Lead" : msg.metadata?.source === "human_agent" ? "Agent" : "AI"}
                    </span>
                  </div>
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                  <p
                    className={`text-[10px] mt-1 ${
                      isUser ? "text-muted-foreground/60" : "opacity-50"
                    }`}
                  >
                    {formatTime(msg.createdAt)}
                  </p>
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Message input bar */}
        <div className="border-t pt-3 pb-1">
          <div className="flex gap-2">
            <input
              type="text"
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
              placeholder={conversation.isAiEnabled ? "AI is handling this conversation..." : "Type a message..."}
              disabled={conversation.isAiEnabled}
              className="flex-1 px-3 py-2 border rounded-xl text-sm bg-background disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <button
              onClick={sendMessage}
              disabled={sending || !messageInput.trim() || conversation.isAiEnabled}
              className="flex items-center gap-1.5 bg-primary text-primary-foreground px-4 py-2 rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
          {conversation.isAiEnabled && (
            <p className="text-[10px] text-muted-foreground mt-1">
              Switch to Human Mode to send messages manually
            </p>
          )}
        </div>
      </div>

      {/* Right sidebar — Lead info, qualification & call history */}
      <div className="w-72 border-l pl-4 space-y-5 overflow-y-auto hidden lg:block">
        <div>
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
            Lead Info
          </h3>
          <div className="space-y-2.5 text-sm">
            {lead.company && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Building className="h-3.5 w-3.5" />
                <span>{lead.company}</span>
              </div>
            )}
            {lead.email && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Mail className="h-3.5 w-3.5" />
                <span className="truncate">{lead.email}</span>
              </div>
            )}
            {lead.tags.length > 0 && (
              <div className="flex items-start gap-2 text-muted-foreground">
                <Tag className="h-3.5 w-3.5 mt-0.5" />
                <div className="flex flex-wrap gap-1">
                  {lead.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[11px] bg-accent px-1.5 py-0.5 rounded"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Qualification Actions */}
        <div>
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
            Qualification
          </h3>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { status: "QUALIFIED", label: "Qualified", color: "bg-emerald-100 text-emerald-700 hover:bg-emerald-200" },
              { status: "INTERESTED", label: "Interested", color: "bg-green-100 text-green-700 hover:bg-green-200" },
              { status: "NOT_INTERESTED", label: "Not Interested", color: "bg-red-100 text-red-700 hover:bg-red-200" },
              { status: "BOOKED", label: "Booked", color: "bg-purple-100 text-purple-700 hover:bg-purple-200" },
            ].map(({ status, label, color }) => (
              <button
                key={status}
                onClick={() => updateLeadStatus(status)}
                disabled={lead.status === status}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors disabled:opacity-40 ${
                  lead.status === status ? color + " ring-1 ring-offset-1" : color
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {callLogs.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
              Call History
            </h3>
            <div className="space-y-3">
              {callLogs.map((call) => (
                <div
                  key={call.id}
                  className="bg-accent/50 rounded-lg p-2.5 text-sm space-y-1"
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
                  {call.outcome && (
                    <p
                      className={`text-xs font-medium ${
                        outcomeColors[call.outcome] || "text-gray-500"
                      }`}
                    >
                      {call.outcome}
                    </p>
                  )}
                  {call.duration && (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      <span>
                        {Math.floor(call.duration / 60)}m {call.duration % 60}s
                      </span>
                    </div>
                  )}
                  {call.summary && (
                    <p className="text-xs text-muted-foreground line-clamp-3">
                      {call.summary}
                    </p>
                  )}
                  {call.transcript && (
                    <div className="mt-1">
                      <button
                        onClick={() => setExpandedTranscript(expandedTranscript === call.id ? null : call.id)}
                        className="flex items-center gap-1 text-[10px] text-primary hover:underline"
                      >
                        <FileText className="h-3 w-3" />
                        {expandedTranscript === call.id ? "Hide" : "View"} Transcript
                        {expandedTranscript === call.id ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )}
                      </button>
                      {expandedTranscript === call.id && (
                        <div className="mt-1.5 bg-background rounded p-2 text-[11px] text-muted-foreground max-h-40 overflow-y-auto whitespace-pre-wrap border">
                          {call.transcript}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
