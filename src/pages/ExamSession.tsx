import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { FaceVerificationDialog } from "@/components/biometric/FaceVerificationDialog";
import { useFaceApi } from "@/hooks/useFaceApi";
import {
  Shield,
  Clock,
  ChevronLeft,
  ChevronRight,
  Send,
  AlertTriangle,
  Camera,
  CameraOff,
  Maximize,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Assignment {
  id: string;
  title: string;
  description: string | null;
  duration_minutes: number;
  require_webcam: boolean;
  require_face_verification: boolean;
  allow_backtrack: boolean;
}

interface Question {
  id: string;
  question_text: string;
  question_type: "mcq" | "open";
  order_index: number;
  points: number;
  answers: {
    id: string;
    answer_text: string;
    order_index: number;
  }[];
}

interface StudentAnswer {
  question_id: string;
  selected_answer_id?: string;
  open_answer_text?: string;
}

const ExamSession = () => {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [isLoading, setIsLoading] = useState(true);
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, StudentAnswer>>({});
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showVerification, setShowVerification] = useState(false);
  const [faceVerified, setFaceVerified] = useState(false);
  const [storedDescriptor, setStoredDescriptor] = useState<number[] | null>(null);
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [webcamActive, setWebcamActive] = useState(false);

  const autoSaveRef = useRef<NodeJS.Timeout | null>(null);
  const fullscreenRef = useRef<HTMLDivElement>(null);

  const {
    videoRef,
    canvasRef,
    startCamera,
    stopCamera,
    faceDetected,
    isDetecting,
  } = useFaceApi();

  // Load exam data
  useEffect(() => {
    const loadExam = async () => {
      if (!assignmentId) return;

      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          navigate("/auth");
          return;
        }

        // Fetch assignment
        const { data: assignmentData, error: assignmentError } = await supabase
          .from("assignments")
          .select("*")
          .eq("id", assignmentId)
          .single();

        if (assignmentError || !assignmentData) {
          toast({
            title: "Examen introuvable",
            description: "Cet examen n'existe pas ou n'est plus disponible.",
            variant: "destructive",
          });
          navigate("/dashboard");
          return;
        }

        setAssignment(assignmentData);
        setTimeRemaining(assignmentData.duration_minutes * 60);

        // Fetch user's face descriptor
        const { data: profile } = await supabase
          .from("profiles")
          .select("face_descriptor")
          .eq("user_id", user.id)
          .single();

        if (profile?.face_descriptor) {
          setStoredDescriptor(profile.face_descriptor as number[]);
          if (assignmentData.require_face_verification) {
            setShowVerification(true);
          } else {
            setFaceVerified(true);
          }
        } else {
          // No face registered, skip verification
          setFaceVerified(true);
        }

        // Fetch or create submission
        let { data: existingSubmission } = await supabase
          .from("submissions")
          .select("*")
          .eq("assignment_id", assignmentId)
          .eq("student_id", user.id)
          .single();

        if (!existingSubmission) {
          const { data: newSubmission, error: createError } = await supabase
            .from("submissions")
            .insert({
              assignment_id: assignmentId,
              student_id: user.id,
              face_verified: false,
            })
            .select()
            .single();

          if (createError) throw createError;
          existingSubmission = newSubmission;
        }

        if (existingSubmission.status === "submitted") {
          toast({
            title: "Examen déjà soumis",
            description: "Vous avez déjà soumis cet examen.",
          });
          navigate("/dashboard");
          return;
        }

        setSubmissionId(existingSubmission.id);

        // Fetch questions
        const { data: questionsData } = await supabase
          .from("questions")
          .select(`
            *,
            answers(*)
          `)
          .eq("assignment_id", assignmentId)
          .order("order_index");

        if (questionsData) {
          setQuestions(questionsData);
        }

        // Load existing answers
        const { data: existingAnswers } = await supabase
          .from("student_answers")
          .select("*")
          .eq("submission_id", existingSubmission.id);

        if (existingAnswers) {
          const answersMap: Record<string, StudentAnswer> = {};
          existingAnswers.forEach((a) => {
            answersMap[a.question_id] = {
              question_id: a.question_id,
              selected_answer_id: a.selected_answer_id || undefined,
              open_answer_text: a.open_answer_text || undefined,
            };
          });
          setAnswers(answersMap);
        }

        setIsLoading(false);
      } catch (error) {
        console.error("Load exam error:", error);
        toast({
          title: "Erreur",
          description: "Impossible de charger l'examen.",
          variant: "destructive",
        });
        navigate("/dashboard");
      }
    };

    loadExam();
  }, [assignmentId, navigate, toast]);

  // Timer
  useEffect(() => {
    if (!faceVerified || isLoading) return;

    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [faceVerified, isLoading]);

  // Auto-save
  useEffect(() => {
    if (!submissionId || !faceVerified) return;

    autoSaveRef.current = setInterval(() => {
      saveAnswers();
    }, 30000);

    return () => {
      if (autoSaveRef.current) {
        clearInterval(autoSaveRef.current);
      }
    };
  }, [submissionId, faceVerified, answers]);

  // Webcam for proctoring
  useEffect(() => {
    if (faceVerified && assignment?.require_webcam) {
      startCamera().then(() => setWebcamActive(true));
    }

    return () => {
      stopCamera();
    };
  }, [faceVerified, assignment?.require_webcam, startCamera, stopCamera]);

  // Face detection monitoring
  useEffect(() => {
    if (!webcamActive || !submissionId) return;

    let consecutiveNoFace = 0;
    const checkInterval = setInterval(async () => {
      if (!faceDetected) {
        consecutiveNoFace++;
        if (consecutiveNoFace >= 3) {
          // Log proctoring event
          await supabase.from("proctoring_events").insert({
            submission_id: submissionId,
            event_type: "face_not_detected",
            severity: "warning",
            event_data: { consecutive_count: consecutiveNoFace },
          });

          // Increment suspicious count
          const { data: currentSubmission } = await supabase
            .from("submissions")
            .select("suspicious_count")
            .eq("id", submissionId)
            .single();
          
          if (currentSubmission) {
            await supabase
              .from("submissions")
              .update({ suspicious_count: (currentSubmission.suspicious_count || 0) + 1 })
              .eq("id", submissionId);
          }

          consecutiveNoFace = 0;
        }
      } else {
        consecutiveNoFace = 0;
      }
    }, 2000);

    return () => clearInterval(checkInterval);
  }, [webcamActive, submissionId, faceDetected]);

  // Fullscreen handling
  const enterFullscreen = useCallback(async () => {
    try {
      if (fullscreenRef.current) {
        await fullscreenRef.current.requestFullscreen();
        setIsFullscreen(true);
      }
    } catch (error) {
      console.error("Fullscreen error:", error);
    }
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
      
      if (!document.fullscreenElement && submissionId) {
        // Log exit fullscreen
        supabase.from("proctoring_events").insert({
          submission_id: submissionId,
          event_type: "fullscreen_exit",
          severity: "warning",
        });
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, [submissionId]);

  // Tab visibility
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && submissionId) {
        supabase.from("proctoring_events").insert({
          submission_id: submissionId,
          event_type: "tab_switch",
          severity: "warning",
        });
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [submissionId]);

  const saveAnswers = async () => {
    if (!submissionId) return;

    try {
      for (const [questionId, answer] of Object.entries(answers)) {
        await supabase
          .from("student_answers")
          .upsert({
            submission_id: submissionId,
            question_id: questionId,
            selected_answer_id: answer.selected_answer_id || null,
            open_answer_text: answer.open_answer_text || null,
          }, {
            onConflict: "submission_id,question_id",
          });
      }
    } catch (error) {
      console.error("Save answers error:", error);
    }
  };

  const handleAnswerChange = (questionId: string, answer: Partial<StudentAnswer>) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        question_id: questionId,
        ...prev[questionId],
        ...answer,
      },
    }));
  };

  const handleSubmit = async () => {
    if (!submissionId) return;

    setIsSubmitting(true);

    try {
      await saveAnswers();

      // Update submission status
      await supabase
        .from("submissions")
        .update({
          status: "submitted",
          submitted_at: new Date().toISOString(),
          face_verified: faceVerified,
        })
        .eq("id", submissionId);

      toast({
        title: "Examen soumis",
        description: "Vos réponses ont été enregistrées avec succès.",
      });

      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }

      navigate(`/results/${submissionId}`);
    } catch (error) {
      console.error("Submit error:", error);
      toast({
        title: "Erreur",
        description: "Impossible de soumettre l'examen.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h > 0 ? `${h}:` : ""}${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const currentQuestion = questions[currentQuestionIndex];
  const isTimeWarning = timeRemaining < 300; // 5 minutes

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Chargement de l'examen...</p>
        </div>
      </div>
    );
  }

  return (
    <div ref={fullscreenRef} className="min-h-screen bg-background">
      {/* Face Verification Dialog */}
      <FaceVerificationDialog
        open={showVerification}
        onOpenChange={setShowVerification}
        storedDescriptor={storedDescriptor || undefined}
        onVerificationSuccess={() => {
          setFaceVerified(true);
          if (submissionId) {
            supabase
              .from("submissions")
              .update({ face_verified: true })
              .eq("id", submissionId);
          }
        }}
      />

      {/* Pre-exam Screen */}
      {!faceVerified && !showVerification && (
        <div className="min-h-screen flex items-center justify-center p-4">
          <div className="text-center max-w-md">
            <Shield className="w-16 h-16 text-primary mx-auto mb-6" />
            <h1 className="font-display text-2xl font-bold text-foreground mb-4">
              {assignment?.title}
            </h1>
            <p className="text-muted-foreground mb-8">
              Cet examen est sécurisé. Veuillez vérifier votre identité pour commencer.
            </p>
            <Button variant="hero" onClick={() => setShowVerification(true)}>
              <Camera className="w-5 h-5 mr-2" />
              Vérifier mon identité
            </Button>
          </div>
        </div>
      )}

      {/* Exam Interface */}
      {faceVerified && (
        <>
          {/* Header */}
          <header className="fixed top-0 left-0 right-0 bg-card border-b border-border z-50">
            <div className="container mx-auto px-4 h-16 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Shield className="w-6 h-6 text-primary" />
                <span className="font-display font-semibold text-foreground">
                  {assignment?.title}
                </span>
              </div>

              <div className="flex items-center gap-4">
                {/* Webcam indicator */}
                {assignment?.require_webcam && (
                  <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm ${
                    webcamActive && faceDetected
                      ? "bg-accent/10 text-accent"
                      : "bg-warning/10 text-warning"
                  }`}>
                    {webcamActive ? (
                      <Camera className="w-4 h-4" />
                    ) : (
                      <CameraOff className="w-4 h-4" />
                    )}
                    <span className="hidden sm:inline">
                      {faceDetected ? "Surveillance active" : "Visage non détecté"}
                    </span>
                  </div>
                )}

                {/* Timer */}
                <div className={`flex items-center gap-2 px-4 py-1.5 rounded-full font-mono ${
                  isTimeWarning
                    ? "bg-destructive/10 text-destructive animate-pulse"
                    : "bg-secondary text-foreground"
                }`}>
                  <Clock className="w-4 h-4" />
                  {formatTime(timeRemaining)}
                </div>

                {/* Fullscreen button */}
                {!isFullscreen && (
                  <Button variant="ghost" size="icon" onClick={enterFullscreen}>
                    <Maximize className="w-5 h-5" />
                  </Button>
                )}
              </div>
            </div>
          </header>

          <main className="pt-20 pb-24 px-4">
            <div className="container mx-auto max-w-3xl">
              {/* Question Navigation */}
              <div className="flex flex-wrap gap-2 mb-8">
                {questions.map((q, idx) => (
                  <button
                    key={q.id}
                    onClick={() => {
                      if (assignment?.allow_backtrack || idx >= currentQuestionIndex) {
                        setCurrentQuestionIndex(idx);
                      }
                    }}
                    disabled={!assignment?.allow_backtrack && idx < currentQuestionIndex}
                    className={`w-10 h-10 rounded-lg font-medium text-sm transition-colors ${
                      idx === currentQuestionIndex
                        ? "bg-primary text-primary-foreground"
                        : answers[q.id]
                        ? "bg-accent/20 text-accent border border-accent/30"
                        : "bg-secondary text-muted-foreground hover:bg-secondary/80"
                    } ${!assignment?.allow_backtrack && idx < currentQuestionIndex ? "opacity-50 cursor-not-allowed" : ""}`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>

              {/* Current Question */}
              <AnimatePresence mode="wait">
                {currentQuestion && (
                  <motion.div
                    key={currentQuestion.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="bg-card rounded-2xl p-6 md:p-8 border border-border"
                  >
                    <div className="flex items-center justify-between mb-6">
                      <span className="text-sm text-muted-foreground">
                        Question {currentQuestionIndex + 1} sur {questions.length}
                      </span>
                      <span className="text-sm font-medium text-primary">
                        {currentQuestion.points} point{currentQuestion.points > 1 ? "s" : ""}
                      </span>
                    </div>

                    <h2 className="text-lg font-medium text-foreground mb-6">
                      {currentQuestion.question_text}
                    </h2>

                    {currentQuestion.question_type === "mcq" ? (
                      <RadioGroup
                        value={answers[currentQuestion.id]?.selected_answer_id || ""}
                        onValueChange={(value) =>
                          handleAnswerChange(currentQuestion.id, { selected_answer_id: value })
                        }
                        className="space-y-3"
                      >
                        {currentQuestion.answers
                          .sort((a, b) => a.order_index - b.order_index)
                          .map((answer) => (
                            <Label
                              key={answer.id}
                              htmlFor={answer.id}
                              className={`flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
                                answers[currentQuestion.id]?.selected_answer_id === answer.id
                                  ? "border-primary bg-primary/5"
                                  : "border-border hover:border-primary/30"
                              }`}
                            >
                              <RadioGroupItem value={answer.id} id={answer.id} />
                              <span className="text-foreground">{answer.answer_text}</span>
                            </Label>
                          ))}
                      </RadioGroup>
                    ) : (
                      <Textarea
                        value={answers[currentQuestion.id]?.open_answer_text || ""}
                        onChange={(e) =>
                          handleAnswerChange(currentQuestion.id, { open_answer_text: e.target.value })
                        }
                        placeholder="Rédigez votre réponse ici..."
                        rows={8}
                        className="resize-none"
                      />
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </main>

          {/* Footer Navigation */}
          <footer className="fixed bottom-0 left-0 right-0 bg-card border-t border-border">
            <div className="container mx-auto px-4 h-20 flex items-center justify-between">
              <Button
                variant="outline"
                onClick={() => setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))}
                disabled={currentQuestionIndex === 0 || !assignment?.allow_backtrack}
              >
                <ChevronLeft className="w-4 h-4 mr-2" />
                Précédent
              </Button>

              <div className="flex items-center gap-2">
                {answers[currentQuestion?.id] && (
                  <CheckCircle2 className="w-5 h-5 text-accent" />
                )}
                <span className="text-sm text-muted-foreground">
                  {Object.keys(answers).length} / {questions.length} répondu(s)
                </span>
              </div>

              {currentQuestionIndex < questions.length - 1 ? (
                <Button
                  variant="hero"
                  onClick={() => setCurrentQuestionIndex((prev) => prev + 1)}
                >
                  Suivant
                  <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              ) : (
                <Button variant="hero" onClick={() => setShowSubmitDialog(true)}>
                  <Send className="w-4 h-4 mr-2" />
                  Soumettre
                </Button>
              )}
            </div>
          </footer>

          {/* Webcam Preview (hidden but active) */}
          {assignment?.require_webcam && (
            <div className="fixed bottom-24 right-4 w-32 h-24 rounded-lg overflow-hidden border-2 border-border shadow-lg">
              <video
                ref={videoRef}
                className="w-full h-full object-cover"
                style={{ transform: "scaleX(-1)" }}
                playsInline
                muted
              />
              <canvas ref={canvasRef} className="hidden" />
              <div className={`absolute top-1 right-1 w-3 h-3 rounded-full ${
                faceDetected ? "bg-accent" : "bg-warning animate-pulse"
              }`} />
            </div>
          )}
        </>
      )}

      {/* Submit Confirmation Dialog */}
      <AlertDialog open={showSubmitDialog} onOpenChange={setShowSubmitDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Soumettre l'examen ?</AlertDialogTitle>
            <AlertDialogDescription>
              Vous avez répondu à {Object.keys(answers).length} question(s) sur {questions.length}.
              Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleSubmit} disabled={isSubmitting}>
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Confirmer la soumission"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ExamSession;
