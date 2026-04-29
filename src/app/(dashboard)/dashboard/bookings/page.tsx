"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarCheck,
  Clock,
  User,
  Video,
  MapPin,
  RefreshCw,
} from "lucide-react";
import { readJsonResponse } from "@/lib/http";

interface Booking {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  status: string;
  meetingUrl: string | null;
  location: string | null;
  lead: {
    id: string;
    name: string | null;
    phone: string;
  };
}

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("upcoming");
  const [error, setError] = useState("");

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/dashboard");
      const result = await readJsonResponse<{
        upcomingBookings: Booking[];
      }>(response, "Failed to load bookings");
      setBookings(Array.isArray(result.upcomingBookings) ? result.upcomingBookings : []);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Failed to load bookings"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const now = new Date();
  const filtered = bookings.filter((b) => {
    if (filter === "upcoming") return new Date(b.startTime) >= now;
    if (filter === "past") return new Date(b.startTime) < now;
    return true;
  });

  const statusColor: Record<string, string> = {
    CONFIRMED: "bg-green-100 text-green-700",
    PENDING: "bg-yellow-100 text-yellow-700",
    CANCELLED: "bg-red-100 text-red-700",
    COMPLETED: "bg-blue-100 text-blue-700",
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 bg-card rounded-xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Bookings</h1>
            <p className="text-sm text-muted-foreground">
              Scheduled meetings with qualified leads
            </p>
          </div>
          <button
            onClick={() => void loadBookings()}
            className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
        </div>
        <div className="rounded-2xl border bg-card p-8 text-center">
          <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
          <p className="font-medium">Bookings could not be loaded</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Bookings</h1>
          <p className="text-sm text-muted-foreground">
            Scheduled meetings with qualified leads
          </p>
        </div>
        <button
          onClick={() => void loadBookings()}
          className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-accent"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      <div className="flex gap-2">
        {["upcoming", "past", "all"].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize ${
              filter === f
                ? "bg-primary text-primary-foreground"
                : "bg-accent text-muted-foreground hover:text-foreground"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 bg-card rounded-2xl border">
          <CalendarCheck className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
          <p className="font-medium">No {filter} bookings</p>
          <p className="text-sm text-muted-foreground">
            Bookings appear here when leads schedule calls
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((booking) => {
            const start = new Date(booking.startTime);
            const end = new Date(booking.endTime);
            return (
              <div
                key={booking.id}
                className="bg-card border rounded-2xl p-5"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <div className="text-center bg-accent rounded-xl px-3 py-2 min-w-[60px]">
                      <p className="text-lg font-bold">{start.getDate()}</p>
                      <p className="text-[10px] font-medium text-muted-foreground uppercase">
                        {start.toLocaleDateString("en", { month: "short" })}
                      </p>
                    </div>
                    <div>
                      <h3 className="font-semibold">{booking.title}</h3>
                      <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {start.toLocaleTimeString("en", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          -{" "}
                          {end.toLocaleTimeString("en", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        <span className="flex items-center gap-1">
                          <User className="h-3.5 w-3.5" />
                          {booking.lead?.name || booking.lead?.phone || "Unknown"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        {booking.meetingUrl && (
                          <a
                            href={booking.meetingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 text-xs text-primary hover:underline"
                          >
                            <Video className="h-3.5 w-3.5" /> Join Meeting
                          </a>
                        )}
                        {booking.location && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <MapPin className="h-3.5 w-3.5" /> {booking.location}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-xs px-2 py-1 rounded-full font-medium ${
                      statusColor[booking.status] || "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {booking.status}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
