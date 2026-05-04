"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Users,
  UserCheck,
  CalendarCheck,
  TrendingUp,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { readJsonResponse } from "@/lib/http";
import { LiveActivityCard } from "@/components/dashboard/live-activity-card";

interface DashboardData {
  stats: {
    totalLeads: number;
    qualifiedLeads: number;
    bookedLeads: number;
    activeSequences: number;
    conversionRate: number;
  };
  recentLeads: Array<{
    id: string;
    name: string | null;
    whatsappName: string | null;
    status: string;
    score: number;
    createdAt: string;
  }>;
  upcomingBookings: Array<{
    id: string;
    title: string;
    startTime: string;
    meetingLink: string | null;
    lead: { name: string | null; whatsappName: string | null };
  }>;
  statusDistribution: Array<{ status: string; count: number }>;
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

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/dashboard");
      const result = await readJsonResponse<DashboardData>(
        response,
        "Failed to load dashboard"
      );
      setData(result);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Failed to load dashboard"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 bg-card border rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground">
            Overview of your lead qualification pipeline
          </p>
        </div>
        <div className="rounded-2xl border bg-card p-8 text-center">
          <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
          <p className="font-medium">Dashboard data could not be loaded</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          <button
            onClick={() => void loadDashboard()}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent"
          >
            <RefreshCw className="h-4 w-4" />
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const statCards = [
    {
      label: "Total Leads",
      value: data.stats.totalLeads,
      icon: Users,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      label: "Qualified",
      value: data.stats.qualifiedLeads,
      icon: UserCheck,
      color: "text-green-600",
      bg: "bg-green-50",
    },
    {
      label: "Booked",
      value: data.stats.bookedLeads,
      icon: CalendarCheck,
      color: "text-purple-600",
      bg: "bg-purple-50",
    },
    {
      label: "Conversion Rate",
      value: `${data.stats.conversionRate}%`,
      icon: TrendingUp,
      color: "text-orange-600",
      bg: "bg-orange-50",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">
          Overview of your lead qualification pipeline
        </p>
        </div>
        <button
          onClick={() => void loadDashboard()}
          className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="bg-card border rounded-xl p-5 flex items-start justify-between"
          >
            <div>
              <p className="text-sm text-muted-foreground">{card.label}</p>
              <p className="text-3xl font-bold mt-1">{card.value}</p>
            </div>
            <div className={`${card.bg} p-2.5 rounded-lg`}>
              <card.icon className={`h-5 w-5 ${card.color}`} />
            </div>
          </div>
        ))}
      </div>

      <LiveActivityCard />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent leads */}
        <div className="bg-card border rounded-xl">
          <div className="flex items-center justify-between p-5 border-b">
            <h2 className="font-semibold">Recent Leads</h2>
            <Link
              href="/dashboard/leads"
              className="text-sm text-primary hover:underline flex items-center gap-1"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y">
            {data.recentLeads.length === 0 ? (
              <p className="p-5 text-sm text-muted-foreground">
                No leads yet. Connect WhatsApp to start receiving leads.
              </p>
            ) : (
              data.recentLeads.map((lead) => (
                <Link
                  key={lead.id}
                  href={`/dashboard/leads/${lead.id}`}
                  className="flex items-center justify-between p-4 hover:bg-muted/50 transition-colors"
                >
                  <div>
                    <p className="font-medium text-sm">
                      {lead.name || lead.whatsappName || "Unknown"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Score: {lead.score}/100
                    </p>
                  </div>
                  <span
                    className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                      statusColors[lead.status] || statusColors.NEW
                    }`}
                  >
                    {lead.status}
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Upcoming bookings */}
        <div className="bg-card border rounded-xl">
          <div className="flex items-center justify-between p-5 border-b">
            <h2 className="font-semibold">Upcoming Bookings</h2>
            <Link
              href="/dashboard/bookings"
              className="text-sm text-primary hover:underline flex items-center gap-1"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y">
            {data.upcomingBookings.length === 0 ? (
              <p className="p-5 text-sm text-muted-foreground">
                No upcoming bookings. Qualified leads will be booked automatically.
              </p>
            ) : (
              data.upcomingBookings.map((booking) => (
                <div key={booking.id} className="p-4">
                  <p className="font-medium text-sm">{booking.title}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {new Date(booking.startTime).toLocaleDateString()}{" "}
                    {new Date(booking.startTime).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                  {booking.meetingLink && (
                    <a
                      href={booking.meetingLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-primary hover:underline mt-1 inline-block"
                    >
                      Join meeting
                    </a>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Pipeline distribution */}
      {data.statusDistribution.length > 0 && (
        <div className="bg-card border rounded-xl p-5">
          <h2 className="font-semibold mb-4">Lead Pipeline</h2>
          <div className="flex gap-2 h-8 rounded-lg overflow-hidden">
            {data.statusDistribution.map((item) => {
              const total = data.statusDistribution.reduce(
                (sum, s) => sum + s.count,
                0
              );
              const width = (item.count / total) * 100;
              return (
                <div
                  key={item.status}
                  style={{ width: `${Math.max(width, 2)}%` }}
                  className={`${
                    statusColors[item.status]?.split(" ")[0] || "bg-gray-100"
                  } flex items-center justify-center transition-all`}
                  title={`${item.status}: ${item.count}`}
                >
                  {width > 10 && (
                    <span className="text-xs font-medium truncate px-1">
                      {item.count}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-3 mt-3">
            {data.statusDistribution.map((item) => (
              <div key={item.status} className="flex items-center gap-1.5">
                <div
                  className={`w-2.5 h-2.5 rounded-full ${
                    statusColors[item.status]?.split(" ")[0] || "bg-gray-300"
                  }`}
                />
                <span className="text-xs text-muted-foreground">
                  {item.status} ({item.count})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
