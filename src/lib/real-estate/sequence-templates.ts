import type { Edge, Node } from "reactflow";

export type RealEstateSequenceTemplateKey =
  | "blank"
  | "new_lead_no_reply"
  | "qualified_not_booked"
  | "booked_reminder"
  | "hot_lead_callback"
  | "long_term_nurture";

export type RealEstateSequenceTemplate = {
  key: RealEstateSequenceTemplateKey;
  name: string;
  description: string;
  badge: string;
  recommendedDefault?: boolean;
  flowData: {
    nodes: Node[];
    edges: Edge[];
  };
};

function edge(id: string, source: string, target: string): Edge {
  return {
    id,
    source,
    target,
    type: "smoothstep",
    animated: true,
  };
}

export const BLANK_SEQUENCE_TEMPLATE: RealEstateSequenceTemplate = {
  key: "blank",
  name: "Blank Sequence",
  description: "Start with only a trigger and build the flow yourself.",
  badge: "Custom",
  flowData: {
    nodes: [
      {
        id: "trigger-1",
        type: "trigger",
        position: { x: 250, y: 50 },
        data: { label: "Lead enters sequence" },
      },
    ],
    edges: [],
  },
};

export const REAL_ESTATE_SEQUENCE_TEMPLATES: RealEstateSequenceTemplate[] = [
  {
    key: "new_lead_no_reply",
    name: "New Lead No Reply",
    description:
      "For inbound WhatsApp leads who need one nudge before a voice callback.",
    badge: "Default",
    recommendedDefault: true,
    flowData: {
      nodes: [
        {
          id: "trigger",
          type: "trigger",
          position: { x: 120, y: 80 },
          data: { label: "Priya asked a qualifier" },
        },
        {
          id: "wait_15m",
          type: "wait",
          position: { x: 120, y: 210 },
          data: { label: "Wait 15m", days: 0, hours: 0, minutes: 15 },
        },
        {
          id: "nudge_message",
          type: "sendMessage",
          position: { x: 120, y: 350 },
          data: {
            label: "WhatsApp nudge",
            message:
              "Hi {{name}}, just checking if you want help with buying, renting, or property management. Reply with your budget/location and I will continue.",
          },
        },
        {
          id: "wait_2h",
          type: "wait",
          position: { x: 120, y: 500 },
          data: { label: "Wait 2h", days: 0, hours: 2, minutes: 0 },
        },
        {
          id: "ai_call",
          type: "aiCall",
          position: { x: 120, y: 650 },
          data: { label: "AI callback" },
        },
      ],
      edges: [
        edge("trigger-wait-15m", "trigger", "wait_15m"),
        edge("wait-15m-nudge", "wait_15m", "nudge_message"),
        edge("nudge-wait-2h", "nudge_message", "wait_2h"),
        edge("wait-2h-call", "wait_2h", "ai_call"),
      ],
    },
  },
  {
    key: "qualified_not_booked",
    name: "Qualified, Not Booked",
    description:
      "For leads with enough data points but no appointment or site visit yet.",
    badge: "Sales",
    flowData: {
      nodes: [
        {
          id: "trigger",
          type: "trigger",
          position: { x: 140, y: 80 },
          data: { label: "Lead qualified" },
        },
        {
          id: "wait_30m",
          type: "wait",
          position: { x: 140, y: 210 },
          data: { label: "Wait 30m", days: 0, hours: 0, minutes: 30 },
        },
        {
          id: "booking_prompt",
          type: "sendMessage",
          position: { x: 140, y: 350 },
          data: {
            label: "Ask for booking",
            message:
              "Hi {{name}}, based on your requirement, our team can help shortlist the right options. Would today or tomorrow work for a quick call/site visit discussion?",
          },
        },
        {
          id: "wait_4h",
          type: "wait",
          position: { x: 140, y: 500 },
          data: { label: "Wait 4h", days: 0, hours: 4, minutes: 0 },
        },
        {
          id: "asset_follow_up",
          type: "sendMessage",
          position: { x: 140, y: 650 },
          data: {
            label: "Offer shortlist",
            message:
              "I can send 2-3 suitable options for your budget and location. Reply with your preferred time and Priya will coordinate the next step.",
          },
        },
        {
          id: "wait_20h",
          type: "wait",
          position: { x: 140, y: 800 },
          data: { label: "Wait 20h", days: 0, hours: 20, minutes: 0 },
        },
        {
          id: "ai_call",
          type: "aiCall",
          position: { x: 140, y: 950 },
          data: { label: "AI callback" },
        },
      ],
      edges: [
        edge("trigger-wait-30m", "trigger", "wait_30m"),
        edge("wait-30m-booking", "wait_30m", "booking_prompt"),
        edge("booking-wait-4h", "booking_prompt", "wait_4h"),
        edge("wait-4h-asset", "wait_4h", "asset_follow_up"),
        edge("asset-wait-20h", "asset_follow_up", "wait_20h"),
        edge("wait-20h-call", "wait_20h", "ai_call"),
      ],
    },
  },
  {
    key: "booked_reminder",
    name: "Booked Call / Visit Reminder",
    description:
      "For leads who already have a call or site visit booked and need a simple reminder.",
    badge: "Booking",
    flowData: {
      nodes: [
        {
          id: "trigger",
          type: "trigger",
          position: { x: 160, y: 80 },
          data: { label: "Booking created" },
        },
        {
          id: "confirmation",
          type: "sendMessage",
          position: { x: 160, y: 220 },
          data: {
            label: "Confirm booking",
            message:
              "Hi {{name}}, your call/site visit is noted. Our consultant will connect with you as scheduled.",
          },
        },
        {
          id: "same_day_reminder",
          type: "scheduledMessage",
          position: { x: 160, y: 380 },
          data: {
            label: "Reminder at 10:00",
            days: 0,
            time: "10:00",
            message:
              "Hi {{name}}, reminder for your scheduled real-estate discussion today. Reply here if you need to change the time.",
          },
        },
        {
          id: "end",
          type: "end",
          position: { x: 160, y: 540 },
          data: { label: "End" },
        },
      ],
      edges: [
        edge("trigger-confirmation", "trigger", "confirmation"),
        edge("confirmation-reminder", "confirmation", "same_day_reminder"),
        edge("reminder-end", "same_day_reminder", "end"),
      ],
    },
  },
  {
    key: "hot_lead_callback",
    name: "Hot Lead Fast Callback",
    description:
      "For high-score leads where the safest next step is a fast voice callback.",
    badge: "Hot",
    flowData: {
      nodes: [
        {
          id: "trigger",
          type: "trigger",
          position: { x: 180, y: 80 },
          data: { label: "Hot lead detected" },
        },
        {
          id: "wait_15m",
          type: "wait",
          position: { x: 180, y: 220 },
          data: { label: "Wait 15m", days: 0, hours: 0, minutes: 15 },
        },
        {
          id: "ai_call",
          type: "aiCall",
          position: { x: 180, y: 370 },
          data: { label: "AI callback" },
        },
      ],
      edges: [
        edge("trigger-wait-15m", "trigger", "wait_15m"),
        edge("wait-15m-call", "wait_15m", "ai_call"),
      ],
    },
  },
  {
    key: "long_term_nurture",
    name: "Long-Term Nurture",
    description:
      "For colder leads. Sends one useful follow-up later without aggressive calling.",
    badge: "Nurture",
    flowData: {
      nodes: [
        {
          id: "trigger",
          type: "trigger",
          position: { x: 170, y: 80 },
          data: { label: "Nurture lead" },
        },
        {
          id: "weekly_note",
          type: "scheduledMessage",
          position: { x: 170, y: 240 },
          data: {
            label: "After 7d at 11:00",
            days: 7,
            time: "11:00",
            message:
              "Hi {{name}}, sharing a quick real-estate update. If your budget, location, or timeline has changed, reply here and Priya will shortlist better options.",
          },
        },
        {
          id: "end",
          type: "end",
          position: { x: 170, y: 400 },
          data: { label: "End" },
        },
      ],
      edges: [
        edge("trigger-weekly-note", "trigger", "weekly_note"),
        edge("weekly-note-end", "weekly_note", "end"),
      ],
    },
  },
];

export const SEQUENCE_CREATE_TEMPLATES = [
  BLANK_SEQUENCE_TEMPLATE,
  ...REAL_ESTATE_SEQUENCE_TEMPLATES,
];

export function getSequenceCreateTemplate(
  key: RealEstateSequenceTemplateKey
): RealEstateSequenceTemplate {
  return (
    SEQUENCE_CREATE_TEMPLATES.find((template) => template.key === key) ||
    BLANK_SEQUENCE_TEMPLATE
  );
}
