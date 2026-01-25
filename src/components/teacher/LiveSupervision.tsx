import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Users,
  AlertTriangle,
  CheckCircle2,
  Eye,
  Clock,
  RefreshCw,
  Video,
  VideoOff,
} from "lucide-react";

interface ActiveSubmission {
  id: string;
  student_id: string;
  assignment_id: string;
  status: string;
  started_at: string;
  suspicious_count: number;
  face_verified: boolean;
  student_name?: string;
  assignment_title?: string;
}

interface Alert {
  id: string;
  submission_id: string;
  event_type: string;
  severity: string;
  created_at: string;
  student_name?: string;
}

export const LiveSupervision = () => {
  const [activeSubmissions, setActiveSubmissions] = useState<ActiveSubmission[]>([]);
  const [recentAlerts, setRecentAlerts] = useState<Alert[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedSubmission, setSelectedSubmission] = useState<string | null>(null);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Step 1: Fetch professor's assignments
      const { data: assignmentsData } = await supabase
        .from("assignments")
        .select("id, title")
        .eq("professor_id", user.id);

      if (!assignmentsData || assignmentsData.length === 0) {
        setActiveSubmissions([]);
        setRecentAlerts([]);
        setIsLoading(false);
        return;
      }

      const assignmentIds = assignmentsData.map(a => a.id);
      const assignmentMap = new Map(assignmentsData.map(a => [a.id, a.title]));

      // Step 2: Fetch active submissions for those assignments
      const { data: submissionsData } = await supabase
        .from("submissions")
        .select("*")
        .in("assignment_id", assignmentIds)
        .eq("status", "in_progress")
        .order("started_at", { ascending: false });

      if (submissionsData && submissionsData.length > 0) {
        // Fetch student profiles
        const studentIds = [...new Set(submissionsData.map(s => s.student_id))];
        const { data: profilesData } = await supabase
          .from("profiles")
          .select("user_id, first_name, last_name")
          .in("user_id", studentIds);

        const profilesMap = new Map(profilesData?.map(p => [p.user_id, p]) || []);

        const formattedSubmissions = submissionsData.map((s: any) => {
          const profile = profilesMap.get(s.student_id);
          return {
            ...s,
            student_name: profile ? `${profile.first_name} ${profile.last_name}`.trim() : "Étudiant",
            assignment_title: assignmentMap.get(s.assignment_id) || "Examen",
          };
        });
        setActiveSubmissions(formattedSubmissions);

        // Fetch recent proctoring events for these submissions
        const submissionIds = submissionsData.map(s => s.id);
        const { data: eventsData } = await supabase
          .from("proctoring_events")
          .select("*")
          .in("submission_id", submissionIds)
          .in("severity", ["warning", "error"])
          .order("created_at", { ascending: false })
          .limit(20);

        if (eventsData) {
          const formattedAlerts = eventsData.map((e: any) => {
            const submission = submissionsData.find(s => s.id === e.submission_id);
            const profile = submission ? profilesMap.get(submission.student_id) : null;
            return {
              ...e,
              student_name: profile ? `${profile.first_name} ${profile.last_name}`.trim() : "Étudiant",
            };
          });
          setRecentAlerts(formattedAlerts);
        }
      } else {
        setActiveSubmissions([]);
        
        // Still fetch recent alerts from all submissions
        const { data: allSubmissions } = await supabase
          .from("submissions")
          .select("id, student_id")
          .in("assignment_id", assignmentIds);

        if (allSubmissions && allSubmissions.length > 0) {
          const submissionIds = allSubmissions.map(s => s.id);
          const studentIds = [...new Set(allSubmissions.map(s => s.student_id))];
          
          const { data: profilesData } = await supabase
            .from("profiles")
            .select("user_id, first_name, last_name")
            .in("user_id", studentIds);

          const profilesMap = new Map(profilesData?.map(p => [p.user_id, p]) || []);

          const { data: eventsData } = await supabase
            .from("proctoring_events")
            .select("*")
            .in("submission_id", submissionIds)
            .in("severity", ["warning", "error"])
            .order("created_at", { ascending: false })
            .limit(20);

          if (eventsData) {
            const formattedAlerts = eventsData.map((e: any) => {
              const submission = allSubmissions.find(s => s.id === e.submission_id);
              const profile = submission ? profilesMap.get(submission.student_id) : null;
              return {
                ...e,
                student_name: profile ? `${profile.first_name} ${profile.last_name}`.trim() : "Étudiant",
              };
            });
            setRecentAlerts(formattedAlerts);
          }
        } else {
          setRecentAlerts([]);
        }
      }
    } catch (error) {
      console.error("Fetch supervision data error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    // Set up realtime subscription for new alerts
    const channel = supabase
      .channel("supervision")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "proctoring_events",
        },
        () => {
          fetchData();
        }
      )
      .subscribe();

    // Refresh every 30 seconds
    const interval = setInterval(fetchData, 30000);

    return () => {
      channel.unsubscribe();
      clearInterval(interval);
    };
  }, []);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "error":
        return "text-destructive bg-destructive/10";
      case "warning":
        return "text-warning bg-warning/10";
      default:
        return "text-muted-foreground bg-secondary";
    }
  };

  const getEventLabel = (eventType: string) => {
    const labels: Record<string, string> = {
      face_not_detected: "Visage non détecté",
      multiple_faces: "Plusieurs visages",
      tab_switch: "Changement d'onglet",
      window_blur: "Fenêtre inactive",
      copy_paste: "Copier-coller détecté",
      suspicious_audio: "Audio suspect",
      screen_share_stopped: "Partage d'écran arrêté",
    };
    return labels[eventType] || eventType;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <RefreshCw className="w-6 h-6 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">
            Supervision en temps réel
          </h1>
          <p className="text-muted-foreground mt-1">
            Surveillez les examens en cours et gérez les alertes
          </p>
        </div>
        <Button variant="outline" onClick={fetchData}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Actualiser
        </Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Active Sessions */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-foreground flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              Sessions actives ({activeSubmissions.length})
            </h2>
          </div>

          {activeSubmissions.length === 0 ? (
            <div className="bg-card rounded-xl p-8 border border-border text-center">
              <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center mx-auto mb-4">
                <Users className="w-6 h-6 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground">Aucun examen en cours</p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {activeSubmissions.map((submission, index) => (
                <motion.div
                  key={submission.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className={`bg-card rounded-xl p-4 border transition-colors cursor-pointer ${
                    selectedSubmission === submission.id
                      ? "border-primary"
                      : "border-border hover:border-primary/30"
                  }`}
                  onClick={() => setSelectedSubmission(
                    selectedSubmission === submission.id ? null : submission.id
                  )}
                >
                  <div className="flex items-start gap-3">
                    <div className="relative">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <span className="text-sm font-bold text-primary">
                          {submission.student_name?.charAt(0) || "E"}
                        </span>
                      </div>
                      <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-card ${
                        submission.face_verified ? "bg-accent" : "bg-warning"
                      }`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground truncate">
                        {submission.student_name}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {submission.assignment_title}
                      </p>
                      <div className="flex items-center gap-3 mt-2 text-xs">
                        <span className="flex items-center gap-1 text-muted-foreground">
                          <Clock className="w-3 h-3" />
                          {new Date(submission.started_at).toLocaleTimeString("fr-FR", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        {submission.suspicious_count > 0 && (
                          <span className="flex items-center gap-1 text-warning">
                            <AlertTriangle className="w-3 h-3" />
                            {submission.suspicious_count}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      {submission.face_verified ? (
                        <Video className="w-4 h-4 text-accent" />
                      ) : (
                        <VideoOff className="w-4 h-4 text-muted-foreground" />
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Alerts Panel */}
        <div className="space-y-4">
          <h2 className="font-semibold text-foreground flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-warning" />
            Alertes récentes
          </h2>

          <div className="bg-card rounded-xl border border-border overflow-hidden">
            {recentAlerts.length === 0 ? (
              <div className="p-6 text-center">
                <CheckCircle2 className="w-8 h-8 text-accent mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">Aucune alerte</p>
              </div>
            ) : (
              <div className="divide-y divide-border max-h-96 overflow-y-auto">
                {recentAlerts.map((alert) => (
                  <div key={alert.id} className="p-3 hover:bg-secondary/30 transition-colors">
                    <div className="flex items-start gap-3">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${getSeverityColor(alert.severity)}`}>
                        <AlertTriangle className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">
                          {getEventLabel(alert.event_type)}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {alert.student_name}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {new Date(alert.created_at).toLocaleTimeString("fr-FR")}
                        </p>
                      </div>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <Eye className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
