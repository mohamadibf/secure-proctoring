import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Users,
  AlertTriangle,
  CheckCircle2,
  Eye,
  Clock,
  RefreshCw,
  Video,
  VideoOff,
  X,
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
  latest_snapshot?: string;
  snapshot_updated_at?: string;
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
  const [activeSubmissions, setActiveSubmissions] = useState<
    ActiveSubmission[]
  >([]);
  const [recentAlerts, setRecentAlerts] = useState<Alert[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedSubmission, setSelectedSubmission] = useState<string | null>(
    null,
  );
  const [liveSnapshot, setLiveSnapshot] = useState<{
    snapshot_data: string;
    captured_at: string;
  } | null>(null);

  // Refresh live snapshot for selected student
  const refreshLiveSnapshot = async (submissionId: string) => {
    try {
      // @ts-ignore - proctoring_snapshots table not in generated types yet
      const { data } = await supabase
        .from("proctoring_snapshots")
        .select("snapshot_data, captured_at")
        .eq("submission_id", submissionId)
        .order("captured_at", { ascending: false })
        .limit(1)
        .single();

      if (data) {
        // @ts-ignore - proctoring_snapshots type not in generated types yet
        setLiveSnapshot(data);
      }
    } catch (error) {
      console.error("Failed to refresh snapshot:", error);
    }
  };

  // Auto-refresh snapshot when modal is open
  useEffect(() => {
    if (!selectedSubmission) {
      setLiveSnapshot(null);
      return;
    }

    // Initial load
    refreshLiveSnapshot(selectedSubmission);

    // Refresh every 5 seconds for real-time feel
    const interval = setInterval(() => {
      refreshLiveSnapshot(selectedSubmission);
    }, 5000);

    return () => clearInterval(interval);
  }, [selectedSubmission]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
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

      const assignmentIds = assignmentsData.map((a) => a.id);
      const assignmentMap = new Map(
        assignmentsData.map((a) => [a.id, a.title]),
      );

      // Step 2: Fetch active submissions for those assignments
      const { data: submissionsData } = await supabase
        .from("submissions")
        .select("*")
        .in("assignment_id", assignmentIds)
        .eq("status", "in_progress")
        .order("started_at", { ascending: false });

      if (submissionsData && submissionsData.length > 0) {
        // Fetch student profiles
        const studentIds = [
          ...new Set(submissionsData.map((s) => s.student_id)),
        ];
        const { data: profilesData } = await supabase
          .from("profiles")
          .select("user_id, first_name, last_name")
          .in("user_id", studentIds);

        const profilesMap = new Map(
          profilesData?.map((p) => [p.user_id, p]) || [],
        );

        // Fetch latest snapshots for each submission
        const snapshotSubmissionIds = submissionsData.map((s) => s.id);
        // @ts-ignore - proctoring_snapshots table not in generated types yet
        const { data: snapshotsData } = await supabase
          .from("proctoring_snapshots")
          .select("submission_id, snapshot_data, captured_at")
          .in("submission_id", snapshotSubmissionIds)
          .order("captured_at", { ascending: false });

        // Create map of latest snapshot per submission
        const snapshotsMap = new Map();
        if (snapshotsData) {
          // @ts-ignore - proctoring_snapshots type not in generated types yet
          snapshotsData.forEach((snapshot) => {
            // @ts-ignore
            if (!snapshotsMap.has(snapshot.submission_id)) {
              // @ts-ignore
              snapshotsMap.set(snapshot.submission_id, snapshot);
            }
          });
        }

        const formattedSubmissions = submissionsData.map((s: any) => {
          const profile = profilesMap.get(s.student_id);
          const snapshot = snapshotsMap.get(s.id);
          return {
            ...s,
            student_name: profile
              ? `${profile.first_name} ${profile.last_name}`.trim()
              : "Étudiant",
            assignment_title: assignmentMap.get(s.assignment_id) || "Examen",
            latest_snapshot: snapshot?.snapshot_data,
            snapshot_updated_at: snapshot?.captured_at,
          };
        });
        setActiveSubmissions(formattedSubmissions);

        // Fetch recent proctoring events for these submissions
        const submissionIds = submissionsData.map((s) => s.id);
        const { data: eventsData } = await supabase
          .from("proctoring_events")
          .select("*")
          .in("submission_id", submissionIds)
          .in("severity", ["warning", "error"])
          .order("created_at", { ascending: false })
          .limit(20);

        if (eventsData) {
          const formattedAlerts = eventsData.map((e: any) => {
            const submission = submissionsData.find(
              (s) => s.id === e.submission_id,
            );
            const profile = submission
              ? profilesMap.get(submission.student_id)
              : null;
            return {
              ...e,
              student_name: profile
                ? `${profile.first_name} ${profile.last_name}`.trim()
                : "Étudiant",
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
          const submissionIds = allSubmissions.map((s) => s.id);
          const studentIds = [
            ...new Set(allSubmissions.map((s) => s.student_id)),
          ];

          const { data: profilesData } = await supabase
            .from("profiles")
            .select("user_id, first_name, last_name")
            .in("user_id", studentIds);

          const profilesMap = new Map(
            profilesData?.map((p) => [p.user_id, p]) || [],
          );

          const { data: eventsData } = await supabase
            .from("proctoring_events")
            .select("*")
            .in("submission_id", submissionIds)
            .in("severity", ["warning", "error"])
            .order("created_at", { ascending: false })
            .limit(20);

          if (eventsData) {
            const formattedAlerts = eventsData.map((e: any) => {
              const submission = allSubmissions.find(
                (s) => s.id === e.submission_id,
              );
              const profile = submission
                ? profilesMap.get(submission.student_id)
                : null;
              return {
                ...e,
                student_name: profile
                  ? `${profile.first_name} ${profile.last_name}`.trim()
                  : "Étudiant",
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
        },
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
                  onClick={() =>
                    setSelectedSubmission(
                      selectedSubmission === submission.id
                        ? null
                        : submission.id,
                    )
                  }
                >
                  <div className="flex items-start gap-3">
                    {/* Webcam Preview or Avatar */}
                    <div className="relative">
                      {submission.latest_snapshot ? (
                        <div className="w-16 h-16 rounded-lg overflow-hidden border-2 border-border">
                          <img
                            src={submission.latest_snapshot}
                            alt={`${submission.student_name} webcam`}
                            className="w-full h-full object-cover"
                          />
                          {submission.snapshot_updated_at && (
                            <div className="absolute bottom-0 left-0 right-0 bg-black/70 text-white text-[10px] px-1 py-0.5 text-center">
                              {new Date(
                                submission.snapshot_updated_at,
                              ).toLocaleTimeString("fr-FR", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="w-16 h-16 rounded-lg bg-primary/10 flex items-center justify-center">
                          <span className="text-lg font-bold text-primary">
                            {submission.student_name?.charAt(0) || "E"}
                          </span>
                        </div>
                      )}
                      <div
                        className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-card ${
                          submission.face_verified ? "bg-accent" : "bg-warning"
                        }`}
                      />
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
                          {new Date(submission.started_at).toLocaleTimeString(
                            "fr-FR",
                            {
                              hour: "2-digit",
                              minute: "2-digit",
                            },
                          )}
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
                  <div
                    key={alert.id}
                    className="p-3 hover:bg-secondary/30 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${getSeverityColor(alert.severity)}`}
                      >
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
                          {new Date(alert.created_at).toLocaleTimeString(
                            "fr-FR",
                          )}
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

      {/* Student Detail Modal */}
      <Dialog
        open={!!selectedSubmission}
        onOpenChange={(open) => !open && setSelectedSubmission(null)}
      >
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          {selectedSubmission &&
            (() => {
              const submission = activeSubmissions.find(
                (s) => s.id === selectedSubmission,
              );
              if (!submission) return null;

              return (
                <>
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <span className="text-lg font-bold text-primary">
                          {submission.student_name?.charAt(0) || "E"}
                        </span>
                      </div>
                      <div>
                        <p className="text-lg font-semibold">
                          {submission.student_name}
                        </p>
                        <p className="text-sm text-muted-foreground font-normal">
                          {submission.assignment_title}
                        </p>
                      </div>
                    </DialogTitle>
                  </DialogHeader>

                  <div className="space-y-6 mt-4">
                    {/* Live Video Feed */}
                    <div>
                      <h3 className="font-medium text-foreground mb-3 flex items-center gap-2">
                        <Video className="w-4 h-4" />
                        Flux vidéo en direct
                      </h3>
                      {liveSnapshot?.snapshot_data ? (
                        <div className="relative rounded-lg overflow-hidden border-2 border-border bg-black">
                          <img
                            src={liveSnapshot.snapshot_data}
                            alt={`${submission.student_name} webcam`}
                            className="w-full h-auto"
                          />
                          {liveSnapshot.captured_at && (
                            <div className="absolute top-3 right-3 bg-black/70 text-white text-xs px-3 py-1.5 rounded-full flex items-center gap-1">
                              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                              Dernière mise à jour:{" "}
                              {new Date(
                                liveSnapshot.captured_at,
                              ).toLocaleTimeString("fr-FR")}
                            </div>
                          )}
                          <div className="absolute bottom-3 left-3 flex gap-2">
                            <div
                              className={`px-3 py-1.5 rounded-full text-xs font-medium ${
                                submission.face_verified
                                  ? "bg-accent text-white"
                                  : "bg-warning text-black"
                              }`}
                            >
                              {submission.face_verified
                                ? "✓ Visage vérifié"
                                : "⚠ Non vérifié"}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-secondary/30 rounded-lg p-12 text-center border border-dashed border-border">
                          <VideoOff className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                          <p className="text-muted-foreground">
                            Aucune capture vidéo disponible
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Session Info */}
                    <div className="grid grid-cols-3 gap-4">
                      <div className="bg-secondary/30 rounded-lg p-4">
                        <p className="text-xs text-muted-foreground mb-1">
                          Heure de début
                        </p>
                        <p className="font-semibold text-foreground">
                          {new Date(submission.started_at).toLocaleTimeString(
                            "fr-FR",
                          )}
                        </p>
                      </div>
                      <div className="bg-secondary/30 rounded-lg p-4">
                        <p className="text-xs text-muted-foreground mb-1">
                          Alertes suspectes
                        </p>
                        <p className="font-semibold text-foreground flex items-center gap-2">
                          {submission.suspicious_count}{" "}
                          {submission.suspicious_count > 0 && (
                            <AlertTriangle className="w-4 h-4 text-warning" />
                          )}
                        </p>
                      </div>
                      <div className="bg-secondary/30 rounded-lg p-4">
                        <p className="text-xs text-muted-foreground mb-1">
                          Statut
                        </p>
                        <p className="font-semibold text-accent">En cours</p>
                      </div>
                    </div>

                    {/* Recent Alerts for this student */}
                    <div>
                      <h3 className="font-medium text-foreground mb-3 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4" />
                        Historique des alertes
                      </h3>
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {recentAlerts
                          .filter((a) => a.submission_id === submission.id)
                          .map((alert) => (
                            <div
                              key={alert.id}
                              className={`p-3 rounded-lg flex items-center gap-3 ${getSeverityColor(alert.severity)}`}
                            >
                              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                              <div className="flex-1">
                                <p className="text-sm font-medium">
                                  {getEventLabel(alert.event_type)}
                                </p>
                                <p className="text-xs opacity-80">
                                  {new Date(alert.created_at).toLocaleString(
                                    "fr-FR",
                                  )}
                                </p>
                              </div>
                            </div>
                          ))}
                        {recentAlerts.filter(
                          (a) => a.submission_id === submission.id,
                        ).length === 0 && (
                          <div className="bg-accent/10 border border-accent/30 rounded-lg p-6 text-center">
                            <CheckCircle2 className="w-8 h-8 text-accent mx-auto mb-2" />
                            <p className="text-sm text-muted-foreground">
                              Aucune alerte pour cet étudiant
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}
        </DialogContent>
      </Dialog>
    </div>
  );
};
