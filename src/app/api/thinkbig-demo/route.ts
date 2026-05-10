import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

import { getCurrentUser } from "@/lib/session";

type DemoLeadRow = {
  id: string;
  phone: string | null;
  name: string | null;
  intent: string | null;
  property_type: string | null;
  location_pref: string | null;
  budget: string | null;
  timeline: string | null;
  conversation_stage: number | null;
  lead_quality: string | null;
  handoff_ready: boolean | null;
  meeting_booked: boolean | null;
  site_visit_date: string | null;
  site_visit_status: string | null;
  assigned_agent: string | null;
  lead_summary: string | null;
  crm_notes: string | null;
  next_action: string | null;
  next_action_at: string | null;
  last_interaction_at: string | null;
  last_interaction_channel: string | null;
  last_call_status: string | null;
  call_outcome: string | null;
  call_summary: string | null;
  recording_url: string | null;
  conversion_status: string | null;
  deal_stage: string | null;
  revenue_amount: number | null;
  revenue_currency: string | null;
  nurture_status: string | null;
  nurture_step: number | null;
  nurture_last_sent_at: string | null;
  message_count: number | null;
  call_event_count: number | null;
};

function getSupabaseClient() {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    "";
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";

  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase environment is not configured for the ThinkBig demo view." },
      { status: 500 }
    );
  }

  const { data, error } = await supabase
    .from("thinkbig_owner_demo_dashboard")
    .select("*")
    .order("last_interaction_at", { ascending: false, nullsFirst: false })
    .order("updated_at", { ascending: false, nullsFirst: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const leads = (data || []) as DemoLeadRow[];
  const totalRevenue = leads.reduce(
    (sum, lead) => sum + Number(lead.revenue_amount || 0),
    0
  );
  const hotLeads = leads.filter((lead) => lead.lead_quality === "hot").length;
  const bookedVisits = leads.filter((lead) => lead.meeting_booked).length;
  const nurtureActive = leads.filter(
    (lead) => lead.nurture_status === "active" && !lead.meeting_booked
  ).length;
  const consultantQueue = leads.filter(
    (lead) => lead.handoff_ready && !lead.meeting_booked
  ).length;

  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    metrics: {
      totalLeads: leads.length,
      hotLeads,
      bookedVisits,
      nurtureActive,
      consultantQueue,
      totalRevenue,
      currency: leads.find((lead) => lead.revenue_currency)?.revenue_currency || "INR",
    },
    leads,
  });
}
