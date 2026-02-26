import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface ReminderRequest {
  assignmentId?: string;
  hoursBeforeExam?: number;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) {
      throw new Error("RESEND_API_KEY not configured");
    }

    const resend = new Resend(resendApiKey);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { assignmentId, hoursBeforeExam = 24 }: ReminderRequest = await req.json();

    // Calculate the time window for upcoming exams
    const now = new Date();
    const reminderThreshold = new Date(now.getTime() + hoursBeforeExam * 60 * 60 * 1000);

    // Get assignments that start within the threshold
    let query = supabase
      .from("assignments")
      .select(`
        id,
        title,
        description,
        start_date_time,
        end_date_time,
        duration_minutes,
        course_id,
        courses(
          id,
          title,
          access_code
        )
      `)
      .gt("start_date_time", now.toISOString())
      .lte("start_date_time", reminderThreshold.toISOString());

    if (assignmentId) {
      query = query.eq("id", assignmentId);
    }

    const { data: assignments, error: assignmentsError } = await query;

    if (assignmentsError) {
      throw assignmentsError;
    }

    if (!assignments || assignments.length === 0) {
      return new Response(
        JSON.stringify({ message: "No upcoming exams to remind about" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const emailsSent: string[] = [];
    const errors: string[] = [];

    for (const assignment of assignments) {
      // Get enrolled students for this course
      const { data: enrollments, error: enrollmentsError } = await supabase
        .from("course_enrollments")
        .select(`
          student_id,
          profiles!inner(
            email,
            first_name,
            last_name
          )
        `)
        .eq("course_id", assignment.course_id);

      if (enrollmentsError) {
        errors.push(`Failed to get enrollments for assignment ${assignment.id}: ${enrollmentsError.message}`);
        continue;
      }

      if (!enrollments || enrollments.length === 0) {
        continue;
      }

      // Send reminder to each enrolled student
      for (const enrollment of enrollments) {
        const profile = enrollment.profiles as unknown as { email: string; first_name: string; last_name: string };
        
        if (!profile?.email) continue;

        const examDate = new Date(assignment.start_date_time);
        const formattedDate = examDate.toLocaleDateString("fr-FR", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        });
        const formattedTime = examDate.toLocaleTimeString("fr-FR", {
          hour: "2-digit",
          minute: "2-digit",
        });

        const course = assignment.courses as unknown as { title: string };

        try {
          await resend.emails.send({
            from: "SecureExam Suite <notifications@resend.dev>",
            to: [profile.email],
            subject: `Rappel : Examen "${assignment.title}" - ${formattedDate}`,
            html: `
              <!DOCTYPE html>
              <html>
              <head>
                <meta charset="utf-8">
                <style>
                  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
                  .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                  .header { background: linear-gradient(135deg, #6366f1, #8b5cf6); color: white; padding: 30px; border-radius: 12px 12px 0 0; text-align: center; }
                  .content { background: #f8fafc; padding: 30px; border-radius: 0 0 12px 12px; }
                  .exam-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #6366f1; }
                  .detail-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e2e8f0; }
                  .detail-row:last-child { border-bottom: none; }
                  .label { color: #64748b; font-size: 14px; }
                  .value { font-weight: 600; color: #1e293b; }
                  .cta { display: inline-block; background: #6366f1; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600; margin-top: 20px; }
                  .footer { text-align: center; color: #64748b; font-size: 12px; margin-top: 30px; }
                </style>
              </head>
              <body>
                <div class="container">
                  <div class="header">
                    <h1 style="margin: 0; font-size: 24px;">📚 Rappel d'examen</h1>
                  </div>
                  <div class="content">
                    <p>Bonjour ${profile.first_name || ""},</p>
                    <p>Ceci est un rappel pour votre prochain examen.</p>
                    
                    <div class="exam-details">
                      <h2 style="margin-top: 0; color: #1e293b;">${assignment.title}</h2>
                      <div class="detail-row">
                        <span class="label">Cours</span>
                        <span class="value">${course?.title || "N/A"}</span>
                      </div>
                      <div class="detail-row">
                        <span class="label">Date</span>
                        <span class="value">${formattedDate}</span>
                      </div>
                      <div class="detail-row">
                        <span class="label">Heure</span>
                        <span class="value">${formattedTime}</span>
                      </div>
                      <div class="detail-row">
                        <span class="label">Durée</span>
                        <span class="value">${assignment.duration_minutes} minutes</span>
                      </div>
                    </div>
                    
                    <p><strong>Rappels importants :</strong></p>
                    <ul>
                      <li>Assurez-vous que votre webcam fonctionne correctement</li>
                      <li>Vérifiez que votre reconnaissance faciale est configurée</li>
                      <li>Trouvez un endroit calme et bien éclairé</li>
                      <li>Connectez-vous quelques minutes avant l'heure prévue</li>
                    </ul>
                    
                    <p>Bonne chance pour votre examen !</p>
                    
                    <div class="footer">
                      <p>Cet email a été envoyé automatiquement par SecureExam Suite.</p>
                    </div>
                  </div>
                </div>
              </body>
              </html>
            `,
          });

          emailsSent.push(profile.email);
        } catch (emailError) {
          errors.push(`Failed to send email to ${profile.email}: ${emailError}`);
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        emailsSent: emailsSent.length,
        recipients: emailsSent,
        errors: errors.length > 0 ? errors : undefined,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: unknown) {
    console.error("Error in send-exam-reminder:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
};

serve(handler);
