import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  BookOpen,
  Calendar,
  Play,
  Users,
  LogOut,
  Loader2,
  CheckCircle2,
} from "lucide-react";

interface Assignment {
  id: string;
  title: string;
  start_date_time: string;
  end_date_time: string;
  duration_minutes: number;
}

interface SubmissionStatus {
  [assignmentId: string]: "submitted" | "in_progress" | null;
}

interface EnrolledCourseCardProps {
  enrollment: {
    id: string;
    course_id: string;
    enrolled_at: string;
    courses: {
      id: string;
      title: string;
      description: string | null;
      professor_id: string;
    };
  };
  upcomingAssignments: Assignment[];
  onUnenroll: () => void;
}

export function EnrolledCourseCard({
  enrollment,
  upcomingAssignments,
  onUnenroll,
}: EnrolledCourseCardProps) {
  const [isUnenrolling, setIsUnenrolling] = useState(false);
  const [submissionStatus, setSubmissionStatus] = useState<SubmissionStatus>(
    {},
  );
  const [isLoadingSubmissions, setIsLoadingSubmissions] = useState(true);
  const { toast } = useToast();
  const navigate = useNavigate();

  // Load submission status for all assignments
  useEffect(() => {
    let isMounted = true;

    const loadSubmissionStatus = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user || !isMounted) return;

        const assignmentIds = upcomingAssignments.map((a) => a.id);
        if (assignmentIds.length === 0) {
          if (isMounted) setIsLoadingSubmissions(false);
          return;
        }

        const { data, error } = await supabase
          .from("submissions")
          .select("assignment_id, status")
          .eq("student_id", user.id)
          .in("assignment_id", assignmentIds);

        if (error) {
          console.error("Error loading submissions:", error);
          if (isMounted) setIsLoadingSubmissions(false);
          return;
        }

        const statusMap: SubmissionStatus = {};
        data?.forEach((submission) => {
          statusMap[submission.assignment_id] = submission.status as
            | "submitted"
            | "in_progress";
        });

        if (isMounted) {
          setSubmissionStatus(statusMap);
          setIsLoadingSubmissions(false);
        }
      } catch (err) {
        console.error("Exception loading submissions:", err);
        if (isMounted) setIsLoadingSubmissions(false);
      }
    };

    const setupListener = async () => {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!isMounted || !authUser) return;

      const channel = supabase
        .channel(`submissions-${authUser.id}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "submissions",
            filter: `student_id=eq.${authUser.id}`,
          },
          (payload) => {
            // Reload submission status when submission changes
            if (isMounted) {
              loadSubmissionStatus();
            }
          },
        )
        .subscribe();

      return channel;
    };

    loadSubmissionStatus();
    setupListener();

    return () => {
      isMounted = false;
    };
  }, [upcomingAssignments]);

  const handleUnenroll = async () => {
    if (!confirm("Êtes-vous sûr de vouloir vous désinscrire de ce cours ?")) {
      return;
    }

    setIsUnenrolling(true);
    try {
      const { error } = await supabase
        .from("course_enrollments")
        .delete()
        .eq("id", enrollment.id);

      if (error) throw error;

      toast({
        title: "Désinscription réussie",
        description: `Vous êtes désinscrit du cours "${enrollment.courses.title}".`,
      });

      onUnenroll();
    } catch (error) {
      console.error("Unenroll error:", error);
      toast({
        title: "Erreur",
        description: "Impossible de se désinscrire du cours.",
        variant: "destructive",
      });
    } finally {
      setIsUnenrolling(false);
    }
  };

  const isExamAvailable = (assignment: Assignment) => {
    const now = new Date();
    const start = new Date(assignment.start_date_time);
    const end = new Date(assignment.end_date_time);
    return now >= start && now <= end;
  };

  const handleViewResults = async (assignmentId: string) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // Get the submission ID to link to results
      const { data, error } = await supabase
        .from("submissions")
        .select("id")
        .eq("student_id", user.id)
        .eq("assignment_id", assignmentId)
        .single();

      if (error) {
        console.error("Error fetching submission:", error);
        return;
      }

      navigate(`/results/${data.id}`);
    } catch (err) {
      console.error("Exception fetching submission:", err);
    }
  };

  return (
    <div className="bg-card rounded-2xl border border-border overflow-hidden">
      <div className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <BookOpen className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold text-lg text-foreground">
                {enrollment.courses.title}
              </h3>
              <p className="text-sm text-muted-foreground">
                Inscrit le{" "}
                {new Date(enrollment.enrolled_at).toLocaleDateString("fr-FR")}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleUnenroll}
            disabled={isUnenrolling}
            className="text-destructive hover:text-destructive hover:bg-destructive/10"
          >
            {isUnenrolling ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LogOut className="w-4 h-4" />
            )}
          </Button>
        </div>

        {enrollment.courses.description && (
          <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
            {enrollment.courses.description}
          </p>
        )}

        {/* Upcoming Exams */}
        {upcomingAssignments.length > 0 && (
          <div className="mt-4 pt-4 border-t border-border">
            <h4 className="text-sm font-medium text-foreground mb-3 flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              Examens à venir
            </h4>
            <div className="space-y-2">
              {upcomingAssignments.map((assignment) => {
                const available = isExamAvailable(assignment);
                const hasSubmitted =
                  submissionStatus[assignment.id] === "submitted";
                const isInProgress =
                  submissionStatus[assignment.id] === "in_progress";

                return (
                  <div
                    key={assignment.id}
                    className={`flex items-center justify-between p-3 rounded-lg ${
                      hasSubmitted
                        ? "bg-secondary/50"
                        : available
                          ? "bg-accent/10"
                          : "bg-secondary/50"
                    }`}
                  >
                    <div>
                      <p className="font-medium text-sm text-foreground">
                        {assignment.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(
                          assignment.start_date_time,
                        ).toLocaleDateString("fr-FR", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {" • "}
                        {assignment.duration_minutes} min
                      </p>
                    </div>
                    {hasSubmitted ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleViewResults(assignment.id)}
                      >
                        <CheckCircle2 className="w-4 h-4 mr-1" />
                        Soumis
                      </Button>
                    ) : isInProgress ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate(`/exam/${assignment.id}`)}
                      >
                        <Play className="w-4 h-4 mr-1" />
                        Continuer
                      </Button>
                    ) : available ? (
                      <Button
                        size="sm"
                        onClick={() => navigate(`/exam/${assignment.id}`)}
                      >
                        <Play className="w-4 h-4 mr-1" />
                        Commencer
                      </Button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
