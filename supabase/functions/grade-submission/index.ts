import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface GradeSubmissionRequest {
  submissionId: string;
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
    if (!authHeader) {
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
      return new Response(
        JSON.stringify({ error: "Invalid authorization token format" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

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

    const { submissionId }: GradeSubmissionRequest = await req.json();

    if (!submissionId) {
      return new Response(JSON.stringify({ error: "Missing submissionId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch submission with student answers
    const { data: submission, error: submissionError } = await supabase
      .from("submissions")
      .select(
        `
        *,
        student_answers(
          id,
          question_id,
          selected_answer_id,
          open_answer_text
        )
      `,
      )
      .eq("id", submissionId)
      .single();

    if (submissionError || !submission) {
      return new Response(JSON.stringify({ error: "Submission not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify the user is the student who submitted or a professor
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);

    const isProfessor = roles?.some(
      (r) => r.role === "professor" || r.role === "admin",
    );

    if (submission.student_id !== user.id && !isProfessor) {
      return new Response(
        JSON.stringify({ error: "Not authorized to view this submission" }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Fetch questions with correct answers
    const { data: questions, error: questionsError } = await supabase
      .from("questions")
      .select(
        `
        id,
        question_type,
        points,
        answers(
          id,
          is_correct
        )
      `,
      )
      .eq("assignment_id", submission.assignment_id);

    if (questionsError || !questions) {
      return new Response(
        JSON.stringify({ error: "Failed to fetch questions" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Calculate MCQ scores
    let totalScore = 0;
    let totalPoints = 0;
    const gradedAnswers: Array<{
      questionId: string;
      pointsAwarded: number;
      maxPoints: number;
      isCorrect: boolean | null;
    }> = [];

    for (const question of questions) {
      totalPoints += question.points;

      const studentAnswer = submission.student_answers.find(
        (a: { question_id: string }) => a.question_id === question.id,
      );

      if (!studentAnswer) {
        gradedAnswers.push({
          questionId: question.id,
          pointsAwarded: 0,
          maxPoints: question.points,
          isCorrect: null,
        });
        continue;
      }

      if (question.question_type === "mcq") {
        // Auto-grade MCQ
        const correctAnswer = question.answers.find(
          (a: { is_correct: boolean }) => a.is_correct,
        );
        const isCorrect =
          correctAnswer &&
          studentAnswer.selected_answer_id === correctAnswer.id;
        const pointsAwarded = isCorrect ? question.points : 0;

        totalScore += pointsAwarded;

        // Update student answer with points
        await supabase
          .from("student_answers")
          .update({ points_awarded: pointsAwarded })
          .eq("id", studentAnswer.id);

        gradedAnswers.push({
          questionId: question.id,
          pointsAwarded,
          maxPoints: question.points,
          isCorrect: isCorrect ?? false,
        });
      } else {
        // Open questions need manual grading
        gradedAnswers.push({
          questionId: question.id,
          pointsAwarded: studentAnswer.points_awarded || 0,
          maxPoints: question.points,
          isCorrect: null, // null means needs manual review
        });

        if (studentAnswer.points_awarded) {
          totalScore += studentAnswer.points_awarded;
        }
      }
    }

    // Check if all questions are graded (no open questions without points)
    const hasUngraded =
      questions.some(
        (q: { question_type: string }) => q.question_type === "open",
      ) &&
      gradedAnswers.some((a) => a.isCorrect === null && a.pointsAwarded === 0);

    // Update submission with score
    const finalStatus = hasUngraded ? "submitted" : "graded";
    await supabase
      .from("submissions")
      .update({
        score: totalScore,
        status: finalStatus,
      })
      .eq("id", submissionId);

    return new Response(
      JSON.stringify({
        submissionId,
        totalScore,
        totalPoints,
        percentage: Math.round((totalScore / totalPoints) * 100),
        status: finalStatus,
        gradedAnswers,
        hasUngradedQuestions: hasUngraded,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("Error grading submission:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
