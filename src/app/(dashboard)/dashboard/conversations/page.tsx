"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertTriangle,
  Bot,
  ChevronRight,
  Clock,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  UserCheck,
  Loader2,
} from "lucide-react";
import { readJsonResponse } from "@/lib/http";

interface ConversationItem {
  id: string;
  isAiEnabled: boolean;
  updatedAt: string;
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

interface LeadsApiResponse {
  leads?: Array<any>;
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

const sortOptions = [
  "ALL",
  "QUALIFIED",
  "INTERESTED",
  "NEW",
  "QUALIFYING",
  "NOT_INTERESTED",
  "BOOKED",
];

export default function ConversationsPage() {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [error, setError] = useState("");
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const fetchConversations = useCallback(
    async ({ background = false }: { background?: boolean } = {}) => {
      if (background) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError("");

      try {
        const q = search ? `?search=${encodeURIComponent(search)}` : "";
        const res = await fetch(`/api/leads${q}`);
        const data = await readJsonResponse<LeadsApiResponse>(
          res,
          "Failed to load conversations"
        );

        const leadsWithConversations = data.leads || [];
        const nextConversations: ConversationItem[] = [];

        for (const lead of leadsWithConversations) {
          if (!lead.conversations?.length) {
            continue;
          }

          for (const conversation of lead.conversations) {
            const lastMessage = conversation.messages?.[0];
            nextConversations.push({
              ...conversation,
              lead: {
                id: lead.id,
                name: lead.name,
                whatsappName: lead.whatsappName,
                phone: lead.whatsappPhone,
                status: lead.status,
                score: lead.score,
                profilePictureUrl: lead.profilePictureUrl || null,
              },
              lastMessageAt: lastMessage?.createdAt || conversation.updatedAt || null,
            });
          }
        }

        nextConversations.sort((a, b) => {
          const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
          const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
          return bTime - aTime;
        });

        setConversations(nextConversations);
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Failed to load conversations"
        );
        setConversations([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [search]
  );

  useEffect(() => {
    void fetchConversations();
  }, [fetchConversations]);

  const filteredConversations = useMemo(
    () =>
      conversations.filter((conversation) => {
        if (
          statusFilter !== "ALL" &&
          conversation.lead.status !== statusFilter
        ) {
          return false;
        }
        return true;
      }),
    [conversations, statusFilter]
  );

  const aiManagedCount = useMemo(
    () => conversations.filter((conversation) => conversation.isAiEnabled).length,
    [conversations]
  );
  const humanManagedCount = conversations.length - aiManagedCount;

  async function toggleHandoff(
    conversationId: string,
    nextIsAiEnabled: boolean
  ) {
    setTogglingId(conversationId);
    try {
      const res = await fetch(`/api/conversations/${conversationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAiEnabled: nextIsAiEnabled }),
      });
      const result = await readJsonResponse<{ isAiEnabled: boolean }>(
        res,
        "Failed to update handoff mode"
      );

      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === conversationId
            ? { ...conversation, isAiEnabled: result.isAiEnabled }
            : conversation
        )
      );

      toast.success(
        nextIsAiEnabled
          ? "AI was re-enabled for this conversation"
          : "Conversation switched to Human Mode"
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to update handoff mode"
      );
    } finally {
      setTogglingId(null);
    }
  }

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
      return name
        .split(" ")
        .map((part) => part[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
    }
    return phone.slice(-2);
  }

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4, 5].map((item) => (
          <div key={item} className="h-24 animate-pulse rounded-xl bg-card" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Inbox</h1>
          <p className="text-sm text-muted-foreground">
            Monitor WhatsApp conversations and hand threads to a human when you
            want to reply manually.
          </p>
        </div>
        <button
          onClick={() => void fetchConversations({ background: true })}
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
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <StatCard
          label="Inbox Threads"
          value={String(conversations.length)}
          detail="Conversations with at least one message."
        />
        <StatCard
          label="AI Managed"
          value={String(aiManagedCount)}
          detail="Threads currently handled by the AI chatbot."
        />
        <StatCard
          label="Human Mode"
          value={String(humanManagedCount)}
          detail="Threads ready for manual replies from your team."
        />
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search by name, phone, email, or company..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="w-full rounded-xl border bg-background py-2.5 pl-10 pr-4 text-sm"
        />
      </div>

      <div className="flex gap-1 overflow-x-auto pb-1">
        {sortOptions.map((status) => (
          <button
            key={status}
            onClick={() => setStatusFilter(status)}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              statusFilter === status
                ? "bg-primary text-primary-foreground"
                : "border bg-card hover:bg-accent"
            }`}
          >
            {status !== "ALL" ? (
              <span
                className={`h-2 w-2 rounded-full ${
                  statusConfig[status]?.dot || "bg-gray-400"
                }`}
              />
            ) : null}
            {status === "ALL" ? "All" : statusConfig[status]?.label || status}
          </button>
        ))}
      </div>

      {error ? (
        <div className="rounded-2xl border bg-card py-16 text-center">
          <AlertTriangle className="mx-auto mb-3 h-12 w-12 text-amber-500" />
          <p className="font-medium">Inbox could not be loaded</p>
          <p className="text-sm text-muted-foreground">{error}</p>
        </div>
      ) : filteredConversations.length === 0 ? (
        <div className="rounded-2xl border bg-card py-16 text-center">
          <MessageSquare className="mx-auto mb-3 h-12 w-12 text-muted-foreground" />
          <p className="font-medium">
            {search || statusFilter !== "ALL"
              ? "No conversations match this filter"
              : "No conversations yet"}
          </p>
          <p className="text-sm text-muted-foreground">
            {search || statusFilter !== "ALL"
              ? "Try clearing the search or switching the status filter."
              : "Threads will appear here when leads message your WhatsApp number."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredConversations.map((conversation) => {
            const lastMessage = conversation.messages?.[0];
            const status = statusConfig[conversation.lead.status] || statusConfig.NEW;
            const displayName =
              conversation.lead.name ||
              conversation.lead.whatsappName ||
              conversation.lead.phone;

            return (
              <div
                key={conversation.id}
                className="rounded-2xl border bg-card px-4 py-4 transition-colors hover:bg-accent/20"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <Link
                    href={`/dashboard/conversations/${conversation.id}`}
                    className="flex min-w-0 flex-1 items-center gap-3 group"
                  >
                    <div className="relative shrink-0">
                      {conversation.lead.profilePictureUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={conversation.lead.profilePictureUrl}
                          alt={displayName}
                          className="h-11 w-11 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-green-400 to-green-600 text-sm font-bold text-white">
                          {getInitials(displayName, conversation.lead.phone)}
                        </div>
                      )}
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white ${status.dot}`}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium group-hover:text-primary">
                          {displayName}
                        </p>
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${status.color}`}
                        >
                          {status.label}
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

                      <div className="mt-0.5 flex items-center gap-1.5">
                        <Phone className="h-3 w-3 text-muted-foreground" />
                        <span className="text-[11px] text-muted-foreground">
                          {conversation.lead.phone}
                        </span>
                      </div>

                      {lastMessage ? (
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {lastMessage.role === "ASSISTANT"
                            ? conversation.isAiEnabled
                              ? "AI: "
                              : "Agent: "
                            : "Lead: "}
                          {lastMessage.content}
                        </p>
                      ) : (
                        <p className="mt-1 text-xs text-muted-foreground">
                          No messages yet.
                        </p>
                      )}
                    </div>
                  </Link>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 lg:justify-end">
                    <div className="text-right">
                      {conversation.lastMessageAt ? (
                        <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {timeAgo(conversation.lastMessageAt)}
                        </p>
                      ) : null}
                      <p className="text-[11px] text-muted-foreground">
                        {conversation._count?.messages || 0} msgs
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        void toggleHandoff(
                          conversation.id,
                          !conversation.isAiEnabled
                        )
                      }
                      disabled={togglingId === conversation.id}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors disabled:opacity-50 ${
                        conversation.isAiEnabled
                          ? "bg-orange-100 text-orange-700 hover:bg-orange-200"
                          : "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                      }`}
                    >
                      {togglingId === conversation.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : conversation.isAiEnabled ? (
                        <UserCheck className="h-3.5 w-3.5" />
                      ) : (
                        <Bot className="h-3.5 w-3.5" />
                      )}
                      {conversation.isAiEnabled ? "Human handoff" : "Re-enable AI"}
                    </button>

                    <Link
                      href={`/dashboard/conversations/${conversation.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-medium hover:bg-accent"
                    >
                      Open
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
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
