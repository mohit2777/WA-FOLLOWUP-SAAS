"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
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
}

interface CallLog {
  id: string;
  status: string;
  duration: number | null;
  summary: string | null;
  outcome: string | null;
  createdAt: string;
  endedAt: string | null;
}

interface ConversationData {
  conversation: {
    id: string;
    channel: string;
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
          <div className="h-10 w-10 rounded-full bg-accent flex items-center justify-center">
            <User className="h-5 w-5 text-muted-foreground" />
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
          <div className="flex items-center gap-1 text-sm">
            <Star className="h-4 w-4 text-yellow-500" />
            <span className="font-medium">{lead.score}</span>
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
                      {isUser ? "Lead" : "AI"}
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
      </div>

      {/* Right sidebar — Lead info & call history */}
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
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
