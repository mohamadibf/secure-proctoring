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
import { PreExamDialog } from "@/components/student/PreExamDialog";
import { useFaceApi } from "@/hooks/useFaceApi";
import { useSEBValidation } from "@/hooks/useSEBValidation";
import { useAudioDetection } from "@/hooks/useAudioDetection";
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
  require_seb: boolean;
}

interface Question {
  id: string;
  question_text: string;
  question_type: "mcq" | "open" | "true_false";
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
  const [storedDescriptor, setStoredDescriptor] = useState<number[] | null>(
    null,
  );
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [webcamActive, setWebcamActive] = useState(false);
  const [showPreExamDialog, setShowPreExamDialog] = useState(false);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [showTabSwitchWarning, setShowTabSwitchWarning] = useState(false);

  const autoSaveRef = useRef<NodeJS.Timeout | null>(null);
  const fullscreenRef = useRef<HTMLDivElement>(null);
  const tabSwitchCountRef = useRef(0);

  const {
    videoRef,
    canvasRef,
    startCamera,
    stopCamera,
    faceDetected,
    isDetecting,
    faceCount,
    gazeDirection,
    isLookingAway,
    captureDescriptor,
    verifyFace,
  } = useFaceApi();

  // Audio Detection
  const {
    startAudioDetection,
    stopAudioDetection,
    voiceDetected,
    currentVolume,
  } = useAudioDetection({
    threshold: 30,
    onVoiceDetected: (volume) => {
      // Sera géré dans useEffect
    },
  });

  // SEB Validation
  const { isValid: isSEBValid, isLoading: isSEBLoading } = useSEBValidation(
    assignmentId || null,
    assignment?.require_seb || false,
  );

  // Load exam data
  useEffect(() => {
    const loadExam = async () => {
      if (!assignmentId) return;

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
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

        // Show pre-exam dialog first
        setShowPreExamDialog(true);

        // Fetch user's face descriptor
        const { data: profile } = await supabase
          .from("profiles")
          .select("face_descriptor")
          .eq("user_id", user.id)
          .single();

        if (profile?.face_descriptor) {
          setStoredDescriptor(profile.face_descriptor as number[]);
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

        // Load tab_switch_count from submission
        setTabSwitchCount(existingSubmission.tab_switch_count || 0);

        // Fetch questions
        const { data: questionsData } = await supabase
          .from("questions")
          .select(
            `
            *,
            answers(*)
          `,
          )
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

  // Auto-proceed if user is on SEB and SEB is required
  useEffect(() => {
    if (
      assignment?.require_seb &&
      isSEBValid &&
      !isSEBLoading &&
      showPreExamDialog
    ) {
      console.log("✓ User is on SEB and SEB is required - auto-proceeding");
      setShowPreExamDialog(false);
      // If face verification required, show it, otherwise start exam
      if (assignment.require_face_verification && !faceVerified) {
        setShowVerification(true);
      } else {
        setFaceVerified(true);
      }
    }
  }, [
    assignment?.require_seb,
    isSEBValid,
    isSEBLoading,
    showPreExamDialog,
    assignment?.require_face_verification,
    faceVerified,
  ]);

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

  // Webcam and Audio for proctoring
  useEffect(() => {
    if (faceVerified && assignment?.require_webcam) {
      console.log("[PROCTORING] Starting camera and audio...");
      startCamera().then(() => {
        console.log("[PROCTORING] Camera started");
        setWebcamActive(true);
      });
      startAudioDetection()
        .then(() => {
          console.log("[PROCTORING] Audio detection started");
        })
        .catch((err) => {
          console.error("[PROCTORING] Audio start error:", err);
        });
    }

    return () => {
      console.log("[PROCTORING] Stopping camera and audio");
      stopCamera();
      stopAudioDetection();
    };
  }, [
    faceVerified,
    assignment?.require_webcam,
    startCamera,
    stopCamera,
    startAudioDetection,
    stopAudioDetection,
  ]);

  // Periodic snapshot capture for supervision
  useEffect(() => {
    if (!webcamActive || !submissionId || !videoRef.current) return;

    const captureSnapshot = async () => {
      if (!videoRef.current) return;

      try {
        // Create canvas to capture frame
        const canvas = document.createElement("canvas");
        const video = videoRef.current;

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        // Draw current video frame
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        // Convert to base64 JPEG (compressed)
        const snapshotData = canvas.toDataURL("image/jpeg", 0.6);

        // Save to database
        await supabase.from("proctoring_snapshots").insert({
          submission_id: submissionId,
          snapshot_data: snapshotData,
          face_detected: faceDetected,
          face_count: faceCount,
        });
      } catch (error) {
        console.error("Snapshot capture error:", error);
      }
    };

    // Capture every 10 seconds for more real-time supervision
    const snapshotInterval = setInterval(captureSnapshot, 10000);

    // Take first snapshot immediately
    captureSnapshot();

    return () => clearInterval(snapshotInterval);
  }, [webcamActive, submissionId, faceDetected, faceCount, videoRef]);

  // Face detection monitoring with alerts
  useEffect(() => {
    if (!submissionId || !faceVerified) return;

    console.log("[FACE DEBUG] Monitoring started:", {
      faceDetected,
      faceCount,
    });

    let consecutiveNoFace = 0;
    let consecutiveMultipleFaces = 0;
    let lastAlertTime = 0;
    let lastMultipleFacesAlert = 0;

    const checkInterval = setInterval(async () => {
      console.log("[FACE DEBUG] Check:", {
        faceDetected,
        faceCount,
        consecutiveMultipleFaces,
      });
      // Check for no face
      if (!faceDetected) {
        consecutiveNoFace++;
        consecutiveMultipleFaces = 0;

        // Show toast alert immediately when face is not detected
        const now = Date.now();
        if (now - lastAlertTime > 10000) {
          // Alert every 10 seconds max
          toast({
            title: "⚠️ Visage non détecté",
            description:
              "Veuillez rester face à la caméra. Cet incident a été enregistré.",
            variant: "destructive",
            duration: 5000,
          });
          lastAlertTime = now;
        }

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
              .update({
                suspicious_count: (currentSubmission.suspicious_count || 0) + 1,
              })
              .eq("id", submissionId);
          }

          consecutiveNoFace = 0;
        }
      }
      // Check for multiple faces
      else if (faceCount > 1) {
        consecutiveMultipleFaces++;
        consecutiveNoFace = 0;
        console.log("[FACE DEBUG] Multiple faces detected!", {
          faceCount,
          consecutiveMultipleFaces,
        });

        const now = Date.now();
        if (now - lastMultipleFacesAlert > 15000) {
          // Alert every 15 seconds
          console.log("[FACE DEBUG] Showing alert for multiple faces");
          toast({
            title: "🚨 Plusieurs visages détectés",
            description: `${faceCount} personnes détectées ! Un seul candidat autorisé. Incident enregistré.`,
            variant: "destructive",
            duration: 6000,
          });
          lastMultipleFacesAlert = now;
        }

        if (consecutiveMultipleFaces >= 2) {
          // Log proctoring event
          await supabase.from("proctoring_events").insert({
            submission_id: submissionId,
            event_type: "multiple_faces",
            severity: "critical",
            event_data: { face_count: faceCount },
          });

          // Increment suspicious count more severely
          const { data: currentSubmission } = await supabase
            .from("submissions")
            .select("suspicious_count")
            .eq("id", submissionId)
            .single();

          if (currentSubmission) {
            await supabase
              .from("submissions")
              .update({
                suspicious_count: (currentSubmission.suspicious_count || 0) + 2,
              })
              .eq("id", submissionId);
          }

          consecutiveMultipleFaces = 0;
        }
      } else {
        consecutiveNoFace = 0;
        consecutiveMultipleFaces = 0;
      }
    }, 2000);

    return () => {
      console.log("[FACE DEBUG] Monitoring stopped");
      clearInterval(checkInterval);
    };
  }, [submissionId, faceDetected, faceCount, faceVerified, toast]);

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
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, [submissionId]);

  // Tab visibility with count and auto-submit
  useEffect(() => {
    const handleVisibilityChange = async () => {
      // Detect tab switch if exam has started (submission exists)
      // No need to wait for face verification - detect from start
      if (document.hidden && submissionId) {
        // Use ref to get the most up-to-date value
        const currentCount = tabSwitchCountRef.current;

        // If already at 3, submit immediately without incrementing
        if (currentCount >= 3) {
          toast({
            title: "🚫 Examen soumis automatiquement",
            description:
              "Vous avez déjà quitté l'onglet 3 fois. Soumission en cours...",
            variant: "destructive",
            duration: 3000,
          });

          setTimeout(() => {
            handleSubmit();
          }, 1000);
          return;
        }

        tabSwitchCountRef.current += 1;
        const newCount = tabSwitchCountRef.current;
        setTabSwitchCount(newCount);
        setShowTabSwitchWarning(true);

        // Log proctoring event
        await supabase.from("proctoring_events").insert({
          submission_id: submissionId,
          event_type: "tab_switch",
          severity: newCount >= 3 ? "critical" : "warning",
          event_data: { count: newCount },
        });

        // Update submission tab_switch_count
        await supabase
          .from("submissions")
          .update({ tab_switch_count: newCount })
          .eq("id", submissionId);

        // Increment suspicious count
        const { data: currentSubmission } = await supabase
          .from("submissions")
          .select("suspicious_count")
          .eq("id", submissionId)
          .single();

        if (currentSubmission) {
          await supabase
            .from("submissions")
            .update({
              suspicious_count: (currentSubmission.suspicious_count || 0) + 1,
            })
            .eq("id", submissionId);
        }

        // Show toast warning
        toast({
          title: "⚠️ Changement d'onglet détecté",
          description: `Avertissement ${newCount}/3. Restez sur cette page sinon l'examen sera soumis automatiquement.`,
          variant: newCount >= 3 ? "destructive" : "default",
          duration: 5000,
        });

        // Auto-submit after 3 attempts
        if (newCount >= 3) {
          toast({
            title: "🚫 Examen soumis automatiquement",
            description:
              "Vous avez quitté l'onglet 3 fois. L'examen a été soumis pour fraude.",
            variant: "destructive",
            duration: 8000,
          });

          // Submit exam automatically
          setTimeout(() => {
            handleSubmit();
          }, 2000);
        }

        // Hide warning after 3 seconds
        setTimeout(() => setShowTabSwitchWarning(false), 3000);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [submissionId]);

  // Window blur detection (détection de changement de focus)
  useEffect(() => {
    const handleBlur = async () => {
      if (submissionId && faceVerified) {
        // Log proctoring event
        await supabase.from("proctoring_events").insert({
          submission_id: submissionId,
          event_type: "window_blur",
          severity: "info",
          event_data: { timestamp: new Date().toISOString() },
        });

        toast({
          title: "⚠️ Perte de focus détectée",
          description: "Restez concentré sur l'examen. Incident enregistré.",
          variant: "default",
          duration: 3000,
        });
      }
    };

    window.addEventListener("blur", handleBlur);
    return () => window.removeEventListener("blur", handleBlur);
  }, [submissionId, faceVerified, toast]);

  // Gaze detection monitoring (détection de l'orientation du regard)
  useEffect(() => {
    if (!webcamActive || !submissionId || !faceVerified) return;

    let consecutiveLookingAway = 0;
    let lastGazeAlert = 0;

    const checkInterval = setInterval(async () => {
      if (isLookingAway) {
        consecutiveLookingAway++;

        const now = Date.now();
        if (consecutiveLookingAway >= 5 && now - lastGazeAlert > 20000) {
          // Alert après 5 détections consécutives (10 secondes) et max toutes les 20 secondes
          toast({
            title: "👀 Regard détourné",
            description: `Veuillez regarder l'écran. Direction détectée : ${gazeDirection}. Incident enregistré.`,
            variant: "destructive",
            duration: 4000,
          });
          lastGazeAlert = now;

          // Log proctoring event
          await supabase.from("proctoring_events").insert({
            submission_id: submissionId,
            event_type: "gaze_away",
            severity: "warning",
            event_data: {
              direction: gazeDirection,
              consecutive_count: consecutiveLookingAway,
            },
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
              .update({
                suspicious_count: (currentSubmission.suspicious_count || 0) + 1,
              })
              .eq("id", submissionId);
          }

          consecutiveLookingAway = 0;
        }
      } else {
        consecutiveLookingAway = 0;
      }
    }, 2000);

    return () => clearInterval(checkInterval);
  }, [
    webcamActive,
    submissionId,
    faceVerified,
    isLookingAway,
    gazeDirection,
    toast,
  ]);

  // Audio/Voice detection monitoring (détection de pics de voix)
  useEffect(() => {
    if (!submissionId || !faceVerified) return;

    console.log("[AUDIO DEBUG] Monitoring started:", {
      voiceDetected,
      currentVolume,
    });

    let voiceDetectionCount = 0;
    let lastVoiceAlert = 0;

    const checkInterval = setInterval(async () => {
      console.log("[AUDIO DEBUG] Check:", {
        voiceDetected,
        currentVolume,
        count: voiceDetectionCount,
      });

      if (voiceDetected && currentVolume > 30) {
        voiceDetectionCount++;
        console.log(
          "[AUDIO DEBUG] Voice detected! Count:",
          voiceDetectionCount,
        );

        const now = Date.now();
        if (voiceDetectionCount >= 3 && now - lastVoiceAlert > 25000) {
          // Alert après 3 détections et max toutes les 25 secondes
          toast({
            title: "🎤 Voix détectée",
            description: `Volume: ${Math.round(currentVolume)}%. Communication verbale non autorisée. Incident enregistré.`,
            variant: "destructive",
            duration: 5000,
          });
          lastVoiceAlert = now;

          // Log proctoring event
          await supabase.from("proctoring_events").insert({
            submission_id: submissionId,
            event_type: "voice_detected",
            severity: "warning",
            event_data: {
              volume: Math.round(currentVolume),
              detection_count: voiceDetectionCount,
            },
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
              .update({
                suspicious_count: (currentSubmission.suspicious_count || 0) + 1,
              })
              .eq("id", submissionId);
          }

          voiceDetectionCount = 0;
        }
      } else {
        voiceDetectionCount = Math.max(0, voiceDetectionCount - 1);
      }
    }, 3000);

    return () => {
      console.log("[AUDIO DEBUG] Monitoring stopped");
      clearInterval(checkInterval);
    };
  }, [submissionId, faceVerified, voiceDetected, currentVolume, toast]);

  // Periodic face verification to detect person substitution
  useEffect(() => {
    if (!submissionId || !faceVerified || !storedDescriptor || !webcamActive)
      return;

    console.log("[FACE VERIFICATION] Periodic verification started");

    let lastVerificationAlert = 0;

    const verificationInterval = setInterval(async () => {
      try {
        console.log("[FACE VERIFICATION] Checking face match...");

        const result = await verifyFace(storedDescriptor);

        console.log("[FACE VERIFICATION] Result:", {
          match: result.match,
          distance: result.distance,
        });

        // If distance > 0.6, it's likely a different person
        if (!result.match && result.distance > 0.6) {
          const now = Date.now();

          // Alert only once every 60 seconds to avoid spam
          if (now - lastVerificationAlert > 60000) {
            toast({
              title: "⚠️ Substitution de personne détectée",
              description: `Le visage actuel ne correspond pas au visage vérifié (distance: ${result.distance.toFixed(2)}). Incident critique enregistré.`,
              variant: "destructive",
              duration: 8000,
            });
            lastVerificationAlert = now;

            // Log critical proctoring event
            await supabase.from("proctoring_events").insert({
              submission_id: submissionId,
              event_type: "person_switch",
              severity: "critical",
              event_data: {
                distance: result.distance,
                threshold: 0.6,
              },
            });

            // Increment suspicious count heavily (this is serious)
            const { data: currentSubmission } = await supabase
              .from("submissions")
              .select("suspicious_count")
              .eq("id", submissionId)
              .single();

            if (currentSubmission) {
              await supabase
                .from("submissions")
                .update({
                  suspicious_count:
                    (currentSubmission.suspicious_count || 0) + 3,
                })
                .eq("id", submissionId);
            }
          }
        }
      } catch (error) {
        console.error("[FACE VERIFICATION] Error:", error);
      }
    }, 30000); // Check every 30 seconds

    return () => {
      console.log("[FACE VERIFICATION] Periodic verification stopped");
      clearInterval(verificationInterval);
    };
  }, [
    submissionId,
    faceVerified,
    storedDescriptor,
    webcamActive,
    verifyFace,
    toast,
  ]);

  const saveAnswers = async () => {
    if (!submissionId) return;

    try {
      for (const [questionId, answer] of Object.entries(answers)) {
        await supabase.from("student_answers").upsert(
          {
            submission_id: submissionId,
            question_id: questionId,
            selected_answer_id: answer.selected_answer_id || null,
            open_answer_text: answer.open_answer_text || null,
          },
          {
            onConflict: "submission_id,question_id",
          },
        );
      }
    } catch (error) {
      console.error("Save answers error:", error);
    }
  };

  const handleAnswerChange = (
    questionId: string,
    answer: Partial<StudentAnswer>,
  ) => {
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

      {/* Pre-Exam Dialog (SEB Download) */}
      {assignment && (
        <PreExamDialog
          open={showPreExamDialog}
          onOpenChange={setShowPreExamDialog}
          assignmentId={assignment.id}
          examTitle={assignment.title}
          requireSEB={assignment.require_seb}
          onProceed={() => {
            setShowPreExamDialog(false);
            // If face verification required, show it, otherwise start exam
            if (assignment.require_face_verification && !faceVerified) {
              setShowVerification(true);
            } else {
              setFaceVerified(true);
            }
          }}
        />
      )}

      {/* Pre-exam Screen */}
      {!faceVerified && !showVerification && (
        <div className="min-h-screen flex items-center justify-center p-4">
          <div className="text-center max-w-md">
            <Shield className="w-16 h-16 text-primary mx-auto mb-6" />
            <h1 className="font-display text-2xl font-bold text-foreground mb-4">
              {assignment?.title}
            </h1>
            <p className="text-muted-foreground mb-8">
              Cet examen est sécurisé. Veuillez vérifier votre identité pour
              commencer.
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
                {/* Tab Switch Warning */}
                {tabSwitchCount > 0 && (
                  <div
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${
                      tabSwitchCount >= 3
                        ? "bg-destructive/10 text-destructive animate-pulse"
                        : tabSwitchCount >= 2
                          ? "bg-warning/10 text-warning"
                          : "bg-yellow-500/10 text-yellow-600"
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4" />
                    <span>{Math.min(tabSwitchCount, 3)}/3 changements</span>
                  </div>
                )}

                {/* Webcam indicator */}
                {assignment?.require_webcam && (
                  <div
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm ${
                      webcamActive && faceDetected
                        ? "bg-accent/10 text-accent"
                        : "bg-warning/10 text-warning"
                    }`}
                  >
                    {webcamActive ? (
                      <Camera className="w-4 h-4" />
                    ) : (
                      <CameraOff className="w-4 h-4" />
                    )}
                    <span className="hidden sm:inline">
                      {faceDetected
                        ? "Surveillance active"
                        : "Visage non détecté"}
                    </span>
                  </div>
                )}

                {/* Timer */}
                <div
                  className={`flex items-center gap-2 px-4 py-1.5 rounded-full font-mono ${
                    isTimeWarning
                      ? "bg-destructive/10 text-destructive animate-pulse"
                      : "bg-secondary text-foreground"
                  }`}
                >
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
                      if (
                        assignment?.allow_backtrack ||
                        idx >= currentQuestionIndex
                      ) {
                        setCurrentQuestionIndex(idx);
                      }
                    }}
                    disabled={
                      !assignment?.allow_backtrack && idx < currentQuestionIndex
                    }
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
                        Question {currentQuestionIndex + 1} sur{" "}
                        {questions.length}
                      </span>
                      <span className="text-sm font-medium text-primary">
                        {currentQuestion.points} point
                        {currentQuestion.points > 1 ? "s" : ""}
                      </span>
                    </div>

                    <h2 className="text-lg font-medium text-foreground mb-6">
                      {currentQuestion.question_text}
                    </h2>

                    {(currentQuestion.question_type === "mcq" ||
                      currentQuestion.question_type === "true_false") &&
                    currentQuestion.answers &&
                    currentQuestion.answers.length > 0 ? (
                      <RadioGroup
                        value={
                          answers[currentQuestion.id]?.selected_answer_id || ""
                        }
                        onValueChange={(value) =>
                          handleAnswerChange(currentQuestion.id, {
                            selected_answer_id: value,
                          })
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
                                answers[currentQuestion.id]
                                  ?.selected_answer_id === answer.id
                                  ? "border-primary bg-primary/5"
                                  : "border-border hover:border-primary/30"
                              }`}
                            >
                              <RadioGroupItem
                                value={answer.id}
                                id={answer.id}
                              />
                              <span className="text-foreground">
                                {answer.answer_text}
                              </span>
                            </Label>
                          ))}
                      </RadioGroup>
                    ) : currentQuestion.question_type === "open" ? (
                      <Textarea
                        value={
                          answers[currentQuestion.id]?.open_answer_text || ""
                        }
                        onChange={(e) =>
                          handleAnswerChange(currentQuestion.id, {
                            open_answer_text: e.target.value,
                          })
                        }
                        placeholder="Rédigez votre réponse ici..."
                        rows={8}
                        className="resize-none"
                      />
                    ) : (
                      <div className="p-4 bg-destructive/10 border border-destructive/30 rounded-lg">
                        <p className="text-destructive text-sm">
                          ⚠️ Cette question n'a pas de réponses configurées.
                          Contactez votre enseignant.
                        </p>
                      </div>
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
                onClick={() =>
                  setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))
                }
                disabled={
                  currentQuestionIndex === 0 || !assignment?.allow_backtrack
                }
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
                <Button
                  variant="hero"
                  onClick={() => setShowSubmitDialog(true)}
                >
                  <Send className="w-4 h-4 mr-2" />
                  Soumettre
                </Button>
              )}
            </div>
          </footer>

          {/* Webcam Preview - Surveillance */}
          {assignment?.require_webcam && (
            <div className="fixed bottom-28 right-6 w-48 h-36 rounded-xl overflow-hidden border-2 border-primary/50 shadow-2xl bg-black z-40">
              <video
                ref={videoRef}
                className="w-full h-full object-cover"
                style={{ transform: "scaleX(-1)" }}
                playsInline
                muted
                autoPlay
              />
              <canvas ref={canvasRef} className="hidden" />
              {/* Status indicator */}
              <div
                className={`absolute top-2 right-2 w-3 h-3 rounded-full ${
                  faceDetected
                    ? "bg-accent shadow-lg shadow-accent/50"
                    : "bg-warning animate-pulse"
                }`}
              />
              {/* Label */}
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent px-2 py-1">
                <p className="text-xs text-white font-medium flex items-center gap-1">
                  <Camera className="w-3 h-3" />
                  Surveillance active
                </p>
              </div>
            </div>
          )}

          {/* Debug Panel - Audio & Face Detection */}
          {assignment?.require_webcam && (
            <div className="fixed bottom-28 left-6 bg-black/80 text-white p-3 rounded-lg text-xs font-mono z-40 max-w-xs">
              <div className="space-y-1">
                <div className="font-bold text-accent mb-2">🔬 DEBUG</div>
                <div className="flex justify-between">
                  <span>Audio:</span>
                  <span
                    className={
                      voiceDetected ? "text-red-400" : "text-green-400"
                    }
                  >
                    {voiceDetected ? "🎤 DETECTÉ" : "✓ Silencieux"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Volume:</span>
                  <span>{Math.round(currentVolume)}%</span>
                </div>
                <div className="w-full bg-gray-700 h-2 rounded-full overflow-hidden mt-1">
                  <div
                    className={`h-full transition-all ${currentVolume > 30 ? "bg-red-500" : "bg-green-500"}`}
                    style={{ width: `${currentVolume}%` }}
                  />
                </div>
                <div className="flex justify-between mt-2">
                  <span>Visages:</span>
                  <span
                    className={
                      faceCount > 1
                        ? "text-red-400"
                        : faceCount === 1
                          ? "text-green-400"
                          : "text-yellow-400"
                    }
                  >
                    {faceCount === 0
                      ? "⚠️ Aucun"
                      : faceCount === 1
                        ? "✓ 1"
                        : `🚨 ${faceCount}`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Regard:</span>
                  <span
                    className={
                      isLookingAway ? "text-yellow-400" : "text-green-400"
                    }
                  >
                    {isLookingAway ? `👁️ ${gazeDirection}` : "✓ Centre"}
                  </span>
                </div>
              </div>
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
              Vous avez répondu à {Object.keys(answers).length} question(s) sur{" "}
              {questions.length}. Cette action est irréversible.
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
