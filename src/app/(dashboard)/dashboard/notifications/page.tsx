"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Bell,
  Users,
  GitBranch,
  Calendar,
  BarChart3,
  CreditCard,
  UserPlus,
  Loader2,
  Save,
} from "lucide-react";

interface NotificationPrefs {
  newLead: boolean;
  leadQualified: boolean;
  leadScoreChange: boolean;
  sequenceComplete: boolean;
  sequenceFailed: boolean;
  newBooking: boolean;
  bookingReminder: boolean;
  weeklyDigest: boolean;
  billingAlerts: boolean;
  teamUpdates: boolean;
}

const defaultPrefs: NotificationPrefs = {
  newLead: true,
  leadQualified: true,
  leadScoreChange: false,
  sequenceComplete: true,
  sequenceFailed: true,
  newBooking: true,
  bookingReminder: true,
  weeklyDigest: true,
  billingAlerts: true,
  teamUpdates: true,
};

const SECTIONS = [
  {
    title: "Lead Notifications",
    icon: Users,
    color: "text-blue-600",
    bgColor: "bg-blue-100",
    items: [
      { key: "newLead" as const, label: "New Lead", desc: "When a new lead is captured from WhatsApp" },
      { key: "leadQualified" as const, label: "Lead Qualified", desc: "When AI qualifies a lead as hot or warm" },
      { key: "leadScoreChange" as const, label: "Score Changes", desc: "When a lead's qualification score changes significantly" },
    ],
  },
  {
    title: "Sequence Notifications",
    icon: GitBranch,
    color: "text-violet-600",
    bgColor: "bg-violet-100",
    items: [
      { key: "sequenceComplete" as const, label: "Sequence Completed", desc: "When a follow-up sequence finishes all steps" },
      { key: "sequenceFailed" as const, label: "Sequence Failed", desc: "When a sequence step fails to execute" },
    ],
  },
  {
    title: "Booking Notifications",
    icon: Calendar,
    color: "text-green-600",
    bgColor: "bg-green-100",
    items: [
      { key: "newBooking" as const, label: "New Booking", desc: "When a lead books a meeting" },
      { key: "bookingReminder" as const, label: "Booking Reminders", desc: "Reminder before upcoming bookings" },
    ],
  },
  {
    title: "System Notifications",
    icon: Bell,
    color: "text-orange-600",
    bgColor: "bg-orange-100",
    items: [
      { key: "weeklyDigest" as const, label: "Weekly Digest", desc: "Summary of leads, conversions, and activity each week" },
      { key: "billingAlerts" as const, label: "Billing Alerts", desc: "Payment confirmations and plan change notifications" },
      { key: "teamUpdates" as const, label: "Team Updates", desc: "When team members join, leave, or change roles" },
    ],
  },
];

export default function NotificationsPage() {
  const [prefs, setPrefs] = useState<NotificationPrefs>(defaultPrefs);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/notifications")
      .then((r) => r.json())
      .then((data) => {
        if (data.preferences) {
          setPrefs({
            newLead: data.preferences.newLead,
            leadQualified: data.preferences.leadQualified,
            leadScoreChange: data.preferences.leadScoreChange,
            sequenceComplete: data.preferences.sequenceComplete,
            sequenceFailed: data.preferences.sequenceFailed,
            newBooking: data.preferences.newBooking,
            bookingReminder: data.preferences.bookingReminder,
            weeklyDigest: data.preferences.weeklyDigest,
            billingAlerts: data.preferences.billingAlerts,
            teamUpdates: data.preferences.teamUpdates,
          });
        }
      })
      .catch(() => toast.error("Failed to load notification preferences"))
      .finally(() => setLoading(false));
  }, []);

  function toggle(key: keyof NotificationPrefs) {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleSave() {
    setSaving(true);
    try {
      const resp = await fetch("/api/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prefs),
      });
      if (!resp.ok) throw new Error("Failed to save");
      toast.success("Notification preferences saved");
    } catch {
      toast.error("Failed to save preferences");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Notifications</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Choose which email notifications you receive.
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Changes
        </button>
      </div>

      {SECTIONS.map((section) => {
        const Icon = section.icon;
        return (
          <div key={section.title} className="bg-card border rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b flex items-center gap-3">
              <div className={`h-8 w-8 rounded-lg ${section.bgColor} flex items-center justify-center`}>
                <Icon className={`h-4 w-4 ${section.color}`} />
              </div>
              <h2 className="font-semibold">{section.title}</h2>
            </div>
            <div className="divide-y">
              {section.items.map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between px-6 py-4 hover:bg-accent/50 cursor-pointer transition"
                >
                  <div>
                    <p className="text-sm font-medium">{item.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={prefs[item.key]}
                    onClick={() => toggle(item.key)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                      prefs[item.key] ? "bg-primary" : "bg-muted-foreground/30"
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition-transform ${
                        prefs[item.key] ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </label>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
