// Supabase Edge Function: retry-failed-emails
// Periodically retries failed emails from the queue.
// Schedule via Supabase Dashboard > Edge Functions > Cron (every 5 min)
// Cron: */5 * * * *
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

serve(async () => {
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  // Fetch failed emails that haven't exceeded max_attempts
  const { data: failedEmails, error: fetchError } = await supabase
    .from("email_queue")
    .select("*")
    .in("status", ["failed", "retry"])
    .lt("attempts", 3)
    .order("created_at", { ascending: true })
    .limit(50);

  if (fetchError) {
    console.error("Fetch error:", fetchError);
    return new Response(
      JSON.stringify({ error: "Failed to fetch queue" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!failedEmails || failedEmails.length === 0) {
    return new Response(
      JSON.stringify({ message: "No failed emails to retry", processed: 0 }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }

  let succeeded = 0;
  let failed = 0;

  for (const email of failedEmails) {
    try {
      // Mark as processing
      await supabase
        .from("email_queue")
        .update({
          status: "processing",
          attempts: email.attempts + 1,
          last_attempted_at: new Date().toISOString(),
        })
        .eq("id", email.id);

      // Send via Resend
      const resendResponse = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from: email.from_email,
          to: [email.to_email],
          subject: email.subject,
          html: email.html_body,
        }),
      });

      const resendData = await resendResponse.json();

      if (resendResponse.ok) {
        await supabase
          .from("email_queue")
          .update({
            status: "sent",
            resend_id: resendData.id,
            sent_at: new Date().toISOString(),
          })
          .eq("id", email.id);
        succeeded++;
      } else {
        await supabase
          .from("email_queue")
          .update({
            status: "failed",
            error_message: resendData.message || "Resend API error",
          })
          .eq("id", email.id);
        failed++;
      }
    } catch (error) {
      console.error(`Retry error for ${email.id}:`, error);
      await supabase
        .from("email_queue")
        .update({
          status: "failed",
          error_message: error instanceof Error ? error.message : "Unknown error",
        })
        .eq("id", email.id);
      failed++;
    }
  }

  return new Response(
    JSON.stringify({
      message: "Retry complete",
      total: failedEmails.length,
      succeeded,
      failed,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
});
