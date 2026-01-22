import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SEBConfigRequest {
  assignmentId: string;
}

// Generate a SHA-256 hash for Browser Exam Key
async function generateBEK(examUrl: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(examUrl + salt);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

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

    const { assignmentId }: SEBConfigRequest = await req.json();

    if (!assignmentId) {
      return new Response(
        JSON.stringify({ error: "Missing assignmentId" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch assignment
    const { data: assignment, error: assignmentError } = await supabase
      .from("assignments")
      .select("*, courses(*)")
      .eq("id", assignmentId)
      .single();

    if (assignmentError || !assignment) {
      return new Response(
        JSON.stringify({ error: "Assignment not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Generate a unique salt for this exam
    const salt = crypto.randomUUID();
    const examUrl = `${supabaseUrl.replace("supabase.co", "lovable.app")}/exam/${assignmentId}`;
    const browserExamKey = await generateBEK(examUrl, salt);

    // Store the BEK hash for validation later
    await supabase
      .from("assignments")
      .update({ 
        // Store as JSON metadata - will need migration to add column
      })
      .eq("id", assignmentId);

    // Generate SEB configuration
    const sebConfig = {
      startURL: examUrl,
      browserExamKey: browserExamKey,
      sebConfigPurpose: 0,
      allowQuit: false,
      quitURLConfirm: false,
      ignoreExitKeys: true,
      hashedQuitPassword: "",
      
      // Browser settings
      browserWindowAllowReload: false,
      browserWindowShowURL: false,
      newBrowserWindowAllowReload: false,
      showTaskBar: false,
      showInputLanguage: false,
      enableBrowserWindowToolbar: false,
      
      // Security settings
      allowSwitchToApplications: false,
      allowFlashFullscreen: false,
      allowPDFReaderToolbar: false,
      allowSpellCheck: false,
      allowDictionaryLookup: false,
      
      // Network settings
      urlFilterEnable: true,
      urlFilterEnableContentFilter: false,
      urlFilterRules: [
        {
          action: 1, // allow
          active: true,
          expression: examUrl,
          regex: false,
        },
        {
          action: 0, // block
          active: true,
          expression: "*",
          regex: false,
        },
      ],
      
      // Proctoring settings
      proctoringEnabled: true,
      jitsiMeetEnable: false,
      
      // Exam info
      examTitle: assignment.title,
      examDescription: assignment.description || "",
      duration: assignment.duration_minutes,
    };

    // Convert to plist format (simplified)
    const plistContent = generatePlist(sebConfig);

    // Return as base64 encoded .seb file
    const encoder = new TextEncoder();
    const encodedConfig = btoa(plistContent);

    return new Response(
      JSON.stringify({
        sebConfig: encodedConfig,
        browserExamKey: browserExamKey,
        filename: `${assignment.title.replace(/[^a-z0-9]/gi, "_")}.seb`,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error generating SEB config:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function generatePlist(config: Record<string, unknown>): string {
  const convertValue = (value: unknown): string => {
    if (typeof value === "boolean") {
      return value ? "<true/>" : "<false/>";
    }
    if (typeof value === "number") {
      return Number.isInteger(value) 
        ? `<integer>${value}</integer>` 
        : `<real>${value}</real>`;
    }
    if (typeof value === "string") {
      return `<string>${escapeXml(value)}</string>`;
    }
    if (Array.isArray(value)) {
      return `<array>${value.map(convertValue).join("")}</array>`;
    }
    if (typeof value === "object" && value !== null) {
      return `<dict>${Object.entries(value as Record<string, unknown>)
        .map(([k, v]) => `<key>${k}</key>${convertValue(v)}`)
        .join("")}</dict>`;
    }
    return "<string></string>";
  };

  const escapeXml = (str: string): string => {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  };

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
${Object.entries(config)
  .map(([key, value]) => `<key>${key}</key>${convertValue(value)}`)
  .join("\n")}
</dict>
</plist>`;
}
