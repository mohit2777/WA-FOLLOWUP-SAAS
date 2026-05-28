"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  ToggleLeft,
  ToggleRight,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";

import { readJsonResponse } from "@/lib/http";

type ConsultantCapacity = {
  maxActiveLeads: number | null;
  maxDailyHandoffs: number | null;
  workingHoursNote: string | null;
  routingNotes: string | null;
};

type Consultant = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  title: string | null;
  isActive: boolean;
  capacity: ConsultantCapacity;
  routingLoad: {
    activeLeadCount: number;
    openHandoffCount: number;
    overdueHandoffCount: number;
    staleActiveLeadCount: number;
    assignedTodayCount: number;
    upcomingBookingCount: number;
    capacityState: "NOT_SET" | "OK" | "OVER_CAPACITY";
  };
  performance: {
    assignedLeads: number;
    activeLeads: number;
    handoffsReceived: number;
    handoffsAccepted: number;
    handoffsResolved: number;
    averageTimeToFirstActionMinutes: number | null;
    bookingsCreated: number;
    completedBookings: number;
    noShowBookings: number;
    convertedLeads: number;
    conversionRate: number;
    missedOrOverdueLeads: number;
  };
  _count: {
    assignedLeads: number;
    bookings: number;
  };
};

type ConsultantsPayload = {
  consultants: Consultant[];
  routingPolicy: {
    name: string;
    assignmentRule: string;
    tieBreakers: string[];
    capacityMode: string;
    handoffSlaHours: number;
    staleActiveLeadHours: number;
  };
  fairnessReport: {
    activeConsultants: number;
    inactiveConsultants: number;
    activeLoadSpread: number;
    leastLoaded: string[];
    mostLoaded: string[];
    unassignedOpenHandoffs: number;
    overCapacityConsultants: number;
  };
};

type CapacityDraft = {
  maxActiveLeads: string;
  maxDailyHandoffs: string;
  workingHoursNote: string;
  routingNotes: string;
};

export default function ConsultantsPage() {
  const [payload, setPayload] = useState<ConsultantsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingConsultantId, setSavingConsultantId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [capacityDrafts, setCapacityDrafts] = useState<Record<string, CapacityDraft>>({});
  const [form, setForm] = useState({
    name: "",
    title: "",
    phone: "",
    email: "",
    maxActiveLeads: "",
    maxDailyHandoffs: "",
  });

  const consultants = useMemo(() => payload?.consultants || [], [payload]);
  const activeConsultants = useMemo(
    () => consultants.filter((consultant) => consultant.isActive),
    [consultants]
  );

  const loadConsultants = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/consultants", { cache: "no-store" });
      const data = await readJsonResponse<ConsultantsPayload>(
        response,
        "Failed to load consultants"
      );
      const rows = Array.isArray(data.consultants) ? data.consultants : [];
      setPayload({ ...data, consultants: rows });
      setCapacityDrafts(
        Object.fromEntries(
          rows.map((consultant) => [
            consultant.id,
            {
              maxActiveLeads: consultant.capacity.maxActiveLeads?.toString() || "",
              maxDailyHandoffs:
                consultant.capacity.maxDailyHandoffs?.toString() || "",
              workingHoursNote: consultant.capacity.workingHoursNote || "",
              routingNotes: consultant.capacity.routingNotes || "",
            },
          ])
        )
      );
    } catch (loadError) {
      setPayload(null);
      setCapacityDrafts({});
      setError(
        loadError instanceof Error ? loadError.message : "Failed to load consultants"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConsultants();
  }, [loadConsultants]);

  async function createConsultant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim()) {
      toast.error("Consultant name is required");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/consultants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      await readJsonResponse(response, "Failed to create consultant");
      toast.success("Consultant created");
      setForm({
        name: "",
        title: "",
        phone: "",
        email: "",
        maxActiveLeads: "",
        maxDailyHandoffs: "",
      });
      await loadConsultants();
    } catch (saveError) {
      toast.error(
        saveError instanceof Error
          ? saveError.message
          : "Failed to create consultant"
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleConsultant(consultant: Consultant) {
    setSavingConsultantId(consultant.id);
    try {
      const response = await fetch(`/api/consultants/${consultant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !consultant.isActive }),
      });
      await readJsonResponse(response, "Failed to update consultant");
      toast.success(!consultant.isActive ? "Consultant activated" : "Consultant paused");
      await loadConsultants();
    } catch (saveError) {
      toast.error(
        saveError instanceof Error
          ? saveError.message
          : "Failed to update consultant"
      );
    } finally {
      setSavingConsultantId(null);
    }
  }

  async function saveCapacity(consultantId: string) {
    const draft = capacityDrafts[consultantId];
    if (!draft) return;

    setSavingConsultantId(consultantId);
    try {
      const response = await fetch(`/api/consultants/${consultantId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      await readJsonResponse(response, "Failed to save capacity");
      toast.success("Capacity saved");
      await loadConsultants();
    } catch (saveError) {
      toast.error(
        saveError instanceof Error ? saveError.message : "Failed to save capacity"
      );
    } finally {
      setSavingConsultantId(null);
    }
  }

  function updateDraft(
    consultantId: string,
    key: keyof CapacityDraft,
    value: string
  ) {
    setCapacityDrafts((current) => ({
      ...current,
      [consultantId]: {
        ...(current[consultantId] || {
          maxActiveLeads: "",
          maxDailyHandoffs: "",
          workingHoursNote: "",
          routingNotes: "",
        }),
        [key]: value,
      },
    }));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Consultants</h1>
          <p className="text-sm text-muted-foreground">
            Human ownership, routing load, handoff response, and conversion
            performance.
          </p>
        </div>
        <button
          onClick={() => void loadConsultants()}
          className="inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium hover:bg-accent"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      {payload ? (
        <section className="grid gap-3 lg:grid-cols-[1.3fr_0.7fr]">
          <div className="rounded-lg border bg-card p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <BarChart3 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-semibold">Routing Policy</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {payload.routingPolicy.name}
                </p>
              </div>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <PolicyItem label="Assignment rule" value={payload.routingPolicy.assignmentRule} />
              <PolicyItem
                label="Tie breakers"
                value={payload.routingPolicy.tieBreakers.join(" -> ")}
              />
              <PolicyItem label="Capacity mode" value={payload.routingPolicy.capacityMode} />
              <PolicyItem
                label="Handoff SLA"
                value={`${payload.routingPolicy.handoffSlaHours}h handoff / ${payload.routingPolicy.staleActiveLeadHours}h stale lead`}
              />
            </div>
          </div>

          <div className="rounded-lg border bg-card p-5">
            <h2 className="font-semibold">Fairness</h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Metric label="Active" value={payload.fairnessReport.activeConsultants} />
              <Metric label="Load spread" value={payload.fairnessReport.activeLoadSpread} />
              <Metric label="Unassigned handoffs" value={payload.fairnessReport.unassignedOpenHandoffs} />
              <Metric label="Over capacity" value={payload.fairnessReport.overCapacityConsultants} />
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Least loaded: {payload.fairnessReport.leastLoaded.join(", ") || "None"}.
              Most loaded: {payload.fairnessReport.mostLoaded.join(", ") || "None"}.
            </p>
          </div>
        </section>
      ) : null}

      <form
        onSubmit={(event) => void createConsultant(event)}
        className="grid gap-3 rounded-lg border bg-card p-5 md:grid-cols-6"
      >
        <Field
          label="Name"
          value={form.name}
          onChange={(name) => setForm((current) => ({ ...current, name }))}
          required
        />
        <Field
          label="Role"
          value={form.title}
          onChange={(title) => setForm((current) => ({ ...current, title }))}
        />
        <Field
          label="Phone"
          value={form.phone}
          onChange={(phone) => setForm((current) => ({ ...current, phone }))}
        />
        <Field
          label="Email"
          value={form.email}
          onChange={(email) => setForm((current) => ({ ...current, email }))}
        />
        <Field
          label="Max leads"
          type="number"
          value={form.maxActiveLeads}
          onChange={(maxActiveLeads) =>
            setForm((current) => ({ ...current, maxActiveLeads }))
          }
        />
        <button
          type="submit"
          disabled={saving}
          className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          Add
        </button>
      </form>

      <div className="rounded-lg border bg-card">
        {loading ? (
          <div className="p-8 text-center text-muted-foreground">Loading...</div>
        ) : error ? (
          <div className="p-8 text-center text-muted-foreground">{error}</div>
        ) : consultants.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            No consultants yet
          </div>
        ) : (
          <div className="divide-y">
            {consultants.map((consultant) => {
              const draft = capacityDrafts[consultant.id] || {
                maxActiveLeads: "",
                maxDailyHandoffs: "",
                workingHoursNote: "",
                routingNotes: "",
              };
              const isSaving = savingConsultantId === consultant.id;
              return (
                <div key={consultant.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                        <UserCheck className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-medium">{consultant.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {[consultant.title, consultant.phone, consultant.email]
                            .filter(Boolean)
                            .join(" / ") || "No contact details"}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <StatusPill consultant={consultant} />
                      <button
                        onClick={() => void toggleConsultant(consultant)}
                        disabled={isSaving}
                        className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50"
                      >
                        {consultant.isActive ? (
                          <ToggleRight className="h-4 w-4" />
                        ) : (
                          <ToggleLeft className="h-4 w-4" />
                        )}
                        {consultant.isActive ? "Pause" : "Activate"}
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 md:grid-cols-6">
                    <Metric label="Active leads" value={consultant.performance.activeLeads} />
                    <Metric label="Open handoffs" value={consultant.routingLoad.openHandoffCount} />
                    <Metric label="Overdue" value={consultant.performance.missedOrOverdueLeads} />
                    <Metric label="Bookings" value={consultant.performance.bookingsCreated} />
                    <Metric label="No-shows" value={consultant.performance.noShowBookings} />
                    <Metric label="Conversion" value={`${consultant.performance.conversionRate}%`} />
                  </div>

                  <div className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_2fr_auto]">
                    <Field
                      label="Max active leads"
                      type="number"
                      value={draft.maxActiveLeads}
                      onChange={(value) =>
                        updateDraft(consultant.id, "maxActiveLeads", value)
                      }
                    />
                    <Field
                      label="Daily handoff cap"
                      type="number"
                      value={draft.maxDailyHandoffs}
                      onChange={(value) =>
                        updateDraft(consultant.id, "maxDailyHandoffs", value)
                      }
                    />
                    <Field
                      label="Working hours / routing note"
                      value={draft.workingHoursNote}
                      onChange={(value) =>
                        updateDraft(consultant.id, "workingHoursNote", value)
                      }
                    />
                    <button
                      onClick={() => void saveCapacity(consultant.id)}
                      disabled={isSaving}
                      className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-medium hover:bg-accent disabled:opacity-50"
                    >
                      {isSaving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                      Save
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {activeConsultants.length === 0 && !loading ? (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-800">
          No active consultant is available for automatic routing.
        </div>
      ) : null}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  required,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        min={type === "number" ? 1 : undefined}
        className="mt-1 w-full rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
      />
    </label>
  );
}

function PolicyItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-background p-3">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm">{value}</p>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-lg border bg-background p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}

function StatusPill({ consultant }: { consultant: Consultant }) {
  const capacityState = consultant.routingLoad.capacityState;
  const className =
    !consultant.isActive
      ? "bg-slate-100 text-slate-600"
      : capacityState === "OVER_CAPACITY"
        ? "bg-rose-100 text-rose-700"
        : capacityState === "OK"
          ? "bg-emerald-100 text-emerald-700"
          : "bg-amber-100 text-amber-700";

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${className}`}>
      <CheckCircle2 className="h-3.5 w-3.5" />
      {!consultant.isActive
        ? "Inactive"
        : capacityState === "OVER_CAPACITY"
          ? "Over capacity"
          : capacityState === "OK"
            ? "Capacity OK"
            : "Capacity not set"}
    </span>
  );
}
