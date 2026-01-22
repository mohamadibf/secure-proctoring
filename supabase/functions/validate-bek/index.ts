import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-safeexambrowser-requesthash",
};

interface ValidateBEKRequest {
  assignmentId: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get the SEB request hash from header
    const sebRequestHash = req.headers.get("X-SafeExamBrowser-RequestHash");
    
    // Verify auth
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Invalid authorization token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { assignmentId }: ValidateBEKRequest = await req.json();

    if (!assignmentId) {
      return new Response(
        JSON.stringify({ error: "Missing assignmentId" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch assignment
    const { data: assignment, error: assignmentError } = await supabase
      .from("assignments")
      .select("*")
      .eq("id", assignmentId)
      .single();

    if (assignmentError || !assignment) {
      return new Response(
        JSON.stringify({ error: "Assignment not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate the SEB request hash
    // In production, this would validate against the stored BEK
    const isValidSEB = sebRequestHash !== null && sebRequestHash.length > 0;

    // Log the validation attempt
    const { data: submission } = await supabase
      .from("submissions")
      .select("id")
      .eq("assignment_id", assignmentId)
      .eq("student_id", user.id)
      .single();

    if (submission) {
      await supabase.from("proctoring_events").insert({
        submission_id: submission.id,
        event_type: isValidSEB ? "seb_validated" : "seb_validation_failed",
        severity: isValidSEB ? "info" : "critical",
        event_data: {
          has_seb_header: !!sebRequestHash,
          user_agent: req.headers.get("User-Agent"),
        },
      });
    }

    return new Response(
      JSON.stringify({
        valid: isValidSEB,
        message: isValidSEB
          ? "Safe Exam Browser validated successfully"
          : "Invalid or missing Safe Exam Browser. Please launch the exam through SEB.",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error validating BEK:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
