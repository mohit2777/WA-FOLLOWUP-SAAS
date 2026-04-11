"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  MessageSquare,
  Search,
  ChevronRight,
  User,
  Clock,
} from "lucide-react";

interface ConversationItem {
  id: string;
  lead: {
    id: string;
    name: string | null;
    phone: string;
    status: string;
    score: number | null;
  };
  lastMessageAt: string | null;
  _count: { messages: number };
  messages: Array<{
    content: string;
    role: string;
    createdAt: string;
  }>;
}

export default function ConversationsPage() {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const fetchConversations = useCallback(async () => {
    const q = search ? `?search=${encodeURIComponent(search)}` : "";
    const res = await fetch(`/api/leads${q}`);
    const data = await res.json();
    // We'll use leads endpoint and show conversations from it
    const leadsWithConvos = data.leads || [];
    const convos: ConversationItem[] = [];
    for (const lead of leadsWithConvos) {
      if (lead.conversations?.length) {
        for (const conv of lead.conversations) {
          convos.push({ ...conv, lead });
        }
      }
    }
    setConversations(convos);
    setLoading(false);
  }, [search]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  function timeAgo(date: string) {
    const diff = Date.now() - new Date(date).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  }

  const statusColor: Record<string, string> = {
    NEW: "bg-blue-100 text-blue-700",
    QUALIFYING: "bg-yellow-100 text-yellow-700",
    INTERESTED: "bg-green-100 text-green-700",
    NOT_INTERESTED: "bg-gray-100 text-gray-500",
    QUALIFIED: "bg-emerald-100 text-emerald-700",
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-20 bg-card rounded-xl animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Conversations</h1>
        <p className="text-sm text-muted-foreground">
          WhatsApp conversations with leads
        </p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search by name or phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 border rounded-xl text-sm bg-background"
        />
      </div>

      {conversations.length === 0 ? (
        <div className="text-center py-16 bg-card rounded-2xl border">
          <MessageSquare className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
          <p className="font-medium">No conversations yet</p>
          <p className="text-sm text-muted-foreground">
            Conversations will appear when leads message your WhatsApp number
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {conversations.map((conv) => {
            const lastMsg = conv.messages?.[0];
            return (
              <Link
                key={conv.id}
                href={`/dashboard/conversations/${conv.id}`}
                className="flex items-center justify-between bg-card border rounded-xl px-4 py-3 hover:bg-accent/50 transition-colors group"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="h-10 w-10 rounded-full bg-accent flex items-center justify-center shrink-0">
                    <User className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm truncate">
                        {conv.lead.name || conv.lead.phone}
                      </p>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                          statusColor[conv.lead.status] || "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {conv.lead.status}
                      </span>
                    </div>
                    {lastMsg && (
                      <p className="text-xs text-muted-foreground truncate">
                        {lastMsg.role === "ASSISTANT" && "Bot: "}
                        {lastMsg.content}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0 ml-3">
                  <div className="text-right">
                    {conv.lastMessageAt && (
                      <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {timeAgo(conv.lastMessageAt)}
                      </p>
                    )}
                    <p className="text-[11px] text-muted-foreground">
                      {conv._count?.messages || 0} msgs
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
