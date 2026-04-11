"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Phone,
  Mail,
  Building2,
  MessageSquare,
  Calendar,
  PhoneCall,
  GitBranch,
  RefreshCw,
  Loader2,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

interface LeadDetail {
  id: string;
  whatsappPhone: string;
  whatsappName: string | null;
  name: string | null;
  email: string | null;
  company: string | null;
  status: string;
  score: number;
  tags: string[];
  metadata: any;
  createdAt: string;
  conversations: Array<{
    id: string;
    channel: string;
    messages: Array<{
      id: string;
      role: string;
      content: string;
      createdAt: string;
    }>;
  }>;
  bookings: Array<{
    id: string;
    title: string;
    startTime: string;
    endTime: string;
    meetingLink: string | null;
    status: string;
  }>;
  callLogs: Array<{
    id: string;
    status: string;
    duration: number | null;
    summary: string | null;
    outcome: string | null;
    createdAt: string;
  }>;
  sequenceEnrollments: Array<{
    id: string;
    status: string;
    sequence: { id: string; name: string };
    startedAt: string;
  }>;
}

export default function LeadDetailPage() {
  const params = useParams();
  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("conversation");
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    fetch(`/api/leads/${params.id}`)
      .then((r) => r.json())
      .then(setLead)
      .finally(() => setLoading(false));
  }, [params.id]);

  if (loading) {
    return <div className="animate-pulse h-96 bg-card rounded-xl" />;
  }
  if (!lead) return <div>Lead not found</div>;

  async function syncToCrm() {
    if (!lead) return;
    setSyncing(true);
    try {
      const res = await fetch("/api/crm/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId: lead.id }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Lead ${data.action === "UPDATE_LEAD" ? "updated" : "synced"} to CRM`);
      } else {
        toast.error(data.error || "CRM sync failed");
      }
    } catch {
      toast.error("Failed to sync to CRM");
    } finally {
      setSyncing(false);
    }
  }

  const conversation = lead.conversations[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <Link
          href="/dashboard/leads"
          className="mt-1 p-1.5 rounded-lg hover:bg-accent"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">
            {lead.name || lead.whatsappName || "Unknown Lead"}
          </h1>
          <div className="flex flex-wrap items-center gap-3 mt-1">
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <Phone className="h-3.5 w-3.5" />
              {lead.whatsappPhone}
            </div>
            {lead.email && (
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <Mail className="h-3.5 w-3.5" />
                {lead.email}
              </div>
            )}
            {lead.company && (
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <Building2 className="h-3.5 w-3.5" />
                {lead.company}
              </div>
            )}
          </div>
        </div>
        <div className="text-right">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Score:</span>
            <span
              className={`text-2xl font-bold ${
                lead.score >= 70
                  ? "text-green-600"
                  : lead.score >= 40
                  ? "text-yellow-600"
                  : "text-red-600"
              }`}
            >
              {lead.score}
            </span>
          </div>
          <span className="text-xs px-2.5 py-1 rounded-full font-medium bg-primary/10 text-primary">
            {lead.status.replace("_", " ")}
          </span>
          <button
            onClick={syncToCrm}
            disabled={syncing}
            className="mt-2 flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border hover:bg-accent disabled:opacity-50 transition-colors"
          >
            {syncing ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
            Sync to CRM
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b gap-4">
        {[
          { id: "conversation", label: "Conversation", icon: MessageSquare },
          { id: "bookings", label: "Bookings", icon: Calendar },
          { id: "calls", label: "AI Calls", icon: PhoneCall },
          { id: "sequences", label: "Sequences", icon: GitBranch },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-3 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
              activeTab === tab.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === "conversation" && (
        <div className="bg-card border rounded-xl max-h-[600px] overflow-y-auto">
          {!conversation || conversation.messages.length === 0 ? (
            <p className="p-8 text-center text-muted-foreground">
              No messages yet
            </p>
          ) : (
            <div className="p-4 space-y-3">
              {conversation.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${
                    msg.role === "USER" ? "justify-start" : "justify-end"
                  }`}
                >
                  <div
                    className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm ${
                      msg.role === "USER"
                        ? "bg-muted rounded-bl-md"
                        : "bg-primary text-primary-foreground rounded-br-md"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                    <p
                      className={`text-[10px] mt-1 ${
                        msg.role === "USER"
                          ? "text-muted-foreground"
                          : "text-primary-foreground/70"
                      }`}
                    >
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "bookings" && (
        <div className="space-y-3">
          {lead.bookings.length === 0 ? (
            <p className="p-8 text-center text-muted-foreground bg-card border rounded-xl">
              No bookings yet
            </p>
          ) : (
            lead.bookings.map((booking) => (
              <div key={booking.id} className="bg-card border rounded-xl p-4">
                <h3 className="font-medium">{booking.title}</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {new Date(booking.startTime).toLocaleDateString()}{" "}
                  {new Date(booking.startTime).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}{" "}
                  -{" "}
                  {new Date(booking.endTime).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
                <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 mt-2 inline-block">
                  {booking.status}
                </span>
                {booking.meetingLink && (
                  <a
                    href={booking.meetingLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-sm text-primary hover:underline mt-2"
                  >
                    Join meeting →
                  </a>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "calls" && (
        <div className="space-y-3">
          {lead.callLogs.length === 0 ? (
            <p className="p-8 text-center text-muted-foreground bg-card border rounded-xl">
              No AI calls made yet
            </p>
          ) : (
            lead.callLogs.map((call) => (
              <div key={call.id} className="bg-card border rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm">
                    AI Call — {call.status}
                  </span>
                  {call.duration && (
                    <span className="text-xs text-muted-foreground">
                      {Math.floor(call.duration / 60)}m {call.duration % 60}s
                    </span>
                  )}
                </div>
                {call.outcome && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 mt-2 inline-block">
                    {call.outcome}
                  </span>
                )}
                {call.summary && (
                  <p className="text-sm text-muted-foreground mt-2">
                    {call.summary}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "sequences" && (
        <div className="space-y-3">
          {lead.sequenceEnrollments.length === 0 ? (
            <p className="p-8 text-center text-muted-foreground bg-card border rounded-xl">
              Not enrolled in any sequences
            </p>
          ) : (
            lead.sequenceEnrollments.map((enrollment) => (
              <div
                key={enrollment.id}
                className="bg-card border rounded-xl p-4 flex items-center justify-between"
              >
                <div>
                  <Link
                    href={`/dashboard/sequences/${enrollment.sequence.id}`}
                    className="font-medium text-sm hover:text-primary"
                  >
                    {enrollment.sequence.name}
                  </Link>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Started {new Date(enrollment.startedAt).toLocaleDateString()}
                  </p>
                </div>
                <span
                  className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                    enrollment.status === "ACTIVE"
                      ? "bg-green-100 text-green-700"
                      : enrollment.status === "COMPLETED"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-gray-100 text-gray-700"
                  }`}
                >
                  {enrollment.status}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
