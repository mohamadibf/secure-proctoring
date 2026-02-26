import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface SEBConfigRequest {
  assignmentId: string;
}

function normalizeBaseUrl(url: string): string {
  return url.replace(/\/+$/, "");
}

function isValidPublicHttpUrl(urlString: string): boolean {
  try {
    const url = new URL(urlString);
    if (!["http:", "https:"].includes(url.protocol)) return false;

    const host = url.hostname.toLowerCase();
    const isLocalHost =
      host === "localhost" || host === "127.0.0.1" || host === "::1";

    return !isLocalHost;
  } catch {
    return false;
  }
}

function getExamBaseUrl(req: Request): string {
  const configuredBaseUrl =
    Deno.env.get("EXAM_URL") ||
    Deno.env.get("APP_URL") ||
    Deno.env.get("FRONTEND_URL") ||
    Deno.env.get("SITE_URL");

  if (configuredBaseUrl && isValidPublicHttpUrl(configuredBaseUrl)) {
    return normalizeBaseUrl(configuredBaseUrl);
  }

  const originHeader = req.headers.get("origin");
  if (originHeader && isValidPublicHttpUrl(originHeader)) {
    try {
      const originUrl = new URL(originHeader);
      return normalizeBaseUrl(originUrl.origin);
    } catch {
      // Ignore invalid origin header
    }
  }

  const refererHeader = req.headers.get("referer");
  if (refererHeader && isValidPublicHttpUrl(refererHeader)) {
    try {
      const refererUrl = new URL(refererHeader);
      return normalizeBaseUrl(refererUrl.origin);
    } catch {
      // Ignore invalid referer header
    }
  }

  return "https://secure-proctoring-suite.vercel.app";
}

/**
 * Generate SEB configuration according to official documentation
 * https://safeexambrowser.org/developer/seb-config-key.html
 *
 * Config Key generation:
 * 1. Generate a random salt (UUID)
 * 2. Config Key = SHA-256(exam URL + salt)
 * 3. Browser Exam Key (BEK) = SHA-256(exam URL + Config Key)
 * 4. Store salt and BEK in database for validation
 */

// Calculate SHA-256 hash
async function sha256(message: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(message);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Create a proper .seb file according to SEB documentation
 * Format for unencrypted .seb files:
 * 1. Compress XML plist with gzip
 * 2. Add "plnd" prefix (4 bytes)
 * 3. Compress again with gzip
 *
 * Reference: https://safeexambrowser.org/developer/seb-file-format.html
 */
async function gzipCompress(data: Uint8Array): Promise<Uint8Array> {
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(data);
      controller.close();
    },
  });

  const compressedStream = stream.pipeThrough(new CompressionStream("gzip"));

  const chunks: Uint8Array[] = [];
  const reader = compressedStream.getReader();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }

  // Combine all chunks
  const totalLength = chunks.reduce((acc, chunk) => acc + chunk.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }

  return result;
}

async function createSEBFile(plistXml: string): Promise<Uint8Array> {
  const encoder = new TextEncoder();

  // Step 1: Convert XML to bytes
  const xmlBytes = encoder.encode(plistXml);

  // Step 2: Gzip compress the XML data
  const gzippedXml = await gzipCompress(xmlBytes);

  // Step 3: Add "plnd" prefix (plain data, 4 bytes UTF-8)
  const prefix = encoder.encode("plnd");
  const prefixedData = new Uint8Array(prefix.length + gzippedXml.length);
  prefixedData.set(prefix, 0);
  prefixedData.set(gzippedXml, prefix.length);

  // Step 4: Gzip compress the final data (prefix + gzipped XML)
  const finalSebFile = await gzipCompress(prefixedData);

  return finalSebFile;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

    // Verify auth
    const authHeader =
      req.headers.get("Authorization") || req.headers.get("authorization");
    console.log("Auth header present:", !!authHeader);

    if (!authHeader) {
      console.error("Missing authorization header");
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token || token === "undefined" || token === "null") {
      console.error("Invalid bearer token format");
      return new Response(
        JSON.stringify({ error: "Invalid authorization token format" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    console.log("Token extracted, length:", token.length);

    let user = null;
    let authErrorMessage: string | undefined;

    const { data: primaryAuthData, error: primaryAuthError } =
      await supabase.auth.getUser(token);

    user = primaryAuthData.user;
    authErrorMessage = primaryAuthError?.message;

    if (!user && supabaseAnonKey) {
      const authClient = createClient(supabaseUrl, supabaseAnonKey, {
        global: {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      });

      const { data: fallbackAuthData, error: fallbackAuthError } =
        await authClient.auth.getUser();

      if (fallbackAuthData.user) {
        user = fallbackAuthData.user;
        authErrorMessage = undefined;
      } else if (fallbackAuthError) {
        authErrorMessage = fallbackAuthError.message;
      }
    }

    if (!user) {
      console.error("Auth error:", authErrorMessage || "No user found");
      return new Response(
        JSON.stringify({
          error: "Invalid authorization token",
          details: authErrorMessage,
        }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    console.log("User authenticated:", user.id, user.email);

    const { assignmentId }: SEBConfigRequest = await req.json();
    console.log("Assignment ID:", assignmentId);

    if (!assignmentId) {
      return new Response(JSON.stringify({ error: "Missing assignmentId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch assignment
    const { data: assignment, error: assignmentError } = await supabase
      .from("assignments")
      .select("*, courses(*)")
      .eq("id", assignmentId)
      .single();

    console.log(
      "Assignment found:",
      !!assignment,
      "Error:",
      assignmentError?.message,
    );

    if (assignmentError || !assignment) {
      return new Response(JSON.stringify({ error: "Assignment not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify that the user is either the professor OR an enrolled student
    const isProfessor = assignment.professor_id === user.id;
    console.log("Is professor:", isProfessor);

    if (!isProfessor) {
      // Check if user is enrolled in the course
      console.log("Checking enrollment for course:", assignment.course_id);

      const { data: enrollment, error: enrollmentError } = await supabase
        .from("course_enrollments")
        .select("id")
        .eq("course_id", assignment.course_id)
        .eq("student_id", user.id)
        .limit(1)
        .maybeSingle();

      console.log(
        "Enrollment found:",
        !!enrollment,
        "Error:",
        enrollmentError?.message,
      );

      if (enrollmentError || !enrollment) {
        return new Response(
          JSON.stringify({
            error:
              "Unauthorized: You must be enrolled in this course to download the SEB configuration",
            details: enrollmentError?.message,
          }),
          {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
    }

    console.log("Authorization successful, generating SEB config...");

    // Generate Config Key according to SEB documentation
    // Step 1: Generate a random salt (UUID)
    const salt = crypto.randomUUID();

    // Step 2: Construct exam URL
    const baseUrl = getExamBaseUrl(req);
    const examUrl = `${baseUrl}/exam/${assignmentId}`;
    console.log("SEB exam URL:", examUrl);

    // Step 3: Calculate Config Key = SHA-256(exam URL + salt)
    const configKey = await sha256(examUrl + salt);

    // Step 4: Calculate Browser Exam Key (BEK) = SHA-256(exam URL + Config Key)
    const browserExamKey = await sha256(examUrl + configKey);

    // Store the salt and BEK for later validation
    const { error: updateError } = await supabase
      .from("assignments")
      .update({
        seb_config_key_salt: salt,
        seb_browser_exam_key: browserExamKey,
        seb_config_generated_at: new Date().toISOString(),
      })
      .eq("id", assignmentId);

    if (updateError) {
      console.error("Error storing SEB keys:", updateError);
      // Continue anyway, keys will be regenerated on next attempt
    }

    // Generate SEB configuration according to official documentation
    // Reference: https://safeexambrowser.org/developer/seb-config-key.html
    const sebConfig = {
      // Exam identification
      originatorVersion: "SecureExam Suite 1.0",
      startURL: examUrl,
      browserExamKey: browserExamKey,

      // Config Key for validation (hash sent in headers)
      sendBrowserExamKey: true,
      examKeySalt: configKey.slice(0, 32), // Use part of config key as additional salt

      // Purpose: starting an exam (0 = starting exam, 1 = configuring client)
      sebConfigPurpose: 0,

      // Quit settings
      allowQuit: false,
      quitURLConfirm: false,
      ignoreExitKeys: true,
      hashedQuitPassword: "",

      // Browser settings - très restrictif pour les examens
      browserWindowAllowReload: false,
      browserWindowShowURL: false,
      browserWindowShowReloadWarning: true,
      newBrowserWindowAllowReload: false,
      newBrowserWindowShowURL: false,
      showTaskBar: false,
      showInputLanguage: false,
      enableBrowserWindowToolbar: false,
      hideBrowserWindowToolbar: true,
      showMenuBar: false,
      enableTouchExit: false,

      // Security settings - maximum security
      allowSwitchToApplications: false,
      allowFlashFullscreen: false,
      allowPDFReaderToolbar: false,
      allowSpellCheck: false,
      allowDictionaryLookup: false,
      allowScreenSharing: false,
      allowAudioCapture: assignment.require_webcam,
      allowVideoCapture: assignment.require_webcam,
      allowWlan: true, // Needed for internet connection

      // Screen proctoring
      enableScreenProctoring: assignment.require_webcam,
      screenProctoringImageType: 0, // JPEG
      screenProctoringImageInterval: 60, // seconds
      screenProctoringMaximumImages: 50,

      // Application switching detection
      detectStoppedProcess: true,

      // URL filtering - Allow only exam URL
      urlFilterEnable: true,
      urlFilterEnableContentFilter: false,
      urlFilterRules: [
        {
          action: 1, // allow
          active: true,
          expression: `${baseUrl}/exam/*`,
          regex: false,
        },
        {
          action: 1, // allow
          active: true,
          expression: `${baseUrl}/api/*`,
          regex: false,
        },
        {
          action: 1, // allow
          active: true,
          expression: supabaseUrl + "/*",
          regex: false,
        },
        {
          action: 0, // block all others
          active: true,
          expression: "*",
          regex: false,
        },
      ],

      // Proctoring settings
      proctoringEnabled: assignment.require_webcam,

      // Exam metadata
      examTitle: assignment.title,
      examDescription: assignment.description || "",
      examDuration: assignment.duration_minutes,

      // Additional metadata for tracking
      examSessionClearCookiesOnStart: true,
      examSessionClearCookiesOnEnd: true,

      // Keyboard settings
      enableAltEsc: false,
      enableAltTab: false,
      enableCtrlAltDel: false,
      enableEsc: false,
      enableF1: false,
      enableF2: false,
      enableF3: false,
      enableF4: false,
      enableF5: false,
      enableF6: false,
      enableF7: false,
      enableF8: false,
      enableF9: false,
      enableF10: false,
      enableF11: false,
      enableF12: false,
    };

    // Convert to plist format (XML plist for SEB)
    const plistContent = generatePlist(sebConfig);

    // Create proper .seb file with gzip compression and "plnd" prefix
    const sebFileBytes = await createSEBFile(plistContent);

    // Convert to base64 for transmission (binary data)
    const base64SebFile = btoa(String.fromCharCode(...sebFileBytes));

    return new Response(
      JSON.stringify({
        sebConfig: base64SebFile,
        browserExamKey: browserExamKey,
        filename: `${assignment.title.replace(/[^a-z0-9]/gi, "_")}.seb`,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("Error generating SEB config:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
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
