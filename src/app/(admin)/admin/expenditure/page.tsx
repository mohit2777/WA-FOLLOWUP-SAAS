"use client";

import { useEffect, useState } from "react";
import {
  DollarSign,
  MessageSquare,
  Phone,
  Cpu,
  TrendingDown,
  TrendingUp,
  Building2,
} from "lucide-react";

interface WorkspaceExpenditure {
  workspaceId: string;
  workspaceName: string;
  messagesThisMonth: number;
  callsThisMonth: number;
  costs: {
    whatsapp: number;
    calls: number;
    ai: number;
    total: number;
  };
}

interface Expenditure {
  thisMonth: {
    whatsapp: number;
    calls: number;
    ai: number;
    twilioNumbers: number;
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
  perWorkspace: WorkspaceExpenditure[];
  costRates: {
    whatsappPerMsg: number;
    callPerMin: number;
    avgCallDuration: number;
    twilioNumberPerMonth: number;
    aiPer1KTokens: number;
  };
}

export default function ExpenditurePage() {
  const [data, setData] = useState<Expenditure | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/expenditure")
      .then((r) => r.json())
      .then((res) => setData(res.expenditure))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500" />
      </div>
    );
  }

  if (!data) return null;

  const monthChange =
    data.lastMonth.total > 0
      ? ((data.thisMonth.total - data.lastMonth.total) / data.lastMonth.total) *
        100
      : 0;

  const costBreakdown = [
    {
      label: "WhatsApp Messages",
      icon: MessageSquare,
      color: "text-emerald-400",
      bgColor: "bg-emerald-500/10",
      thisMonth: data.thisMonth.whatsapp,
      lastMonth: data.lastMonth.whatsapp,
    },
    {
      label: "AI Calls (Retell)",
      icon: Phone,
      color: "text-orange-400",
      bgColor: "bg-orange-500/10",
      thisMonth: data.thisMonth.calls,
      lastMonth: data.lastMonth.calls,
    },
    {
      label: "AI Processing",
      icon: Cpu,
      color: "text-purple-400",
      bgColor: "bg-purple-500/10",
      thisMonth: data.thisMonth.ai,
      lastMonth: data.lastMonth.ai,
    },
    {
      label: "Twilio Numbers",
      icon: Phone,
      color: "text-blue-400",
      bgColor: "bg-blue-500/10",
      thisMonth: data.thisMonth.twilioNumbers,
      lastMonth: 0,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Platform Expenditure</h1>
        <p className="text-gray-400 mt-1">
          Estimated costs based on usage across all customer accounts
        </p>
      </div>

      {/* Top Line Numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <p className="text-sm text-gray-400">This Month</p>
          <p className="text-3xl font-bold text-white mt-1">
            ${data.thisMonth.total.toFixed(2)}
          </p>
          {monthChange !== 0 && (
            <div
              className={`flex items-center gap-1 mt-2 text-sm ${
                monthChange > 0 ? "text-red-400" : "text-green-400"
              }`}
            >
              {monthChange > 0 ? (
                <TrendingUp className="h-4 w-4" />
              ) : (
                <TrendingDown className="h-4 w-4" />
              )}
              <span>{Math.abs(monthChange).toFixed(1)}% vs last month</span>
            </div>
          )}
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <p className="text-sm text-gray-400">Last Month</p>
          <p className="text-3xl font-bold text-white mt-1">
            ${data.lastMonth.total.toFixed(2)}
          </p>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <p className="text-sm text-gray-400">All-Time Estimated</p>
          <p className="text-3xl font-bold text-white mt-1">
            ${data.allTime.estimatedTotal.toFixed(2)}
          </p>
          <p className="text-xs text-gray-500 mt-2">
            {data.allTime.totalMessages.toLocaleString()} msgs &middot;{" "}
            {data.allTime.totalCalls.toLocaleString()} calls
          </p>
        </div>
      </div>

      {/* Cost Breakdown */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4">
          Cost Breakdown
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {costBreakdown.map((item) => (
            <div
              key={item.label}
              className={`rounded-xl p-4 ${item.bgColor} border border-gray-800`}
            >
              <div className="flex items-center gap-2 mb-3">
                <item.icon className={`h-5 w-5 ${item.color}`} />
                <span className="text-sm font-medium text-gray-300">
                  {item.label}
                </span>
              </div>
              <p className="text-2xl font-bold text-white">
                ${item.thisMonth.toFixed(2)}
              </p>
              {item.lastMonth > 0 && (
                <p className="text-xs text-gray-400 mt-1">
                  Last month: ${item.lastMonth.toFixed(2)}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Per-Workspace Breakdown */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Building2 className="h-5 w-5 text-gray-400" />
          <h2 className="text-lg font-semibold text-white">
            Per-Customer Costs (This Month)
          </h2>
        </div>

        {data.perWorkspace.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No customers yet</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-800 text-left">
                  <th className="pb-3 text-sm font-medium text-gray-400">
                    Customer
                  </th>
                  <th className="pb-3 text-sm font-medium text-gray-400 text-right">
                    Messages
                  </th>
                  <th className="pb-3 text-sm font-medium text-gray-400 text-right">
                    Calls
                  </th>
                  <th className="pb-3 text-sm font-medium text-gray-400 text-right">
                    WhatsApp
                  </th>
                  <th className="pb-3 text-sm font-medium text-gray-400 text-right">
                    Calls Cost
                  </th>
                  <th className="pb-3 text-sm font-medium text-gray-400 text-right">
                    AI Cost
                  </th>
                  <th className="pb-3 text-sm font-medium text-gray-400 text-right">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.perWorkspace
                  .sort((a, b) => b.costs.total - a.costs.total)
                  .map((ws) => (
                    <tr
                      key={ws.workspaceId}
                      className="border-b border-gray-800/50 hover:bg-gray-800/30"
                    >
                      <td className="py-3 text-sm text-white font-medium">
                        {ws.workspaceName}
                      </td>
                      <td className="py-3 text-sm text-gray-300 text-right">
                        {ws.messagesThisMonth.toLocaleString()}
                      </td>
                      <td className="py-3 text-sm text-gray-300 text-right">
                        {ws.callsThisMonth.toLocaleString()}
                      </td>
                      <td className="py-3 text-sm text-gray-300 text-right">
                        ${ws.costs.whatsapp.toFixed(2)}
                      </td>
                      <td className="py-3 text-sm text-gray-300 text-right">
                        ${ws.costs.calls.toFixed(2)}
                      </td>
                      <td className="py-3 text-sm text-gray-300 text-right">
                        ${ws.costs.ai.toFixed(2)}
                      </td>
                      <td className="py-3 text-sm text-white font-semibold text-right">
                        ${ws.costs.total.toFixed(2)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Cost Rates Reference */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
        <h2 className="text-sm font-medium text-gray-400 mb-3">
          Cost Rates (Adjust in API)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-sm">
          <div>
            <p className="text-gray-500">WhatsApp/msg</p>
            <p className="text-white font-mono">
              ${data.costRates.whatsappPerMsg}
            </p>
          </div>
          <div>
            <p className="text-gray-500">Call/min</p>
            <p className="text-white font-mono">
              ${data.costRates.callPerMin}
            </p>
          </div>
          <div>
            <p className="text-gray-500">Avg Call Duration</p>
            <p className="text-white font-mono">
              {data.costRates.avgCallDuration} min
            </p>
          </div>
          <div>
            <p className="text-gray-500">Twilio #/month</p>
            <p className="text-white font-mono">
              ${data.costRates.twilioNumberPerMonth}
            </p>
          </div>
          <div>
            <p className="text-gray-500">AI/1K tokens</p>
            <p className="text-white font-mono">
              ${data.costRates.aiPer1KTokens}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
