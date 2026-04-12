"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  User,
  Target,
  MessageSquare,
  Phone,
  GitBranch,
  BookOpen,
  Users,
  Wifi,
  PhoneCall,
  ExternalLink,
  Calendar,
  Shield,
} from "lucide-react";

interface CustomerDetail {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  metadata: any;
  owner: {
    id: string;
    name: string;
    email: string;
    createdAt: string;
    image: string | null;
  };
  subscription: {
    plan: string;
    status: string;
    trialEndsAt: string | null;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
  } | null;
  members: Array<{
    role: string;
    user: { id: string; name: string; email: string };
  }>;
  whatsappConfig: {
    id: string;
    phoneNumberId: string;
    displayPhoneNumber: string | null;
    isActive: boolean;
    businessAccountId: string;
  } | null;
  retellConfig: {
    id: string;
    agentId: string;
    fromNumber: string | null;
    isActive: boolean;
  } | null;
  _count: {
    leads: number;
    conversations: number;
    sequences: number;
    members: number;
    knowledgeBases: number;
  };
  messageCount: number;
  callCount: number;
}

export default function CustomerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/admin/customers/${params.id}`)
      .then((r) => r.json())
      .then((data) => setCustomer(data.customer))
      .finally(() => setLoading(false));
  }, [params.id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500" />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-400">Customer not found</p>
        <button
          onClick={() => router.push("/admin/customers")}
          className="mt-4 text-red-400 hover:text-red-300"
        >
          Back to Customers
        </button>
      </div>
    );
  }

  const stats = [
    { label: "Leads", value: customer._count.leads, icon: Target, color: "text-green-400" },
    { label: "Conversations", value: customer._count.conversations, icon: MessageSquare, color: "text-blue-400" },
    { label: "Messages", value: customer.messageCount, icon: MessageSquare, color: "text-purple-400" },
    { label: "Calls", value: customer.callCount, icon: Phone, color: "text-orange-400" },
    { label: "Sequences", value: customer._count.sequences, icon: GitBranch, color: "text-cyan-400" },
    { label: "KB Docs", value: customer._count.knowledgeBases, icon: BookOpen, color: "text-pink-400" },
  ];

  const getPlanColor = (plan: string) => {
    const colors: Record<string, string> = {
      TRIAL: "text-blue-400 bg-blue-500/20",
      GROWTH: "text-green-400 bg-green-500/20",
      PROFESSIONAL: "text-purple-400 bg-purple-500/20",
      ENTERPRISE: "text-amber-400 bg-amber-500/20",
    };
    return colors[plan] || "text-gray-400 bg-gray-500/20";
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => router.push("/admin/customers")}
          className="p-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-400 transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-white">{customer.name}</h1>
          <p className="text-gray-400">
            {customer.owner.email} &middot; Created{" "}
            {new Date(customer.createdAt).toLocaleDateString()}
          </p>
        </div>
        {customer.subscription && (
          <span
            className={`px-3 py-1 rounded-full text-sm font-medium ${getPlanColor(
              customer.subscription.plan
            )}`}
          >
            {customer.subscription.plan}
          </span>
        )}
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="bg-gray-900 border border-gray-800 rounded-xl p-4"
          >
            <div className="flex items-center gap-2 mb-2">
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
              <span className="text-xs text-gray-400">{stat.label}</span>
            </div>
            <p className="text-xl font-bold text-white">
              {stat.value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Owner Info */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <User className="h-5 w-5 text-gray-400" />
            <h2 className="text-lg font-semibold text-white">Owner</h2>
          </div>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-400">Name</span>
              <span className="text-white">{customer.owner.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Email</span>
              <span className="text-white">{customer.owner.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Joined</span>
              <span className="text-white">
                {new Date(customer.owner.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>
        </div>

        {/* Subscription Info */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Shield className="h-5 w-5 text-gray-400" />
            <h2 className="text-lg font-semibold text-white">Subscription</h2>
          </div>
          {customer.subscription ? (
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-400">Plan</span>
                <span className="text-white">{customer.subscription.plan}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Status</span>
                <span className="text-white">
                  {customer.subscription.status}
                </span>
              </div>
              {customer.subscription.trialEndsAt && (
                <div className="flex justify-between">
                  <span className="text-gray-400">Trial Ends</span>
                  <span className="text-white">
                    {new Date(
                      customer.subscription.trialEndsAt
                    ).toLocaleDateString()}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <p className="text-gray-500">No subscription</p>
          )}
        </div>

        {/* WhatsApp Config */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Wifi className="h-5 w-5 text-emerald-400" />
            <h2 className="text-lg font-semibold text-white">
              WhatsApp Config
            </h2>
          </div>
          {customer.whatsappConfig ? (
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-400">Phone Number ID</span>
                <span className="text-white font-mono text-sm">
                  {customer.whatsappConfig.phoneNumberId}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Display Number</span>
                <span className="text-white">
                  {customer.whatsappConfig.displayPhoneNumber || "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Status</span>
                <span
                  className={
                    customer.whatsappConfig.isActive
                      ? "text-green-400"
                      : "text-red-400"
                  }
                >
                  {customer.whatsappConfig.isActive ? "Active" : "Inactive"}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-gray-500">Not configured</p>
          )}
        </div>

        {/* Retell Config */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <PhoneCall className="h-5 w-5 text-amber-400" />
            <h2 className="text-lg font-semibold text-white">Retell Config</h2>
          </div>
          {customer.retellConfig ? (
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-400">Agent ID</span>
                <span className="text-white font-mono text-sm">
                  {customer.retellConfig.agentId}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">From Number</span>
                <span className="text-white">
                  {customer.retellConfig.fromNumber || "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Status</span>
                <span
                  className={
                    customer.retellConfig.isActive
                      ? "text-green-400"
                      : "text-red-400"
                  }
                >
                  {customer.retellConfig.isActive ? "Active" : "Inactive"}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-gray-500">Not configured</p>
          )}
        </div>

        {/* Team Members */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 lg:col-span-2">
          <div className="flex items-center gap-2 mb-4">
            <Users className="h-5 w-5 text-gray-400" />
            <h2 className="text-lg font-semibold text-white">Team Members</h2>
          </div>
          <div className="space-y-3">
            {customer.members.map((member) => (
              <div
                key={member.user.id}
                className="flex items-center justify-between py-2"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-gray-800 flex items-center justify-center text-white text-sm font-medium">
                    {member.user.name?.[0]?.toUpperCase() || "?"}
                  </div>
                  <div>
                    <p className="text-white text-sm font-medium">
                      {member.user.name}
                    </p>
                    <p className="text-gray-400 text-xs">{member.user.email}</p>
                  </div>
                </div>
                <span className="text-xs font-medium px-2 py-0.5 rounded bg-gray-800 text-gray-300">
                  {member.role}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
