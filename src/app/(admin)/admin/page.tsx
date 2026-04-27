"use client";

import { useEffect, useState } from "react";
import {
  Users,
  MessageSquare,
  Phone,
  Target,
  GitBranch,
  Wifi,
  PhoneCall,
  TrendingUp,
  Activity,
  DollarSign,
} from "lucide-react";

interface Metrics {
  totalWorkspaces: number;
  totalLeads: number;
  totalConversations: number;
  totalMessages: number;
  totalCalls: number;
  totalSequences: number;
  totalKBDocs: number;
  activeWhatsApp: number;
  activeVapi: number;
  recentLeads: number;
  recentMessages: number;
}

interface Expenditure {
  thisMonth: {
    whatsapp: number;
    calls: number;
    ai: number;
    total: number;
  };
  lastMonth: {
    whatsapp: number;
    calls: number;
    ai: number;
    total: number;
  };
  allTime: {
    totalMessages: number;
    totalCalls: number;
    estimatedTotal: number;
  };
}

export default function AdminDashboard() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [expenditure, setExpenditure] = useState<Expenditure | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/metrics").then((r) => r.json()),
      fetch("/api/admin/expenditure").then((r) => r.json()),
    ])
      .then(([metricsData, expenditureData]) => {
        setMetrics(metricsData.metrics);
        setExpenditure(expenditureData.expenditure);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500" />
      </div>
    );
  }

  const statCards = metrics
    ? [
        { label: "Total Clients", value: metrics.totalWorkspaces, icon: Users, color: "text-blue-400" },
        { label: "Total Leads", value: metrics.totalLeads, icon: Target, color: "text-green-400" },
        { label: "Total Messages", value: metrics.totalMessages, icon: MessageSquare, color: "text-purple-400" },
        { label: "Total Calls", value: metrics.totalCalls, icon: Phone, color: "text-orange-400" },
        { label: "Active Sequences", value: metrics.totalSequences, icon: GitBranch, color: "text-cyan-400" },
        { label: "Active WhatsApp", value: metrics.activeWhatsApp, icon: Wifi, color: "text-emerald-400" },
        { label: "Active Vapi", value: metrics.activeVapi, icon: PhoneCall, color: "text-amber-400" },
        { label: "KB Documents", value: metrics.totalKBDocs, icon: Activity, color: "text-pink-400" },
      ]
    : [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Admin Overview</h1>
        <p className="text-gray-400 mt-1">
          Manage all client workspaces and monitor platform usage
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="bg-gray-900 border border-gray-800 rounded-xl p-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-400">{card.label}</p>
                <p className="text-2xl font-bold text-white mt-1">
                  {card.value.toLocaleString()}
                </p>
              </div>
              <div className={`p-3 rounded-lg bg-gray-800 ${card.color}`}>
                <card.icon className="h-5 w-5" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Activity & Expenditure Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Activity */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="h-5 w-5 text-green-400" />
            <h2 className="text-lg font-semibold text-white">Last 7 Days</h2>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-gray-400">New Leads</span>
              <span className="text-white font-semibold">
                {metrics?.recentLeads.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-400">Messages Sent</span>
              <span className="text-white font-semibold">
                {metrics?.recentMessages.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-gray-800">
            <h3 className="text-sm font-medium text-gray-400 mb-3">
              Platform Snapshot
            </h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-300">Conversations</span>
                <span className="text-sm font-medium text-white bg-gray-800 px-2 py-0.5 rounded">
                  {metrics?.totalConversations.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-300">WhatsApp Connected</span>
                <span className="text-sm font-medium text-white bg-gray-800 px-2 py-0.5 rounded">
                  {metrics?.activeWhatsApp.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-300">Vapi Connected</span>
                <span className="text-sm font-medium text-white bg-gray-800 px-2 py-0.5 rounded">
                  {metrics?.activeVapi.toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Expenditure Summary */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <DollarSign className="h-5 w-5 text-red-400" />
            <h2 className="text-lg font-semibold text-white">
              Expenditure (Estimated)
            </h2>
          </div>

          {expenditure && (
            <div className="space-y-6">
              {/* This Month */}
              <div>
                <h3 className="text-sm font-medium text-gray-400 mb-3">
                  This Month
                </h3>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-300">WhatsApp Messages</span>
                    <span className="text-white font-medium">
                      ${expenditure.thisMonth.whatsapp.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-300">AI Calls (Vapi)</span>
                    <span className="text-white font-medium">
                      ${expenditure.thisMonth.calls.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-300">AI Processing</span>
                    <span className="text-white font-medium">
                      ${expenditure.thisMonth.ai.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-gray-800">
                    <span className="text-white font-semibold">Total</span>
                    <span className="text-red-400 font-bold text-lg">
                      ${expenditure.thisMonth.total.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Last Month */}
              <div>
                <h3 className="text-sm font-medium text-gray-400 mb-3">
                  Last Month
                </h3>
                <div className="flex justify-between">
                  <span className="text-gray-300">Total</span>
                  <span className="text-white font-medium">
                    ${expenditure.lastMonth.total.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* All Time */}
              <div className="pt-4 border-t border-gray-800">
                <div className="flex justify-between">
                  <span className="text-gray-400">All-Time Estimated</span>
                  <span className="text-white font-bold">
                    ${expenditure.allTime.estimatedTotal.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
