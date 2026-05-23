const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function readLeadRoutingSource() {
  return fs.readFileSync(
    path.join(__dirname, "..", "src", "lib", "services", "lead-routing.ts"),
    "utf8"
  );
}

test("hot or qualified WhatsApp/form leads schedule a forced AI callback", () => {
  const source = readLeadRoutingSource();

  assert.match(source, /const HOT_LEAD_AI_CALL_DELAY_MINUTES = 15;/);
  assert.match(source, /const HOT_LEAD_SCORE_THRESHOLD = 80;/);
  assert.match(
    source,
    /shouldSchedulePriorityAiCall\(snapshot, input\.trigger, qualification\)/
  );
  assert.match(source, /reason: "hot_or_qualified_lead_callback"/);
  assert.match(source, /force: true/);
  assert.match(source, /qualification\?\.shouldTriggerCall === false/);
  assert.match(source, /status: "WAITING_FOR_CALL_RESULT"/);
});

test("scheduled deterministic calls still skip resolved leads and active bookings", () => {
  const source = readLeadRoutingSource();

  assert.match(source, /const force = readBoolean\(body\.force\);/);
  assert.match(
    source,
    /TERMINAL_LEAD_STATUSES\.has\(snapshot\.status\) \|\| hasActiveBooking\(snapshot\)/
  );
  assert.match(source, /if \(!force && isQualifiedEnough\(snapshot\.status, snapshot\.score\)\)/);
  assert.match(source, /status: "CONFIRMED"/);
  assert.match(source, /startTime: \{ gte: new Date\(\) \}/);
});
