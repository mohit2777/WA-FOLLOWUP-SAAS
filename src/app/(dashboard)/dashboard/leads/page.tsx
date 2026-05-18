"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, Filter, Phone, Mail, Building2 } from "lucide-react";
import { readJsonResponse } from "@/lib/http";
import LeadProfileSummary from "@/components/real-estate/lead-profile-summary";

interface Lead {
  id: string;
  whatsappPhone: string;
  whatsappName: string | null;
  name: string | null;
  email: string | null;
  company: string | null;
  status: string;
  score: number;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  profilePictureUrl: string | null;
  _count: { conversations: number; bookings: number };
}

interface LeadsResponse {
  leads: Lead[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

function getInitials(name: string | null, whatsappName: string | null, phone: string): string {
  const display = name || whatsappName;
  if (display) {
    return display.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
  }
  return phone.slice(-2);
}

const statusColors: Record<string, string> = {
  NEW: "bg-gray-100 text-gray-700",
  QUALIFYING: "bg-blue-100 text-blue-700",
  QUALIFIED: "bg-green-100 text-green-700",
  INTERESTED: "bg-yellow-100 text-yellow-700",
  NOT_INTERESTED: "bg-red-100 text-red-700",
  BOOKED: "bg-purple-100 text-purple-700",
  CONVERTED: "bg-emerald-100 text-emerald-700",
  LOST: "bg-gray-100 text-gray-500",
};

const statuses = [
  "ALL",
  "NEW",
  "QUALIFYING",
  "QUALIFIED",
  "INTERESTED",
  "NOT_INTERESTED",
  "BOOKED",
  "CONVERTED",
];

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: String(page), limit: "20" });
    if (filter !== "ALL") params.set("status", filter);

    fetch(`/api/leads?${params}`)
      .then((response) =>
        readJsonResponse<LeadsResponse>(response, "Failed to load leads")
      )
      .then((data) => {
        setLeads(data.leads);
        setTotalPages(data.pagination.pages);
      })
      .catch((loadError) => {
        setLeads([]);
        setError(
          loadError instanceof Error ? loadError.message : "Failed to load leads"
        );
      })
      .finally(() => setLoading(false));
  }, [filter, page]);

  const filteredLeads = search
    ? leads.filter(
        (l) =>
          l.name?.toLowerCase().includes(search.toLowerCase()) ||
          l.whatsappName?.toLowerCase().includes(search.toLowerCase()) ||
          l.whatsappPhone.includes(search) ||
          l.email?.toLowerCase().includes(search.toLowerCase())
      )
    : leads;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Leads</h1>
        <p className="text-muted-foreground">
          Manage and track all your WhatsApp leads
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search leads..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary text-sm"
          />
        </div>
        <div className="flex gap-1 overflow-x-auto pb-1">
          {statuses.map((status) => (
            <button
              key={status}
              onClick={() => {
                setFilter(status);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                filter === status
                  ? "bg-primary text-primary-foreground"
                  : "bg-card border hover:bg-accent"
              }`}
            >
              {status.replace("_", " ")}
            </button>
          ))}
        </div>
      </div>

      {/* Leads table */}
      <div className="bg-card border rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-muted-foreground">Loading...</div>
        ) : error ? (
          <div className="p-8 text-center text-muted-foreground">
            {error}
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            No leads found. Leads will appear here when they message your WhatsApp number.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">
                    Lead
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">
                    Contact
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">
                    Requirement
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">
                    Score
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">
                    Status
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">
                    Activity
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">
                    Date
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredLeads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/leads/${lead.id}`}
                        className="flex items-center gap-3 group/lead"
                      >
                        <div className="relative shrink-0">
                          {lead.profilePictureUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={lead.profilePictureUrl}
                              alt={lead.name || lead.whatsappName || "Lead"}
                              className="h-9 w-9 rounded-full object-cover"
                            />
                          ) : (
                            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center text-white text-xs font-bold">
                              {getInitials(lead.name, lead.whatsappName, lead.whatsappPhone)}
                            </div>
                          )}
                          <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                            (statusColors[lead.status] || statusColors.NEW).includes("green") ? "bg-green-500" :
                            (statusColors[lead.status] || statusColors.NEW).includes("blue") ? "bg-blue-500" :
                            (statusColors[lead.status] || statusColors.NEW).includes("purple") ? "bg-purple-500" :
                            (statusColors[lead.status] || statusColors.NEW).includes("yellow") ? "bg-yellow-500" :
                            (statusColors[lead.status] || statusColors.NEW).includes("red") ? "bg-red-500" :
                            (statusColors[lead.status] || statusColors.NEW).includes("emerald") ? "bg-emerald-500" :
                            "bg-gray-400"
                          }`} />
                        </div>
                        <div>
                          <p className="font-medium text-sm group-hover/lead:text-primary">
                            {lead.name || lead.whatsappName || "Unknown"}
                          </p>
                          {lead.company && (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                              <Building2 className="h-3 w-3" />
                              {lead.company}
                            </div>
                          )}
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <LeadProfileSummary
                        metadata={lead.metadata}
                        score={lead.score}
                        compact
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Phone className="h-3 w-3" />
                        {lead.whatsappPhone}
                      </div>
                      {lead.email && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                          <Mail className="h-3 w-3" />
                          {lead.email}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-12 h-2 bg-muted rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              lead.score >= 70
                                ? "bg-green-500"
                                : lead.score >= 40
                                ? "bg-yellow-500"
                                : "bg-red-500"
                            }`}
                            style={{ width: `${lead.score}%` }}
                          />
                        </div>
                        <span className="text-xs font-medium">{lead.score}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                          statusColors[lead.status] || statusColors.NEW
                        }`}
                      >
                        {lead.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {lead._count.conversations} chats · {lead._count.bookings} bookings
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(lead.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-3 py-1.5 border rounded-lg text-sm disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="px-3 py-1.5 border rounded-lg text-sm disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
