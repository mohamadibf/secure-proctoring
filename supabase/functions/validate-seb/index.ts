import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-safeexambrowser-configkeyhash, x-safeexambrowser-requesthash",
};

/**
 * Validates Safe Exam Browser (SEB) headers according to official documentation
 * https://safeexambrowser.org/developer/seb-config-key.html
 *
 * SEB sends two important headers:
 * - X-SafeExamBrowser-ConfigKeyHash: SHA-256 hash of the Config Key
 * - X-SafeExamBrowser-RequestHash: SHA-256 hash of the current request URL + Config Key
 */

interface ValidateSEBRequest {
  assignmentId: string;
  requestUrl: string;
}

// Calculate SHA-256 hash
async function sha256(message: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(message);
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

    // Get SEB headers
    const configKeyHash = req.headers.get("X-SafeExamBrowser-ConfigKeyHash");
    const requestHash = req.headers.get("X-SafeExamBrowser-RequestHash");

    // Verify auth
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header", valid: false }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const token = authHeader.replace("Bearer ", "");
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Invalid authorization token", valid: false }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const { assignmentId, requestUrl }: ValidateSEBRequest = await req.json();

    if (!assignmentId || !requestUrl) {
      return new Response(
        JSON.stringify({ error: "Missing required parameters", valid: false }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Fetch assignment with SEB configuration
    const { data: assignment, error: assignmentError } = await supabase
      .from("assignments")
      .select(
        "id, title, seb_config_key_salt, seb_browser_exam_key, require_webcam",
      )
      .eq("id", assignmentId)
      .single();

    if (assignmentError || !assignment) {
      return new Response(
        JSON.stringify({ error: "Assignment not found", valid: false }),
        {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // If no SEB config is generated yet, reject
    if (!assignment.seb_config_key_salt || !assignment.seb_browser_exam_key) {
      return new Response(
        JSON.stringify({
          error: "SEB configuration not generated for this exam",
          valid: false,
          message:
            "Le fichier .seb n'a pas été généré. Demandez à votre enseignant de générer la configuration SEB.",
        }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Check if SEB headers are present
    if (!configKeyHash || !requestHash) {
      return new Response(
        JSON.stringify({
          error: "Missing SEB headers",
          valid: false,
          message:
            "Cet examen doit être ouvert avec Safe Exam Browser. Téléchargez le fichier .seb fourni par votre enseignant.",
          details: {
            configKeyHash: !!configKeyHash,
            requestHash: !!requestHash,
          },
        }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Validate Config Key Hash
    // The Config Key is derived from the exam URL + salt
    const expectedConfigKey = await sha256(
      requestUrl + assignment.seb_config_key_salt,
    );
    const expectedConfigKeyHash = await sha256(expectedConfigKey);

    if (configKeyHash.toLowerCase() !== expectedConfigKeyHash.toLowerCase()) {
      return new Response(
        JSON.stringify({
          error: "Invalid SEB Config Key",
          valid: false,
          message:
            "Configuration SEB invalide. Assurez-vous d'utiliser le fichier .seb le plus récent.",
        }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Validate Request Hash
    // The Request Hash = SHA-256(request URL + Config Key)
    const expectedRequestHash = await sha256(requestUrl + expectedConfigKey);

    if (requestHash.toLowerCase() !== expectedRequestHash.toLowerCase()) {
      return new Response(
        JSON.stringify({
          error: "Invalid SEB Request Hash",
          valid: false,
          message: "La requête SEB n'est pas valide.",
        }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // All validations passed
    return new Response(
      JSON.stringify({
        valid: true,
        message: "SEB validation successful",
        examTitle: assignment.title,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    console.error("Error validating SEB:", error);
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        valid: false,
        message: "Erreur lors de la validation SEB.",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
