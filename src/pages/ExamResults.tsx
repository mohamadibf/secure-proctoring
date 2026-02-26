import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import {
  Shield,
  CheckCircle2,
  XCircle,
  MinusCircle,
  ArrowLeft,
  Trophy,
  Clock,
  Target,
  AlertTriangle,
  Loader2,
} from "lucide-react";

interface GradedAnswer {
  questionId: string;
  pointsAwarded: number;
  maxPoints: number;
  isCorrect: boolean | null;
}

interface Question {
  id: string;
  question_text: string;
  question_type: "mcq" | "open" | "true_false";
  points: number;
  answers: Array<{
    id: string;
    answer_text: string;
    is_correct: boolean;
  }>;
}

interface StudentAnswer {
  question_id: string;
  selected_answer_id: string | null;
  open_answer_text: string | null;
  points_awarded: number | null;
}

const ExamResults = () => {
  const { submissionId } = useParams<{ submissionId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [isLoading, setIsLoading] = useState(true);
  const [examTitle, setExamTitle] = useState("");
  const [totalScore, setTotalScore] = useState(0);
  const [totalPoints, setTotalPoints] = useState(0);
  const [percentage, setPercentage] = useState(0);
  const [gradedAnswers, setGradedAnswers] = useState<GradedAnswer[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [studentAnswers, setStudentAnswers] = useState<StudentAnswer[]>([]);
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);

  useEffect(() => {
    const loadResults = async () => {
      if (!submissionId) return;

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          navigate("/auth");
          return;
        }

        // Fetch submission details first
        const { data: submission, error: submissionError } = await supabase
          .from("submissions")
          .select(
            `
            *,
            assignments(title, id),
            student_answers(*)
          `,
          )
          .eq("id", submissionId)
          .single();

        if (submissionError || !submission) {
          throw new Error("Submission not found");
        }

        // Check if user is authorized to view this submission
        if (submission.student_id !== user.id) {
          toast({
            title: "Accès refusé",
            description: "Vous n'êtes pas autorisé à voir ces résultats.",
            variant: "destructive",
          });
          navigate("/dashboard");
          return;
        }

        setExamTitle(submission.assignments?.title || "Examen");
        setSubmittedAt(submission.submitted_at);
        setStudentAnswers(submission.student_answers || []);

        // Fetch questions with answers
        const { data: questionsData } = await supabase
          .from("questions")
          .select(
            `
            *,
            answers(*)
          `,
          )
          .eq("assignment_id", submission.assignment_id)
          .order("order_index");

        if (!questionsData) {
          throw new Error("Questions not found");
        }

        setQuestions(questionsData);

        // Try to use Edge Function for grading first
        let gradeResult = null;
        try {
          const { data, error } = await supabase.functions.invoke(
            "grade-submission",
            {
              body: { submissionId },
            },
          );

          if (error) {
            throw error;
          }

          if (data) {
            gradeResult = data;
          }
        } catch (edgeFunctionError) {
          console.warn(
            "Edge Function not available, using client-side grading:",
            edgeFunctionError,
          );
        }

        // Fallback: Calculate results client-side if Edge Function fails
        if (!gradeResult) {
          let totalScore = 0;
          let totalPoints = 0;
          const gradedAnswersArray: GradedAnswer[] = [];

          questionsData.forEach((question: any) => {
            totalPoints += question.points;
            const studentAnswer = submission.student_answers?.find(
              (a: any) => a.question_id === question.id,
            );

            if (
              question.question_type === "mcq" ||
              question.question_type === "true_false"
            ) {
              const correctAnswer = question.answers.find(
                (a: any) => a.is_correct,
              );
              const isCorrect =
                studentAnswer?.selected_answer_id === correctAnswer?.id;
              const pointsAwarded = isCorrect ? question.points : 0;
              totalScore += pointsAwarded;

              gradedAnswersArray.push({
                question_id: question.id,
                points_awarded: pointsAwarded,
                is_correct: isCorrect,
              });
            } else if (question.question_type === "open") {
              // Open questions need manual grading
              const pointsAwarded = studentAnswer?.points_awarded ?? null;
              if (pointsAwarded !== null) {
                totalScore += pointsAwarded;
              }
              gradedAnswersArray.push({
                question_id: question.id,
                points_awarded: pointsAwarded,
                is_correct:
                  pointsAwarded === question.points
                    ? true
                    : pointsAwarded === 0
                      ? false
                      : null,
              });
            }
          });

          const percentage =
            totalPoints > 0 ? Math.round((totalScore / totalPoints) * 100) : 0;

          gradeResult = {
            totalScore,
            totalPoints,
            percentage,
            gradedAnswers: gradedAnswersArray,
          };
        }

        setTotalScore(gradeResult.totalScore);
        setTotalPoints(gradeResult.totalPoints);
        setPercentage(gradeResult.percentage);
        setGradedAnswers(gradeResult.gradedAnswers);

        setIsLoading(false);
      } catch (error) {
        console.error("Load results error:", error);
        toast({
          title: "Erreur",
          description:
            "Impossible de charger les résultats. Vérifiez que l'examen a bien été soumis.",
          variant: "destructive",
        });
        navigate("/dashboard");
      }
    };

    loadResults();
  }, [submissionId, navigate, toast]);

  const getScoreColor = (pct: number) => {
    if (pct >= 80) return "text-accent";
    if (pct >= 60) return "text-primary";
    if (pct >= 40) return "text-warning";
    return "text-destructive";
  };

  const getScoreMessage = (pct: number) => {
    if (pct >= 90) return "Excellent travail !";
    if (pct >= 80) return "Très bien !";
    if (pct >= 70) return "Bien !";
    if (pct >= 60) return "Assez bien";
    if (pct >= 50) return "Passable";
    return "À améliorer";
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Calcul des résultats...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/dashboard" className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg gradient-hero flex items-center justify-center">
                <Shield className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="font-display font-bold text-lg text-foreground">
                SecureExam Suite
              </span>
            </Link>
          </div>
          <Button variant="ghost" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Retour au dashboard
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Score Summary */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card rounded-2xl p-8 border border-border text-center mb-8"
        >
          <h1 className="font-display text-2xl font-bold text-foreground mb-2">
            {examTitle}
          </h1>
          <p className="text-muted-foreground mb-8">
            Résultats de votre examen
          </p>

          <div className="relative w-48 h-48 mx-auto mb-6">
            <svg className="w-full h-full" viewBox="0 0 100 100">
              <circle
                className="stroke-secondary"
                strokeWidth="8"
                fill="transparent"
                r="42"
                cx="50"
                cy="50"
              />
              <circle
                className={`${percentage >= 60 ? "stroke-accent" : "stroke-warning"}`}
                strokeWidth="8"
                strokeLinecap="round"
                fill="transparent"
                r="42"
                cx="50"
                cy="50"
                strokeDasharray={`${percentage * 2.64} 264`}
                strokeDashoffset="0"
                transform="rotate(-90 50 50)"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className={`text-4xl font-bold ${getScoreColor(percentage)}`}
              >
                {percentage}%
              </span>
              <span className="text-sm text-muted-foreground">
                {totalScore}/{totalPoints} pts
              </span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 mb-4">
            <Trophy className={`w-5 h-5 ${getScoreColor(percentage)}`} />
            <span className={`font-semibold ${getScoreColor(percentage)}`}>
              {getScoreMessage(percentage)}
            </span>
          </div>

          {submittedAt && (
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Clock className="w-4 h-4" />
              Soumis le{" "}
              {new Date(submittedAt).toLocaleDateString("fr-FR", {
                day: "numeric",
                month: "long",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </div>
          )}
        </motion.div>

        {/* Questions Review */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="space-y-4"
        >
          <h2 className="font-display text-xl font-semibold text-foreground mb-4">
            Détail des réponses
          </h2>

          {questions.map((question, index) => {
            const graded = gradedAnswers.find(
              (g) => g.questionId === question.id,
            );
            const studentAnswer = studentAnswers.find(
              (a) => a.question_id === question.id,
            );
            const isCorrect = graded?.isCorrect;
            const pointsAwarded = graded?.pointsAwarded || 0;

            return (
              <div
                key={question.id}
                className={`bg-card rounded-xl p-6 border ${
                  isCorrect === true
                    ? "border-accent/30 bg-accent/5"
                    : isCorrect === false
                      ? "border-destructive/30 bg-destructive/5"
                      : "border-border"
                }`}
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    {isCorrect === true ? (
                      <CheckCircle2 className="w-5 h-5 text-accent" />
                    ) : isCorrect === false ? (
                      <XCircle className="w-5 h-5 text-destructive" />
                    ) : (
                      <MinusCircle className="w-5 h-5 text-muted-foreground" />
                    )}
                    <span className="text-sm text-muted-foreground">
                      Question {index + 1}
                    </span>
                  </div>
                  <span
                    className={`text-sm font-medium ${
                      pointsAwarded === question.points
                        ? "text-accent"
                        : pointsAwarded > 0
                          ? "text-warning"
                          : "text-destructive"
                    }`}
                  >
                    {pointsAwarded}/{question.points} pt
                    {question.points > 1 ? "s" : ""}
                  </span>
                </div>

                <p className="font-medium text-foreground mb-4">
                  {question.question_text}
                </p>

                {question.question_type === "mcq" ||
                question.question_type === "true_false" ? (
                  <div className="space-y-2">
                    {question.answers
                      .sort((a, b) => a.id.localeCompare(b.id))
                      .map((answer) => {
                        const isSelected =
                          studentAnswer?.selected_answer_id === answer.id;
                        const isThisCorrect = answer.is_correct;

                        return (
                          <div
                            key={answer.id}
                            className={`p-3 rounded-lg flex items-center gap-3 ${
                              isThisCorrect
                                ? "bg-accent/10 border border-accent/30"
                                : isSelected
                                  ? "bg-destructive/10 border border-destructive/30"
                                  : "bg-secondary"
                            }`}
                          >
                            {isSelected &&
                              (isThisCorrect ? (
                                <CheckCircle2 className="w-4 h-4 text-accent" />
                              ) : (
                                <XCircle className="w-4 h-4 text-destructive" />
                              ))}
                            {!isSelected && isThisCorrect && (
                              <Target className="w-4 h-4 text-accent" />
                            )}
                            {!isSelected && !isThisCorrect && (
                              <div className="w-4 h-4" />
                            )}
                            <span
                              className={`text-sm ${
                                isThisCorrect
                                  ? "text-accent font-medium"
                                  : "text-foreground"
                              }`}
                            >
                              {answer.answer_text}
                              {isThisCorrect && " (Bonne réponse)"}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                ) : (
                  <div className="bg-secondary p-4 rounded-lg">
                    <p className="text-sm text-foreground whitespace-pre-wrap">
                      {studentAnswer?.open_answer_text || (
                        <span className="text-muted-foreground italic">
                          Pas de réponse
                        </span>
                      )}
                    </p>
                    {isCorrect === null && studentAnswer?.open_answer_text && (
                      <div className="flex items-center gap-2 mt-3 text-sm text-warning">
                        <AlertTriangle className="w-4 h-4" />
                        En attente de correction manuelle
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </motion.div>
      </main>
    </div>
  );
};

export default ExamResults;
