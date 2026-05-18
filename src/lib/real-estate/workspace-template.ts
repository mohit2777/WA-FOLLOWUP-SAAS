import type {
  WorkspaceAgentArchitecture,
  WorkspaceBusinessProfile,
} from "@/lib/workspace-profile";

export const realEstateWorkspaceBusinessProfile: WorkspaceBusinessProfile = {
  description:
    "Real-estate sales and advisory agency focused on converting property inquiries into qualified calls and site visits.",
  businessType: "Real-estate sales and advisory agency",
  targetAudience:
    "Home buyers, property investors, tenants, sellers, landlords, and NRI buyers when supported by the agency.",
  offerSummary:
    "Shortlist suitable properties, answer approved project questions, share brochures and floor plans, arrange sales calls or site visits, and connect serious leads with a human advisor.",
  valueProposition:
    "Respond instantly, qualify each property lead, follow up consistently, and show agents which buyers to call first.",
  toneGuidelines:
    "Warm, concise, advisory, professional, and not pushy. Ask one or two useful questions at a time.",
  bookingInstructions:
    "Book a call or site visit when the lead shows intent and gives a preferred time/day. If date or time is missing, ask for it first and make clear that a human team member may confirm exact availability.",
  escalationInstructions:
    "Escalate to a human for negotiation, exact live availability, legal or payment commitments, complaints, high-value leads, or explicit requests for an agent.",
  prohibitedClaims: [
    "Guaranteed appreciation",
    "Guaranteed rental yield",
    "Guaranteed loan approval",
    "Exact live availability without approved knowledge",
    "Exact price or discount without approved knowledge",
    "Legal title or compliance guarantees",
  ],
  supportedLanguages: ["English", "Hindi"],
  timezone: "Asia/Kolkata",
};

export const realEstateAgentArchitectureDefaults: WorkspaceAgentArchitecture = {
  orchestration: {
    useLeadMemory: true,
    useKnowledgeBase: true,
    useBusinessAssets: true,
    useTemporalContext: true,
    requireApprovedTemplateOutside24h: true,
  },
  whatsappQualification: {
    enabled: true,
    allowKnowledgeBaseLookup: true,
    allowAssetSelection: true,
    allowAutoBooking: true,
    allowSequenceEnrollment: true,
    allowHumanHandoff: true,
    allowCrmSyncOnQualified: true,
  },
  whatsappFollowUp: {
    enabled: true,
    allowAiGeneratedFreeText: true,
    allowTemplateVariableGeneration: true,
    allowAssetSelection: true,
    allowTemplateSendOutside24h: true,
    allowHumanHandoff: true,
  },
  vapiVoice: {
    enabled: true,
    allowKnowledgeBaseTool: true,
    allowBookingTool: true,
    allowHumanHandoffTool: true,
    allowLeadStatusTool: true,
    allowEndCallTool: true,
  },
};

export const realEstateKnowledgeDocumentLabels = [
  "project_inventory",
  "pricing_and_payment_plan",
  "floor_plans",
  "brochure_text",
  "location_and_connectivity",
  "amenities",
  "developer_or_agency_profile",
  "faq",
  "site_visit_process",
  "loan_and_financing",
  "legal_and_disclaimer",
  "objection_handling",
  "nri_buyer_info",
  "rental_or_property_management",
] as const;

export const realEstateAssetTags = [
  "brochure",
  "floor_plan",
  "location_map",
  "project_photo",
  "amenities",
  "payment_plan",
  "master_plan",
  "unit_plan",
  "logo",
  "site_photo",
  "interior",
  "exterior",
] as const;
