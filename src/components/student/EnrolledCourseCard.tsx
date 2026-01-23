import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { BookOpen, Calendar, Play, Users, LogOut, Loader2 } from "lucide-react";

interface Assignment {
  id: string;
  title: string;
  start_date_time: string;
  end_date_time: string;
  duration_minutes: number;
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
  const { toast } = useToast();
  const navigate = useNavigate();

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
                Inscrit le {new Date(enrollment.enrolled_at).toLocaleDateString("fr-FR")}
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
                return (
                  <div
                    key={assignment.id}
                    className={`flex items-center justify-between p-3 rounded-lg ${
                      available ? "bg-accent/10" : "bg-secondary/50"
                    }`}
                  >
                    <div>
                      <p className="font-medium text-sm text-foreground">
                        {assignment.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(assignment.start_date_time).toLocaleDateString("fr-FR", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {" • "}
                        {assignment.duration_minutes} min
                      </p>
                    </div>
                    {available && (
                      <Button
                        size="sm"
                        onClick={() => navigate(`/exam/${assignment.id}`)}
                      >
                        <Play className="w-4 h-4 mr-1" />
                        Commencer
                      </Button>
                    )}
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
