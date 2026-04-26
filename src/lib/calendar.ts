import { google } from "googleapis";
import { shouldUseMockService } from "@/lib/mock-mode";

export type CalendarProvider = 'GOOGLE' | 'OUTLOOK' | 'CALENDLY';

export interface TimeSlot {
  start: Date;
  end: Date;
}

export interface BookingRequest {
  title: string;
  description?: string;
  startTime: Date;
  endTime: Date;
  attendeeEmail?: string;
  attendeeName?: string;
}

export interface BookingResult {
  eventId: string;
  meetingLink?: string;
  htmlLink?: string;
}

export interface CalendarClient {
  getAvailableSlots(date: Date, durationMinutes: number): Promise<TimeSlot[]>;
  createBooking(request: BookingRequest): Promise<BookingResult>;
  cancelBooking(eventId: string): Promise<void>;
}

// ─── GOOGLE CALENDAR ──────────────────────────────────────────

export class GoogleCalendarClient implements CalendarClient {
  private calendar;
  private calendarId: string;

  constructor(
    accessToken: string,
    refreshToken: string | null,
    calendarId: string = "primary"
  ) {
    const auth = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET
    );
    auth.setCredentials({
      access_token: accessToken,
      refresh_token: refreshToken,
    });

    this.calendar = google.calendar({ version: "v3", auth });
    this.calendarId = calendarId;
  }

  async getAvailableSlots(
    date: Date,
    durationMinutes: number = 30
  ): Promise<TimeSlot[]> {
    const startOfDay = new Date(date);
    startOfDay.setHours(9, 0, 0, 0); // Business hours start

    const endOfDay = new Date(date);
    endOfDay.setHours(17, 0, 0, 0); // Business hours end

    // Get existing events
    const events = await this.calendar.events.list({
      calendarId: this.calendarId,
      timeMin: startOfDay.toISOString(),
      timeMax: endOfDay.toISOString(),
      singleEvents: true,
      orderBy: "startTime",
    });

    const busySlots =
      events.data.items?.map((event) => ({
        start: new Date(event.start?.dateTime || event.start?.date || ""),
        end: new Date(event.end?.dateTime || event.end?.date || ""),
      })) || [];

    // Calculate free slots
    const freeSlots: TimeSlot[] = [];
    let currentTime = new Date(startOfDay);

    for (const busy of busySlots) {
      if (currentTime < busy.start) {
        // Check if the gap is long enough
        const gapMinutes =
          (busy.start.getTime() - currentTime.getTime()) / 60000;
        if (gapMinutes >= durationMinutes) {
          let slotStart = new Date(currentTime);
          while (
            slotStart.getTime() + durationMinutes * 60000 <=
            busy.start.getTime()
          ) {
            freeSlots.push({
              start: new Date(slotStart),
              end: new Date(slotStart.getTime() + durationMinutes * 60000),
            });
            slotStart = new Date(
              slotStart.getTime() + durationMinutes * 60000
            );
          }
        }
      }
      currentTime = new Date(
        Math.max(currentTime.getTime(), busy.end.getTime())
      );
    }

    // Add remaining time until end of business hours
    if (currentTime < endOfDay) {
      let slotStart = new Date(currentTime);
      while (
        slotStart.getTime() + durationMinutes * 60000 <=
        endOfDay.getTime()
      ) {
        freeSlots.push({
          start: new Date(slotStart),
          end: new Date(slotStart.getTime() + durationMinutes * 60000),
        });
        slotStart = new Date(slotStart.getTime() + durationMinutes * 60000);
      }
    }

    return freeSlots;
  }

  async createBooking(request: BookingRequest): Promise<BookingResult> {
    const event = await this.calendar.events.insert({
      calendarId: this.calendarId,
      conferenceDataVersion: 1,
      requestBody: {
        summary: request.title,
        description: request.description,
        start: { dateTime: request.startTime.toISOString() },
        end: { dateTime: request.endTime.toISOString() },
        attendees: request.attendeeEmail
          ? [
              {
                email: request.attendeeEmail,
                displayName: request.attendeeName,
              },
            ]
          : undefined,
        conferenceData: {
          createRequest: {
            requestId: `leadflow-${Date.now()}`,
            conferenceSolutionKey: { type: "hangoutsMeet" },
          },
        },
      },
    });

    return {
      eventId: event.data.id || "",
      meetingLink: event.data.hangoutLink || undefined,
      htmlLink: event.data.htmlLink || undefined,
    };
  }

  async cancelBooking(eventId: string): Promise<void> {
    await this.calendar.events.delete({
      calendarId: this.calendarId,
      eventId,
    });
  }
}

// ─── OUTLOOK CALENDAR ─────────────────────────────────────────

export class OutlookCalendarClient implements CalendarClient {
  private accessToken: string;
  private baseUrl = "https://graph.microsoft.com/v1.0";

  constructor(accessToken: string) {
    this.accessToken = accessToken;
  }

  private async fetch(path: string, options?: RequestInit) {
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        "Content-Type": "application/json",
        ...options?.headers,
      },
    });
    if (!response.ok) {
      throw new Error(`Outlook API error: ${response.statusText}`);
    }
    return response.json();
  }

  async getAvailableSlots(
    date: Date,
    durationMinutes: number = 30
  ): Promise<TimeSlot[]> {
    const startOfDay = new Date(date);
    startOfDay.setHours(9, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(17, 0, 0, 0);

    const data = await this.fetch(
      `/me/calendarview?startDateTime=${startOfDay.toISOString()}&endDateTime=${endOfDay.toISOString()}&$select=start,end`
    );

    const busySlots = data.value.map((event: any) => ({
      start: new Date(event.start.dateTime + "Z"),
      end: new Date(event.end.dateTime + "Z"),
    }));

    // Same slot calculation logic as Google
    const freeSlots: TimeSlot[] = [];
    let currentTime = new Date(startOfDay);

    for (const busy of busySlots) {
      if (currentTime < busy.start) {
        let slotStart = new Date(currentTime);
        while (
          slotStart.getTime() + durationMinutes * 60000 <=
          busy.start.getTime()
        ) {
          freeSlots.push({
            start: new Date(slotStart),
            end: new Date(slotStart.getTime() + durationMinutes * 60000),
          });
          slotStart = new Date(slotStart.getTime() + durationMinutes * 60000);
        }
      }
      currentTime = new Date(
        Math.max(currentTime.getTime(), busy.end.getTime())
      );
    }

    if (currentTime < endOfDay) {
      let slotStart = new Date(currentTime);
      while (
        slotStart.getTime() + durationMinutes * 60000 <=
        endOfDay.getTime()
      ) {
        freeSlots.push({
          start: new Date(slotStart),
          end: new Date(slotStart.getTime() + durationMinutes * 60000),
        });
        slotStart = new Date(slotStart.getTime() + durationMinutes * 60000);
      }
    }

    return freeSlots;
  }

  async createBooking(request: BookingRequest): Promise<BookingResult> {
    const data = await this.fetch("/me/events", {
      method: "POST",
      body: JSON.stringify({
        subject: request.title,
        body: {
          contentType: "text",
          content: request.description || "",
        },
        start: {
          dateTime: request.startTime.toISOString(),
          timeZone: "UTC",
        },
        end: {
          dateTime: request.endTime.toISOString(),
          timeZone: "UTC",
        },
        attendees: request.attendeeEmail
          ? [
              {
                emailAddress: {
                  address: request.attendeeEmail,
                  name: request.attendeeName,
                },
                type: "required",
              },
            ]
          : [],
        isOnlineMeeting: true,
        onlineMeetingProvider: "teamsForBusiness",
      }),
    });

    return {
      eventId: data.id,
      meetingLink: data.onlineMeeting?.joinUrl,
      htmlLink: data.webLink,
    };
  }

  async cancelBooking(eventId: string): Promise<void> {
    await this.fetch(`/me/events/${eventId}`, { method: "DELETE" });
  }
}

export class MockCalendarClient implements CalendarClient {
  async getAvailableSlots(
    date: Date,
    durationMinutes: number = 30
  ): Promise<TimeSlot[]> {
    const base = new Date(date);
    base.setHours(10, 0, 0, 0);

    return Array.from({ length: 6 }).map((_, index) => {
      const start = new Date(base.getTime() + index * durationMinutes * 60000);
      return {
        start,
        end: new Date(start.getTime() + durationMinutes * 60000),
      };
    });
  }

  async createBooking(request: BookingRequest): Promise<BookingResult> {
    const id = `mock_cal_${Date.now()}`;
    return {
      eventId: id,
      meetingLink: `https://meet.mock.local/${id}`,
      htmlLink: `https://calendar.mock.local/event/${id}`,
    };
  }

  async cancelBooking(): Promise<void> {
    return;
  }
}

// ─── FACTORY ──────────────────────────────────────────────────

export function createCalendarClient(
  provider: CalendarProvider,
  accessToken: string,
  refreshToken?: string | null,
  calendarId?: string
): CalendarClient {
  if (shouldUseMockService(accessToken) || shouldUseMockService(calendarId)) {
    return new MockCalendarClient();
  }

  switch (provider) {
    case "GOOGLE":
      return new GoogleCalendarClient(
        accessToken,
        refreshToken || null,
        calendarId || "primary"
      );
    case "OUTLOOK":
      return new OutlookCalendarClient(accessToken);
    case "CALENDLY":
      throw new Error("Calendly integration is not yet available. Please use Google Calendar or Outlook instead.");
    default:
      throw new Error(`Unsupported calendar provider: ${provider}`);
  }
}
