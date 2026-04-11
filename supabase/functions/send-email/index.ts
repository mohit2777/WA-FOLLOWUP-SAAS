// Supabase Edge Function: send-email
// Processes email queue requests and sends via Resend API.
// Deploy: supabase functions deploy send-email
//
// This function acts as a queue worker:
// 1. Receives email payloads from the Next.js app
// 2. Stores them in a Supabase `email_queue` table for tracking/retry
// 3. Sends via Resend API
// 4. Updates the queue record with status
//
// Environment variables needed:
//   RESEND_API_KEY - Your Resend API key
//   SUPABASE_URL - Auto-set by Supabase
//   SUPABASE_SERVICE_ROLE_KEY - Auto-set by Supabase

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.46.0";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface EmailPayload {
  from: string;
  to: string;
  subject: string;
  html: string;
}

serve(async (req) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      },
    });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Verify authorization
  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const payload: EmailPayload = await req.json();

    // Validate required fields
    if (!payload.to || !payload.subject || !payload.html) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: to, subject, html" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Initialize Supabase client for queue tracking
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Insert into email_queue for tracking
    const { data: queueRecord, error: insertError } = await supabase
      .from("email_queue")
      .insert({
        to_email: payload.to,
        from_email: payload.from,
        subject: payload.subject,
        html_body: payload.html,
        status: "processing",
        attempts: 1,
      })
      .select("id")
      .single();

    if (insertError) {
      console.error("Queue insert error:", insertError);
      // Continue sending even if queue tracking fails
    }

    // Send email via Resend API
    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: payload.from,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
      }),
    });

    const resendData = await resendResponse.json();

    if (!resendResponse.ok) {
      console.error("Resend API error:", resendData);

      // Update queue record with error
      if (queueRecord?.id) {
        await supabase
          .from("email_queue")
          .update({
            status: "failed",
            error_message: resendData.message || "Unknown Resend error",
            last_attempted_at: new Date().toISOString(),
          })
          .eq("id", queueRecord.id);
      }

      return new Response(
        JSON.stringify({ error: "Failed to send email", details: resendData }),
        { status: 502, headers: { "Content-Type": "application/json" } }
      );
    }

    // Update queue record with success
    if (queueRecord?.id) {
      await supabase
        .from("email_queue")
        .update({
          status: "sent",
          resend_id: resendData.id,
          sent_at: new Date().toISOString(),
        })
        .eq("id", queueRecord.id);
    }

    return new Response(
      JSON.stringify({
        success: true,
        id: resendData.id,
        queueId: queueRecord?.id,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Edge function error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
