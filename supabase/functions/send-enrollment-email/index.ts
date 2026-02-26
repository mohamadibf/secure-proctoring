import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface EnrollmentEmailRequest {
  studentId: string;
  courseId: string;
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

    const { studentId, courseId }: EnrollmentEmailRequest = await req.json();

    // Get student profile
    const { data: studentProfile, error: studentError } = await supabase
      .from("profiles")
      .select("email, first_name, last_name")
      .eq("user_id", studentId)
      .single();

    if (studentError || !studentProfile) {
      throw new Error(`Étudiant non trouvé: ${studentError?.message}`);
    }

    // Get course details
    const { data: course, error: courseError } = await supabase
      .from("courses")
      .select(
        `
        id,
        title,
        description,
        professor_id,
        profiles!courses_professor_id_fkey (
          first_name,
          last_name,
          email
        )
      `,
      )
      .eq("id", courseId)
      .single();

    if (courseError || !course) {
      throw new Error(`Cours non trouvé: ${courseError?.message}`);
    }

    // Get professor name
    const professorProfile = course.profiles as any;
    const professorName = professorProfile
      ? `${professorProfile.first_name} ${professorProfile.last_name}`
      : "Enseignant";

    // Get upcoming assignments for this course
    const now = new Date().toISOString();
    const { data: upcomingAssignments } = await supabase
      .from("assignments")
      .select("id, title, start_date_time, duration_minutes")
      .eq("course_id", courseId)
      .gte("start_date_time", now)
      .order("start_date_time", { ascending: true })
      .limit(3);

    // Build assignments list for email
    let assignmentsList = "";
    if (upcomingAssignments && upcomingAssignments.length > 0) {
      assignmentsList = `
        <h3 style="color: #2563eb; margin-top: 24px;">Examens à venir :</h3>
        <ul style="list-style: none; padding: 0;">
          ${upcomingAssignments
            .map(
              (assignment) => `
            <li style="padding: 12px; background: #f3f4f6; margin: 8px 0; border-radius: 6px;">
              <strong>${assignment.title}</strong><br/>
              <span style="color: #6b7280;">
                ${new Date(assignment.start_date_time).toLocaleString("fr-FR", {
                  dateStyle: "full",
                  timeStyle: "short",
                })} - Durée: ${assignment.duration_minutes} minutes
              </span>
            </li>
          `,
            )
            .join("")}
        </ul>
      `;
    }

    // Create email HTML
    const emailHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f9fafb;">
          <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background: white; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); overflow: hidden;">
              <!-- Header -->
              <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 20px; text-align: center;">
                <h1 style="color: white; margin: 0; font-size: 28px;">🎓 Inscription confirmée !</h1>
              </div>
              
              <!-- Content -->
              <div style="padding: 40px 30px;">
                <p style="font-size: 16px; color: #374151; margin-bottom: 20px;">
                  Bonjour <strong>${studentProfile.first_name} ${studentProfile.last_name}</strong>,
                </p>
                
                <p style="font-size: 16px; color: #374151; line-height: 1.6;">
                  Votre inscription au cours <strong style="color: #2563eb;">"${course.title}"</strong> 
                  a été confirmée avec succès ! 🎉
                </p>
                
                ${
                  course.description
                    ? `
                  <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 24px 0;">
                    <p style="margin: 0; color: #4b5563; line-height: 1.6;">
                      ${course.description}
                    </p>
                  </div>
                `
                    : ""
                }
                
                <div style="margin: 24px 0; padding: 20px; border-left: 4px solid #2563eb; background: #eff6ff;">
                  <p style="margin: 0; color: #1e40af;">
                    <strong>Enseignant :</strong> ${professorName}
                  </p>
                </div>
                
                ${assignmentsList}
                
                <div style="margin-top: 32px; padding: 20px; background: #fef3c7; border-radius: 8px; border: 1px solid #fbbf24;">
                  <p style="margin: 0; color: #92400e; font-size: 14px;">
                    ⚠️ <strong>Important :</strong> Assurez-vous de configurer votre vérification biométrique 
                    avant de passer vos examens. Rendez-vous dans votre dashboard pour effectuer cette configuration.
                  </p>
                </div>
                
                <div style="text-align: center; margin-top: 32px;">
                  <a href="${Deno.env.get("SUPABASE_URL")?.replace("/rest/v1", "")}/dashboard" 
                     style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
                            color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; 
                            font-weight: 600; font-size: 16px;">
                    Accéder au Dashboard
                  </a>
                </div>
              </div>
              
              <!-- Footer -->
              <div style="background: #f9fafb; padding: 24px; text-align: center; border-top: 1px solid #e5e7eb;">
                <p style="margin: 0; color: #6b7280; font-size: 14px;">
                  Secure Proctoring Suite - Plateforme de surveillance d'examens sécurisée
                </p>
                <p style="margin: 8px 0 0 0; color: #9ca3af; font-size: 12px;">
                  Cet email a été envoyé automatiquement, veuillez ne pas y répondre.
                </p>
              </div>
            </div>
          </div>
        </body>
      </html>
    `;

    // Send email
    const { data: emailData, error: emailError } = await resend.emails.send({
      from: "Secure Proctoring <noreply@exams.com>",
      to: [studentProfile.email],
      subject: `✅ Inscription confirmée - ${course.title}`,
      html: emailHtml,
    });

    if (emailError) {
      console.error("Error sending email:", emailError);
      throw new Error(
        `Erreur lors de l'envoi de l'email: ${emailError.message}`,
      );
    }

    console.log(
      `Email sent successfully to ${studentProfile.email} for course ${course.title}`,
    );

    return new Response(
      JSON.stringify({
        success: true,
        message: "Email d'inscription envoyé avec succès",
        emailId: emailData?.id,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      },
    );
  } catch (error) {
    console.error("Function error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Une erreur est survenue",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      },
    );
  }
};

serve(handler);
