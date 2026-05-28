const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function read(relativePath) {
  return fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
}

test("booking service owns create, status, reschedule, and side effects", () => {
  const service = read("src/lib/services/booking.ts");

  assert.match(service, /export async function bookLeadUsingCalendar/);
  assert.match(service, /export async function updateBookingOperationalStatus/);
  assert.match(service, /export async function rescheduleBooking/);
  assert.match(service, /clearBookedLeadStatusIfNoFutureBooking/);
  assert.match(service, /cancelExternalCalendarEventIfPossible/);
  assert.match(service, /createReplacementCalendarEvent/);
  assert.match(service, /recordLeadTimelineEvent/);
  assert.match(service, /refreshLeadMemory/);
  assert.match(service, /evaluateAndApplyLeadRouting/);
  assert.match(service, /syncLeadToCrm/);
  assert.match(service, /BOOKING_UPDATED/);
  assert.match(service, /calendarSyncStatus/);
});

test("booking APIs delegate to booking service instead of writing booking state", () => {
  const listRoute = read("src/app/api/bookings/route.ts");
  const actionRoute = read("src/app/api/bookings/[id]/route.ts");
  const audit = read("src/lib/audit.ts");

  assert.match(listRoute, /export async function POST/);
  assert.match(listRoute, /bookLeadUsingCalendar/);
  assert.match(listRoute, /getBookingOperationsView/);
  assert.match(listRoute, /source:\s*"MANUAL"/);
  assert.match(listRoute, /booking\.create/);
  assert.doesNotMatch(listRoute, /prisma\.booking\.(create|update|updateMany)/);

  assert.match(actionRoute, /export async function PATCH/);
  assert.match(actionRoute, /updateBookingOperationalStatus/);
  assert.match(actionRoute, /rescheduleBooking/);
  assert.match(actionRoute, /booking\.status_update/);
  assert.match(actionRoute, /booking\.reschedule/);
  assert.doesNotMatch(actionRoute, /prisma\.booking/);

  assert.match(audit, /"booking\.create"/);
  assert.match(audit, /"booking\.status_update"/);
  assert.match(audit, /"booking\.reschedule"/);
});

test("dashboard booking operations show calendar state and operational actions", () => {
  const bookingsPage = read("src/app/(dashboard)/dashboard/bookings/page.tsx");
  const leadDetail = read("src/app/(dashboard)/dashboard/leads/[id]/page.tsx");
  const consultantDesk = read("src/app/(dashboard)/dashboard/consultant/page.tsx");

  assert.match(bookingsPage, /\/api\/leads\?limit=100/);
  assert.match(bookingsPage, /\/api\/bookings/);
  assert.match(bookingsPage, /Create Manual Booking/);
  assert.match(bookingsPage, /Reschedule/);
  assert.match(bookingsPage, /No-show/);
  assert.match(bookingsPage, /Cancel/);
  assert.match(bookingsPage, /Local only/);
  assert.match(bookingsPage, /Calendar sync failed/);
  assert.match(bookingsPage, /SYNCED_WITH_OLD_EVENT_CANCEL_FAILED/);

  assert.match(leadDetail, /\/dashboard\/bookings\?leadId=\$\{lead\.id\}/);
  assert.match(leadDetail, /describeBookingCalendarState/);
  assert.match(leadDetail, /App-owned booking records for this lead/);

  assert.match(consultantDesk, /formatConsultantBookingValue/);
  assert.match(consultantDesk, /calendar sync failed/);
  assert.match(consultantDesk, /Local only/);
});
