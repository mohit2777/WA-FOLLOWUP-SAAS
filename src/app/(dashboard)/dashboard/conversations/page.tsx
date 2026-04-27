"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  MessageSquare,
  Search,
  ChevronRight,
  Clock,
  Phone,
} from "lucide-react";

interface ConversationItem {
  id: string;
  lead: {
    id: string;
    name: string | null;
    whatsappName: string | null;
    phone: string;
    status: string;
    score: number | null;
    profilePictureUrl: string | null;
  };
  lastMessageAt: string | null;
  _count: { messages: number };
  messages: Array<{
    content: string;
    role: string;
    createdAt: string;
  }>;
}

const statusConfig: Record<string, { color: string; dot: string; label: string }> = {
  NEW: { color: "bg-blue-100 text-blue-700", dot: "bg-blue-500", label: "New" },
  QUALIFYING: { color: "bg-yellow-100 text-yellow-700", dot: "bg-yellow-500", label: "Qualifying" },
  QUALIFIED: { color: "bg-emerald-100 text-emerald-700", dot: "bg-emerald-500", label: "Qualified" },
  INTERESTED: { color: "bg-green-100 text-green-700", dot: "bg-green-500", label: "Interested" },
  NOT_INTERESTED: { color: "bg-gray-100 text-gray-500", dot: "bg-gray-400", label: "Not Interested" },
  BOOKED: { color: "bg-purple-100 text-purple-700", dot: "bg-purple-500", label: "Booked" },
  CONVERTED: { color: "bg-emerald-100 text-emerald-800", dot: "bg-emerald-600", label: "Converted" },
  LOST: { color: "bg-red-100 text-red-600", dot: "bg-red-400", label: "Lost" },
};

const sortOptions = ["ALL", "QUALIFIED", "INTERESTED", "NEW", "QUALIFYING", "NOT_INTERESTED", "BOOKED"];

export default function ConversationsPage() {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const fetchConversations = useCallback(async () => {
    const q = search ? `?search=${encodeURIComponent(search)}` : "";
    const res = await fetch(`/api/leads${q}`);
    const data = await res.json();
    const leadsWithConvos = data.leads || [];
    const convos: ConversationItem[] = [];
    for (const lead of leadsWithConvos) {
      if (lead.conversations?.length) {
        for (const conv of lead.conversations) {
          const lastMessage = conv.messages?.[0];
          convos.push({
            ...conv,
            lead: { ...lead, whatsappName: lead.whatsappName, profilePictureUrl: lead.profilePictureUrl || null },
            lastMessageAt: lastMessage?.createdAt || conv.updatedAt || null,
          });
        }
      }
    }
    setConversations(convos);
    setLoading(false);
  }, [search]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  const filteredConversations = conversations.filter((conv) => {
    if (statusFilter !== "ALL" && conv.lead.status !== statusFilter) return false;
    return true;
  });

  function timeAgo(date: string) {
    const diff = Date.now() - new Date(date).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  }

  function getInitials(name: string | null, phone: string): string {
    if (name) {
      return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
    }
    return phone.slice(-2);
  }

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

      {/* Quick sort buttons */}
      <div className="flex gap-1 overflow-x-auto pb-1">
        {sortOptions.map((status) => (
          <button
            key={status}
            onClick={() => setStatusFilter(status)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              statusFilter === status
                ? "bg-primary text-primary-foreground"
                : "bg-card border hover:bg-accent"
            }`}
          >
            {status !== "ALL" && (
              <span className={`w-2 h-2 rounded-full ${statusConfig[status]?.dot || "bg-gray-400"}`} />
            )}
            {status === "ALL" ? "All" : statusConfig[status]?.label || status}
          </button>
        ))}
      </div>

      {filteredConversations.length === 0 ? (
        <div className="text-center py-16 bg-card rounded-2xl border">
          <MessageSquare className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
          <p className="font-medium">No conversations yet</p>
          <p className="text-sm text-muted-foreground">
            Conversations will appear when leads message your WhatsApp number
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredConversations.map((conv) => {
            const lastMsg = conv.messages?.[0];
            const sc = statusConfig[conv.lead.status] || statusConfig.NEW;
            const displayName = conv.lead.name || (conv.lead as any).whatsappName || conv.lead.phone;
            return (
              <Link
                key={conv.id}
                href={`/dashboard/conversations/${conv.id}`}
                className="flex items-center justify-between bg-card border rounded-xl px-4 py-3 hover:bg-accent/50 transition-colors group"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  {/* Avatar with status dot */}
                    <div className="relative shrink-0">
                      {conv.lead.profilePictureUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={conv.lead.profilePictureUrl}
                          alt={conv.lead.name || (conv.lead as any).whatsappName || "Lead"}
                        className="h-10 w-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center text-white text-sm font-bold">
                        {getInitials(conv.lead.name || (conv.lead as any).whatsappName, conv.lead.phone)}
                      </div>
                    )}
                    <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${sc.dot}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm truncate">
                        {displayName}
                      </p>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${sc.color}`}
                      >
                        {sc.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <Phone className="h-3 w-3 text-muted-foreground" />
                      <span className="text-[11px] text-muted-foreground">{conv.lead.phone}</span>
                    </div>
                    {lastMsg && (
                      <p className="text-xs text-muted-foreground truncate mt-0.5">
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
