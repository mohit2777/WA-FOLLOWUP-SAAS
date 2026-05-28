"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  RefreshCw,
  RotateCw,
  User,
  Video,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { readJsonResponse } from "@/lib/http";

type BookingStatus = "CONFIRMED" | "CANCELLED" | "COMPLETED" | "NO_SHOW";

interface Booking {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  status: BookingStatus;
  source: string;
  notes: string | null;
  meetingUrl: string | null;
  calendarEventId: string | null;
  calendarProvider: string;
  calendarSyncStatus: string;
  calendarSyncMessage: string | null;
  isLocalOnly: boolean;
  lead: {
    id: string;
    name: string | null;
    phone: string;
    status?: string;
    score?: number;
  };
  consultant: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    title: string | null;
  } | null;
}

interface LeadOption {
  id: string;
  name: string | null;
  whatsappName: string | null;
  whatsappPhone: string;
  email: string | null;
}

type CreateForm = {
  leadId: string;
  preferredDate: string;
  preferredTime: string;
  preferredTimeWindow: string;
  title: string;
  attendeeEmail: string;
  notes: string;
};

type RescheduleDraft = {
  startTime: string;
  endTime: string;
  notes: string;
};

const initialCreateForm: CreateForm = {
  leadId: "",
  preferredDate: "",
  preferredTime: "10:00",
  preferredTimeWindow: "anytime",
  title: "",
  attendeeEmail: "",
  notes: "",
};

const statusClass: Record<BookingStatus, string> = {
  CONFIRMED: "bg-emerald-100 text-emerald-700",
  CANCELLED: "bg-rose-100 text-rose-700",
  COMPLETED: "bg-blue-100 text-blue-700",
  NO_SHOW: "bg-amber-100 text-amber-800",
};

const filterLabels = {
  upcoming: "Upcoming",
  past: "Past",
  all: "All",
} as const;

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [leads, setLeads] = useState<LeadOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<keyof typeof filterLabels>("upcoming");
  const [error, setError] = useState("");
  const [createForm, setCreateForm] = useState<CreateForm>(initialCreateForm);
  const [creating, setCreating] = useState(false);
  const [actionBookingId, setActionBookingId] = useState<string | null>(null);
  const [rescheduleDrafts, setRescheduleDrafts] = useState<
    Record<string, RescheduleDraft>
  >({});

  const selectedLead = useMemo(
    () => leads.find((lead) => lead.id === createForm.leadId) || null,
    [createForm.leadId, leads]
  );

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        `/api/bookings?filter=${encodeURIComponent(filter)}`,
        { cache: "no-store" }
      );
      const result = await readJsonResponse<{ bookings: Booking[] }>(
        response,
        "Failed to load bookings"
      );
      setBookings(Array.isArray(result.bookings) ? result.bookings : []);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Failed to load bookings"
      );
    } finally {
      setLoading(false);
    }
  }, [filter]);

  const loadLeads = useCallback(async () => {
    try {
      const response = await fetch("/api/leads?limit=100", { cache: "no-store" });
      const result = await readJsonResponse<{ leads: LeadOption[] }>(
        response,
        "Failed to load leads"
      );
      setLeads(Array.isArray(result.leads) ? result.leads : []);
    } catch {
      setLeads([]);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    void loadLeads();
  }, [loadLeads]);

  useEffect(() => {
    const leadId = new URLSearchParams(window.location.search).get("leadId");
    if (leadId) {
      setCreateForm((current) => ({ ...current, leadId }));
    }
  }, []);

  async function createManualBooking() {
    if (!createForm.leadId || !createForm.preferredDate || !createForm.preferredTime) {
      toast.error("Lead, date, and time are required.");
      return;
    }

    setCreating(true);
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...createForm,
          attendeeName:
            selectedLead?.name || selectedLead?.whatsappName || undefined,
          attendeeEmail: createForm.attendeeEmail || selectedLead?.email || undefined,
        }),
      });
      const result = await readJsonResponse<{
        booking: Booking;
        alreadyBooked: boolean;
      }>(response, "Failed to create booking");

      toast.success(
        result.alreadyBooked ? "Lead already has a future booking" : "Booking created"
      );
      setCreateForm((current) => ({
        ...initialCreateForm,
        leadId: current.leadId,
      }));
      await loadBookings();
    } catch (createError) {
      toast.error(
        createError instanceof Error
          ? createError.message
          : "Failed to create booking"
      );
    } finally {
      setCreating(false);
    }
  }

  async function updateStatus(bookingId: string, status: BookingStatus) {
    setActionBookingId(bookingId);
    try {
      const response = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "status", status }),
      });
      const result = await readJsonResponse<{ booking: Booking }>(
        response,
        "Failed to update booking"
      );
      upsertBooking(result.booking);
      toast.success(`Booking marked ${status.toLowerCase().replace("_", " ")}`);
    } catch (statusError) {
      toast.error(
        statusError instanceof Error
          ? statusError.message
          : "Failed to update booking"
      );
    } finally {
      setActionBookingId(null);
    }
  }

  async function submitReschedule(bookingId: string) {
    const draft = rescheduleDrafts[bookingId];
    if (!draft?.startTime || !draft.endTime) {
      toast.error("Start and end time are required.");
      return;
    }

    setActionBookingId(bookingId);
    try {
      const response = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reschedule",
          startTime: new Date(draft.startTime).toISOString(),
          endTime: new Date(draft.endTime).toISOString(),
          notes: draft.notes,
        }),
      });
      const result = await readJsonResponse<{ booking: Booking }>(
        response,
        "Failed to reschedule booking"
      );
      upsertBooking(result.booking);
      setRescheduleDrafts((current) => {
        const next = { ...current };
        delete next[bookingId];
        return next;
      });
      toast.success("Booking rescheduled");
    } catch (rescheduleError) {
      toast.error(
        rescheduleError instanceof Error
          ? rescheduleError.message
          : "Failed to reschedule booking"
      );
    } finally {
      setActionBookingId(null);
    }
  }

  function upsertBooking(booking: Booking) {
    setBookings((current) => {
      const without = current.filter((item) => item.id !== booking.id);
      return [...without, booking].sort(
        (a, b) =>
          new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
      );
    });
  }

  function openReschedule(booking: Booking) {
    setRescheduleDrafts((current) => ({
      ...current,
      [booking.id]: {
        startTime: formatDateTimeInput(booking.startTime),
        endTime: formatDateTimeInput(booking.endTime),
        notes: booking.notes || "",
      },
    }));
  }

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-lg bg-card" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader onRefresh={() => void loadBookings()} refreshing={false} />
        <div className="rounded-lg border bg-card p-8 text-center">
          <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
          <p className="font-medium">Bookings could not be loaded</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader onRefresh={() => void loadBookings()} refreshing={loading} />

      <section className="rounded-lg border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Create Manual Booking</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Creates an app-owned booking and uses external calendar when configured.
            </p>
          </div>
          {selectedLead ? (
            <Link
              href={`/dashboard/leads/${selectedLead.id}`}
              className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              Open lead
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>

        <div className="mt-4 grid gap-3 lg:grid-cols-[1.4fr_0.8fr_0.8fr]">
          <label className="space-y-1 text-sm">
            <span className="font-medium">Lead</span>
            <select
              value={createForm.leadId}
              onChange={(event) =>
                setCreateForm((current) => ({
                  ...current,
                  leadId: event.target.value,
                }))
              }
              className="w-full rounded-lg border bg-background px-3 py-2"
            >
              <option value="">Select lead</option>
              {leads.map((lead) => (
                <option key={lead.id} value={lead.id}>
                  {lead.name || lead.whatsappName || lead.whatsappPhone}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-sm">
            <span className="font-medium">Date</span>
            <input
              type="date"
              value={createForm.preferredDate}
              onChange={(event) =>
                setCreateForm((current) => ({
                  ...current,
                  preferredDate: event.target.value,
                }))
              }
              className="w-full rounded-lg border bg-background px-3 py-2"
            />
          </label>

          <label className="space-y-1 text-sm">
            <span className="font-medium">Time</span>
            <input
              type="time"
              value={createForm.preferredTime}
              onChange={(event) =>
                setCreateForm((current) => ({
                  ...current,
                  preferredTime: event.target.value,
                }))
              }
              className="w-full rounded-lg border bg-background px-3 py-2"
            />
          </label>
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-[0.7fr_1fr_1.4fr]">
          <label className="space-y-1 text-sm">
            <span className="font-medium">Window</span>
            <select
              value={createForm.preferredTimeWindow}
              onChange={(event) =>
                setCreateForm((current) => ({
                  ...current,
                  preferredTimeWindow: event.target.value,
                }))
              }
              className="w-full rounded-lg border bg-background px-3 py-2"
            >
              <option value="anytime">Anytime</option>
              <option value="morning">Morning</option>
              <option value="afternoon">Afternoon</option>
              <option value="evening">Evening</option>
            </select>
          </label>

          <label className="space-y-1 text-sm">
            <span className="font-medium">Title</span>
            <input
              value={createForm.title}
              onChange={(event) =>
                setCreateForm((current) => ({
                  ...current,
                  title: event.target.value,
                }))
              }
              placeholder="Call with lead"
              className="w-full rounded-lg border bg-background px-3 py-2"
            />
          </label>

          <label className="space-y-1 text-sm">
            <span className="font-medium">Notes</span>
            <input
              value={createForm.notes}
              onChange={(event) =>
                setCreateForm((current) => ({
                  ...current,
                  notes: event.target.value,
                }))
              }
              placeholder="Agenda or confirmation details"
              className="w-full rounded-lg border bg-background px-3 py-2"
            />
          </label>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            onClick={() => void createManualBooking()}
            disabled={creating}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {creating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CalendarPlus className="h-4 w-4" />
            )}
            Create booking
          </button>
        </div>
      </section>

      <div className="flex gap-2">
        {(Object.keys(filterLabels) as Array<keyof typeof filterLabels>).map(
          (key) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                filter === key
                  ? "bg-primary text-primary-foreground"
                  : "bg-accent text-muted-foreground hover:text-foreground"
              }`}
            >
              {filterLabels[key]}
            </button>
          )
        )}
      </div>

      {bookings.length === 0 ? (
        <div className="rounded-lg border bg-card py-16 text-center">
          <CalendarCheck className="mx-auto mb-3 h-12 w-12 text-muted-foreground" />
          <p className="font-medium">No {filterLabels[filter].toLowerCase()} bookings</p>
          <p className="text-sm text-muted-foreground">
            Bookings appear here when leads schedule calls.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {bookings.map((booking) => (
            <BookingRow
              key={booking.id}
              booking={booking}
              actionBookingId={actionBookingId}
              draft={rescheduleDrafts[booking.id]}
              onOpenReschedule={openReschedule}
              onDraftChange={(draft) =>
                setRescheduleDrafts((current) => ({
                  ...current,
                  [booking.id]: draft,
                }))
              }
              onCancelDraft={() =>
                setRescheduleDrafts((current) => {
                  const next = { ...current };
                  delete next[booking.id];
                  return next;
                })
              }
              onReschedule={() => void submitReschedule(booking.id)}
              onStatus={(status) => void updateStatus(booking.id, status)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PageHeader({
  onRefresh,
  refreshing,
}: {
  onRefresh: () => void;
  refreshing: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold">Bookings</h1>
        <p className="text-sm text-muted-foreground">
          Scheduled meetings with booking status, owner, and calendar state.
        </p>
      </div>
      <button
        onClick={onRefresh}
        disabled={refreshing}
        className="inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
      >
        {refreshing ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <RefreshCw className="h-4 w-4" />
        )}
        Refresh
      </button>
    </div>
  );
}

function BookingRow({
  booking,
  actionBookingId,
  draft,
  onOpenReschedule,
  onDraftChange,
  onCancelDraft,
  onReschedule,
  onStatus,
}: {
  booking: Booking;
  actionBookingId: string | null;
  draft?: RescheduleDraft;
  onOpenReschedule: (booking: Booking) => void;
  onDraftChange: (draft: RescheduleDraft) => void;
  onCancelDraft: () => void;
  onReschedule: () => void;
  onStatus: (status: BookingStatus) => void;
}) {
  const start = new Date(booking.startTime);
  const end = new Date(booking.endTime);
  const isBusy = actionBookingId === booking.id;
  const canClose = booking.status === "CONFIRMED";

  return (
    <article className="rounded-lg border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <div className="min-w-[60px] rounded-lg bg-accent px-3 py-2 text-center">
            <p className="text-lg font-bold">{start.getDate()}</p>
            <p className="text-[10px] font-medium uppercase text-muted-foreground">
              {start.toLocaleDateString("en", { month: "short" })}
            </p>
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold">{booking.title}</h3>
              <span
                className={`rounded-full px-2 py-1 text-xs font-medium ${
                  statusClass[booking.status]
                }`}
              >
                {booking.status.replaceAll("_", " ")}
              </span>
              <CalendarStateBadge booking={booking} />
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {start.toLocaleString()} -{" "}
                {end.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              <Link
                href={`/dashboard/leads/${booking.lead.id}`}
                className="inline-flex items-center gap-1 hover:text-primary"
              >
                <User className="h-3.5 w-3.5" />
                {booking.lead.name || booking.lead.phone}
              </Link>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="rounded-full bg-muted px-2.5 py-1">
                Source {booking.source}
              </span>
              <span className="rounded-full bg-muted px-2.5 py-1">
                Owner {booking.consultant?.name || "Unassigned"}
              </span>
              {booking.calendarEventId ? (
                <span className="rounded-full bg-muted px-2.5 py-1">
                  Event {booking.calendarEventId}
                </span>
              ) : null}
            </div>

            {booking.calendarSyncMessage ? (
              <p className="mt-3 rounded-lg border bg-background px-3 py-2 text-xs text-muted-foreground">
                {booking.calendarSyncMessage}
              </p>
            ) : null}

            {booking.notes ? (
              <p className="mt-3 text-sm text-muted-foreground">{booking.notes}</p>
            ) : null}

            {booking.meetingUrl && booking.status === "CONFIRMED" ? (
              <a
                href={booking.meetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                <Video className="h-4 w-4" />
                Open meeting
              </a>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <button
            onClick={() => onOpenReschedule(booking)}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50"
          >
            <RotateCw className="h-4 w-4" />
            Reschedule
          </button>
          {booking.status !== "CONFIRMED" ? (
            <button
              onClick={() => onStatus("CONFIRMED")}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              Confirm
            </button>
          ) : null}
          {canClose ? (
            <>
              <button
                onClick={() => onStatus("COMPLETED")}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                Complete
              </button>
              <button
                onClick={() => onStatus("NO_SHOW")}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50"
              >
                <AlertTriangle className="h-4 w-4" />
                No-show
              </button>
              <button
                onClick={() => onStatus("CANCELLED")}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                <XCircle className="h-4 w-4" />
                Cancel
              </button>
            </>
          ) : null}
        </div>
      </div>

      {draft ? (
        <div className="mt-4 border-t pt-4">
          <div className="grid gap-3 lg:grid-cols-[1fr_1fr_1.4fr_auto]">
            <label className="space-y-1 text-sm">
              <span className="font-medium">New start</span>
              <input
                type="datetime-local"
                value={draft.startTime}
                onChange={(event) =>
                  onDraftChange({ ...draft, startTime: event.target.value })
                }
                className="w-full rounded-lg border bg-background px-3 py-2"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">New end</span>
              <input
                type="datetime-local"
                value={draft.endTime}
                onChange={(event) =>
                  onDraftChange({ ...draft, endTime: event.target.value })
                }
                className="w-full rounded-lg border bg-background px-3 py-2"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">Note</span>
              <input
                value={draft.notes}
                onChange={(event) =>
                  onDraftChange({ ...draft, notes: event.target.value })
                }
                className="w-full rounded-lg border bg-background px-3 py-2"
              />
            </label>
            <div className="flex items-end gap-2">
              <button
                onClick={onReschedule}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {isBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CalendarCheck className="h-4 w-4" />
                )}
                Save
              </button>
              <button
                onClick={onCancelDraft}
                disabled={isBusy}
                className="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </article>
  );
}

function CalendarStateBadge({ booking }: { booking: Booking }) {
  const syncStatus = booking.calendarSyncStatus || "";
  if (syncStatus.startsWith("FAILED")) {
    return (
      <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800">
        Calendar sync failed
      </span>
    );
  }
  if (syncStatus === "SYNCED_WITH_OLD_EVENT_CANCEL_FAILED") {
    return (
      <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800">
        Calendar needs review
      </span>
    );
  }
  if (booking.isLocalOnly) {
    return (
      <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
        Local only
      </span>
    );
  }
  return (
    <span className="rounded-full bg-cyan-100 px-2 py-1 text-xs font-medium text-cyan-700">
      {booking.calendarProvider} calendar
    </span>
  );
}

function formatDateTimeInput(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}
