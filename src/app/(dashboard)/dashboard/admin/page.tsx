"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Users,
  Activity,
  Shield,
  AlertTriangle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface AuditEntry {
  id: string;
  action: string;
  resource: string;
  resourceId: string | null;
  details: string | null;
  ipAddress: string | null;
  createdAt: string;
  user: { name: string | null; email: string };
}

interface Member {
  id: string;
  role: string;
  user: { id: string; name: string | null; email: string };
  createdAt: string;
}

export default function AdminPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotal, setAuditTotal] = useState(0);
  const [stats, setStats] = useState({
    totalLeads: 0,
    totalSequences: 0,
    totalConversations: 0,
    totalMembers: 0,
  });
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [teamRes, analyticsRes] = await Promise.all([
        fetch("/api/team"),
        fetch("/api/analytics?period=90d"),
      ]);

      if (teamRes.ok) {
        const teamData = await teamRes.json();
        setMembers(teamData.members || []);
        setStats((s) => ({ ...s, totalMembers: teamData.members?.length || 0 }));
      }

      if (analyticsRes.ok) {
        const analyticsData = await analyticsRes.json();
        setStats((s) => ({
          ...s,
          totalLeads: analyticsData.kpis?.totalLeads || 0,
          totalSequences: analyticsData.activity?.activeSequences || 0,
          totalConversations: analyticsData.activity?.totalConversations || 0,
        }));
      }
    } catch (e) {
      console.error("Failed to load admin data", e);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAuditLogs = useCallback(async () => {
    try {
      const res = await fetch(`/api/audit-logs?page=${auditPage}&limit=20`);
      if (res.ok) {
        const data = await res.json();
        setAuditLogs(data.logs || []);
        setAuditTotal(data.total || 0);
      }
    } catch (e) {
      console.error("Failed to load audit logs", e);
    }
  }, [auditPage]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    loadAuditLogs();
  }, [loadAuditLogs]);

  async function handleRemoveMember(memberId: string) {
    if (!confirm("Remove this team member?")) return;
    try {
      const res = await fetch(`/api/team?memberId=${memberId}`, { method: "DELETE" });
      if (res.ok) {
        setMembers((m) => m.filter((x) => x.id !== memberId));
      }
    } catch (e) {
      console.error("Failed to remove member", e);
    }
  }

  const totalAuditPages = Math.ceil(auditTotal / 20);

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <RefreshCw className="h-6 w-6 animate-spin text-gray-400" />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-6xl">
      <div>
        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
        <p className="text-gray-500 mt-1">Workspace overview and management</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Leads", value: stats.totalLeads, icon: Users },
          { label: "Sequences", value: stats.totalSequences, icon: Activity },
          { label: "Conversations", value: stats.totalConversations, icon: Activity },
          { label: "Team Members", value: stats.totalMembers, icon: Shield },
        ].map((stat) => (
          <div key={stat.label} className="bg-white rounded-xl border p-4">
            <div className="flex items-center gap-2 text-gray-500 text-sm mb-1">
              <stat.icon className="h-4 w-4" />
              {stat.label}
            </div>
            <p className="text-2xl font-bold">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Team Members */}
      <div className="bg-white rounded-xl border">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <h2 className="font-semibold text-lg">Team Members</h2>
          <span className="text-sm text-gray-500">{members.length} members</span>
        </div>
        <div className="divide-y">
          {members.map((member) => (
            <div key={member.id} className="px-6 py-3 flex items-center justify-between">
              <div>
                <p className="font-medium">{member.user.name || member.user.email}</p>
                <p className="text-sm text-gray-500">{member.user.email}</p>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                    member.role === "OWNER"
                      ? "bg-purple-100 text-purple-700"
                      : member.role === "ADMIN"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-gray-100 text-gray-700"
                  }`}
                >
                  {member.role}
                </span>
                {member.role !== "OWNER" && (
                  <button
                    onClick={() => handleRemoveMember(member.id)}
                    className="text-xs text-red-500 hover:text-red-700"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          ))}
          {members.length === 0 && (
            <div className="px-6 py-8 text-center text-gray-400">No team members</div>
          )}
        </div>
      </div>

      {/* Audit Logs */}
      <div className="bg-white rounded-xl border">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <h2 className="font-semibold text-lg flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            Audit Log
          </h2>
          <button
            onClick={loadAuditLogs}
            className="text-sm text-gray-500 hover:text-black flex items-center gap-1"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="text-left px-6 py-3 font-medium text-gray-500">Time</th>
                <th className="text-left px-6 py-3 font-medium text-gray-500">User</th>
                <th className="text-left px-6 py-3 font-medium text-gray-500">Action</th>
                <th className="text-left px-6 py-3 font-medium text-gray-500">Resource</th>
                <th className="text-left px-6 py-3 font-medium text-gray-500">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-gray-50">
                  <td className="px-6 py-3 text-gray-500 whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="px-6 py-3">{log.user?.name || log.user?.email || "System"}</td>
                  <td className="px-6 py-3">
                    <span className="px-2 py-0.5 rounded bg-gray-100 text-xs font-mono">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-gray-500">
                    {log.resource}
                    {log.resourceId && (
                      <span className="text-xs text-gray-400 ml-1">#{log.resourceId.slice(0, 8)}</span>
                    )}
                  </td>
                  <td className="px-6 py-3 text-gray-400 font-mono text-xs">{log.ipAddress || "-"}</td>
                </tr>
              ))}
              {auditLogs.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-400">
                    No audit logs yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {totalAuditPages > 1 && (
          <div className="px-6 py-3 border-t flex items-center justify-between">
            <span className="text-sm text-gray-500">
              Page {auditPage} of {totalAuditPages} ({auditTotal} entries)
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                disabled={auditPage <= 1}
                className="p-1.5 rounded border hover:bg-gray-50 disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => setAuditPage((p) => Math.min(totalAuditPages, p + 1))}
                disabled={auditPage >= totalAuditPages}
                className="p-1.5 rounded border hover:bg-gray-50 disabled:opacity-30"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
