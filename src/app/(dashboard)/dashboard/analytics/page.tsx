"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Loader2,
  Users,
  MessageSquare,
  Phone,
  Calendar,
  TrendingUp,
  Target,
  BarChart3,
} from "lucide-react";

interface AnalyticsData {
  period: string;
  overview: {
    totalLeads: number;
    newLeads: number;
    qualifiedLeads: number;
    bookedLeads: number;
    qualificationRate: number;
    bookingRate: number;
    callSuccessRate: number;
  };
  activity: {
    conversations: number;
    messages: number;
    calls: number;
    completedCalls: number;
    bookings: number;
  };
  leadsByStatus: { status: string; count: number }[];
  recentLeads: {
    id: string;
    name: string | null;
    whatsappName: string | null;
    status: string;
    score: number;
    createdAt: string;
  }[];
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("30d");

  useEffect(() => {
    fetchAnalytics();
  }, [period]);

  async function fetchAnalytics() {
    setLoading(true);
    try {
      const res = await fetch(`/api/analytics?period=${period}`);
      if (!res.ok) throw new Error();
      setData(await res.json());
    } catch {
      toast.error("Failed to load analytics");
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!data) return null;

  const STATUS_COLORS: Record<string, string> = {
    NEW: "bg-blue-500",
    CONTACTED: "bg-yellow-500",
    QUALIFIED: "bg-green-500",
    NOT_QUALIFIED: "bg-gray-400",
    INTERESTED: "bg-purple-500",
    NOT_INTERESTED: "bg-red-400",
    BOOKED: "bg-emerald-500",
    CONVERTED: "bg-teal-500",
    LOST: "bg-gray-300",
  };

  const totalStatusCount = data.leadsByStatus.reduce((a, b) => a + b.count, 0);

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
          <p className="text-gray-500 mt-1">Track your lead conversion performance</p>
        </div>
        <div className="flex items-center gap-2 bg-gray-100 rounded-lg p-1">
          {["7d", "30d", "90d"].map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                period === p ? "bg-white shadow-sm font-medium" : "text-gray-600 hover:text-black"
              }`}
            >
              {p === "7d" ? "7 Days" : p === "30d" ? "30 Days" : "90 Days"}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Leads", value: data.overview.totalLeads, icon: Users, sub: `+${data.overview.newLeads} new` },
          { label: "Qualified", value: data.overview.qualifiedLeads, icon: Target, sub: `${data.overview.qualificationRate}% rate` },
          { label: "Booked", value: data.overview.bookedLeads, icon: Calendar, sub: `${data.overview.bookingRate}% conversion` },
          { label: "Calls Made", value: data.activity.calls, icon: Phone, sub: `${data.overview.callSuccessRate}% success` },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white rounded-xl border p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-gray-500">{kpi.label}</span>
              <kpi.icon className="w-4 h-4 text-gray-400" />
            </div>
            <div className="text-3xl font-bold">{kpi.value}</div>
            <div className="text-xs text-gray-500 mt-1">{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* Activity + Lead Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Activity Summary */}
        <div className="bg-white rounded-xl border p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <BarChart3 className="w-5 h-5" />
            Activity Summary
          </h3>
          <div className="space-y-4">
            {[
              { label: "Conversations", value: data.activity.conversations, icon: MessageSquare },
              { label: "Messages", value: data.activity.messages, icon: MessageSquare },
              { label: "AI Calls", value: data.activity.calls, icon: Phone },
              { label: "Bookings", value: data.activity.bookings, icon: Calendar },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between py-2 border-b last:border-0">
                <div className="flex items-center gap-2">
                  <item.icon className="w-4 h-4 text-gray-400" />
                  <span className="text-sm text-gray-600">{item.label}</span>
                </div>
                <span className="text-sm font-semibold">{item.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Lead Status Distribution */}
        <div className="bg-white rounded-xl border p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            Lead Distribution
          </h3>
          <div className="space-y-3">
            {data.leadsByStatus
              .sort((a, b) => b.count - a.count)
              .map((status) => (
                <div key={status.status}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="text-gray-600">{status.status.replace(/_/g, " ")}</span>
                    <span className="font-medium">{status.count}</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full ${STATUS_COLORS[status.status] || "bg-gray-400"}`}
                      style={{ width: `${totalStatusCount ? (status.count / totalStatusCount) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* Recent Leads */}
      <div className="bg-white rounded-xl border p-6">
        <h3 className="text-lg font-semibold mb-4">Recent Leads</h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left text-xs text-gray-500 uppercase tracking-wider border-b">
                <th className="pb-3 font-medium">Name</th>
                <th className="pb-3 font-medium">Status</th>
                <th className="pb-3 font-medium">Score</th>
                <th className="pb-3 font-medium">Created</th>
              </tr>
            </thead>
            <tbody>
              {data.recentLeads.map((lead) => (
                <tr key={lead.id} className="border-b last:border-0">
                  <td className="py-3 text-sm font-medium">{lead.name || lead.whatsappName || "Unknown"}</td>
                  <td className="py-3">
                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                      lead.status === "BOOKED" ? "bg-green-100 text-green-700" :
                      lead.status === "QUALIFIED" ? "bg-blue-100 text-blue-700" :
                      lead.status === "NEW" ? "bg-gray-100 text-gray-700" :
                      "bg-yellow-100 text-yellow-700"
                    }`}>
                      {lead.status}
                    </span>
                  </td>
                  <td className="py-3 text-sm">{lead.score || 0}</td>
                  <td className="py-3 text-sm text-gray-500">{new Date(lead.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
