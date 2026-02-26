import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Shield,
  Eye,
  Users,
  AlertTriangle,
  Camera,
  Mic,
  ArrowLeft,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
} from "lucide-react";

interface Submission {
  id: string;
  student_id: string;
  status: string;
  face_verified: boolean;
  suspicious_count: number;
  tab_switch_count: number;
  created_at: string;
  profiles: {
    full_name: string;
    email: string;
  };
}

interface ProctoringEvent {
  id: string;
  submission_id: string;
  event_type: string;
  severity: string;
  event_data: any;
  created_at: string;
}

interface Assignment {
  id: string;
  title: string;
  duration_minutes: number;
  require_webcam: boolean;
  require_face_verification: boolean;
}

const ProctorDashboard = () => {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [events, setEvents] = useState<ProctoringEvent[]>([]);
  const [selectedSubmission, setSelectedSubmission] = useState<string | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);

  // Load assignment and submissions
  useEffect(() => {
    const loadData = async () => {
      if (!assignmentId) return;

      try {
        // Check authorization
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
            variant: "destructive",
          });
          navigate("/teacher-dashboard");
          return;
        }

        setAssignment(assignmentData);

        // Fetch active submissions
        const { data: submissionsData, error: submissionsError } =
          await supabase
            .from("submissions")
            .select(
              `
            *,
            profiles:student_id (
              full_name,
              email
            )
          `,
            )
            .eq("assignment_id", assignmentId)
            .order("created_at", { ascending: false });

        if (submissionsError) throw submissionsError;

        setSubmissions(submissionsData || []);

        // Load all recent events
        if (submissionsData && submissionsData.length > 0) {
          const submissionIds = submissionsData.map((s) => s.id);

          const { data: eventsData } = await supabase
            .from("proctoring_events")
            .select("*")
            .in("submission_id", submissionIds)
            .order("created_at", { ascending: false })
            .limit(100);

          setEvents(eventsData || []);
        }

        setIsLoading(false);
      } catch (error) {
        console.error("Load data error:", error);
        toast({
          title: "Erreur",
          description: "Impossible de charger les données.",
          variant: "destructive",
        });
      }
    };

    loadData();
  }, [assignmentId, navigate, toast]);

  // Real-time subscriptions
  useEffect(() => {
    if (!assignmentId) return;

    // Subscribe to new submissions
    const submissionsChannel = supabase
      .channel(`submissions_${assignmentId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "submissions",
          filter: `assignment_id=eq.${assignmentId}`,
        },
        async (payload) => {
          console.log("[REALTIME] Submission change:", payload);

          if (payload.eventType === "INSERT") {
            // Fetch student profile
            const { data: profile } = await supabase
              .from("profiles")
              .select("full_name, email")
              .eq("user_id", payload.new.student_id)
              .single();

            setSubmissions((prev) => [
              { ...payload.new, profiles: profile } as Submission,
              ...prev,
            ]);

            toast({
              title: "🎓 Nouvel étudiant",
              description: `${profile?.full_name || "Un étudiant"} a commencé l'examen`,
            });
          } else if (payload.eventType === "UPDATE") {
            setSubmissions((prev) =>
              prev.map((s) =>
                s.id === payload.new.id ? { ...s, ...payload.new } : s,
              ),
            );
          }
        },
      )
      .subscribe();

    // Subscribe to proctoring events
    const eventsChannel = supabase
      .channel(`proctoring_events_${assignmentId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "proctoring_events",
        },
        (payload) => {
          console.log("[REALTIME] New event:", payload);

          const newEvent = payload.new as ProctoringEvent;

          // Check if this event belongs to our assignment
          const relatedSubmission = submissions.find(
            (s) => s.id === newEvent.submission_id,
          );

          if (relatedSubmission) {
            setEvents((prev) => [newEvent, ...prev].slice(0, 100));

            // Show alert for critical events
            if (newEvent.severity === "critical") {
              const student =
                relatedSubmission.profiles?.full_name || "Étudiant";

              toast({
                title: "🚨 ALERTE CRITIQUE",
                description: `${student} : ${getEventDescription(newEvent)}`,
                variant: "destructive",
                duration: 10000,
              });

              // Play alert sound (optional)
              playAlertSound();
            } else if (newEvent.severity === "warning") {
              const student =
                relatedSubmission.profiles?.full_name || "Étudiant";

              toast({
                title: "⚠️ Avertissement",
                description: `${student} : ${getEventDescription(newEvent)}`,
                duration: 5000,
              });
            }
          }
        },
      )
      .subscribe();

    return () => {
      submissionsChannel.unsubscribe();
      eventsChannel.unsubscribe();
    };
  }, [assignmentId, submissions, toast]);

  const getEventDescription = (event: ProctoringEvent): string => {
    switch (event.event_type) {
      case "tab_switch":
        return `Changement d'onglet (${event.event_data?.count || 1})`;
      case "window_blur":
        return "Perte de focus";
      case "face_not_detected":
        return "Visage non détecté";
      case "multiple_faces":
        return `${event.event_data?.face_count || 2} personnes détectées`;
      case "gaze_away":
        return `Regard détourné (${event.event_data?.direction || "inconnu"})`;
      case "voice_detected":
        return `Voix détectée (${event.event_data?.volume || 0}%)`;
      case "fullscreen_exit":
        return "Sortie du plein écran";
      default:
        return event.event_type;
    }
  };

  const getEventIcon = (event: ProctoringEvent) => {
    switch (event.event_type) {
      case "multiple_faces":
        return <Users className="w-4 h-4" />;
      case "voice_detected":
        return <Mic className="w-4 h-4" />;
      case "face_not_detected":
        return <Camera className="w-4 h-4" />;
      default:
        return <AlertTriangle className="w-4 h-4" />;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical":
        return "destructive";
      case "warning":
        return "default";
      case "info":
        return "secondary";
      default:
        return "outline";
    }
  };

  const getStatusIcon = (submission: Submission) => {
    if (submission.status === "submitted") {
      return <CheckCircle2 className="w-5 h-5 text-accent" />;
    }
    if (submission.suspicious_count > 5) {
      return <XCircle className="w-5 h-5 text-destructive" />;
    }
    if (submission.suspicious_count > 2) {
      return <AlertCircle className="w-5 h-5 text-warning" />;
    }
    return <Eye className="w-5 h-5 text-primary" />;
  };

  const playAlertSound = () => {
    // Simple beep using Web Audio API
    try {
      const audioContext = new AudioContext();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.frequency.value = 800;
      oscillator.type = "sine";

      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(
        0.01,
        audioContext.currentTime + 0.5,
      );

      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.5);
    } catch (error) {
      console.error("Audio error:", error);
    }
  };

  const activeSubmissions = submissions.filter(
    (s) => s.status === "in_progress",
  );
  const completedSubmissions = submissions.filter(
    (s) => s.status === "submitted",
  );

  const filteredEvents = selectedSubmission
    ? events.filter((e) => e.submission_id === selectedSubmission)
    : events;

  const criticalEvents = events.filter((e) => e.severity === "critical").length;
  const warningEvents = events.filter((e) => e.severity === "warning").length;

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Shield className="w-12 h-12 text-primary animate-pulse mx-auto mb-4" />
          <p className="text-muted-foreground">Chargement du monitoring...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate("/teacher-dashboard")}
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <div>
                <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
                  <Shield className="w-6 h-6 text-primary" />
                  Surveillance en Temps Réel
                </h1>
                <p className="text-sm text-muted-foreground">
                  {assignment?.title}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Badge variant="outline" className="gap-2">
                <Clock className="w-4 h-4" />
                {assignment?.duration_minutes} min
              </Badge>
              <Badge
                variant={activeSubmissions.length > 0 ? "default" : "secondary"}
              >
                {activeSubmissions.length} en cours
              </Badge>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Étudiants Actifs
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-primary">
                {activeSubmissions.length}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Terminés
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-accent">
                {completedSubmissions.length}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Alertes Critiques
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-destructive">
                {criticalEvents}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Avertissements
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-warning">
                {warningEvents}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Students List */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  Étudiants ({submissions.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="max-h-[600px] overflow-y-auto">
                  {submissions.map((submission) => (
                    <button
                      key={submission.id}
                      onClick={() => setSelectedSubmission(submission.id)}
                      className={`w-full p-4 border-b border-border hover:bg-secondary/50 transition-colors text-left ${
                        selectedSubmission === submission.id
                          ? "bg-secondary"
                          : ""
                      }`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <p className="font-medium text-foreground">
                            {submission.profiles?.full_name || "Étudiant"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {submission.profiles?.email}
                          </p>
                        </div>
                        {getStatusIcon(submission)}
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge
                          variant={
                            submission.status === "submitted"
                              ? "default"
                              : "outline"
                          }
                          className="text-xs"
                        >
                          {submission.status === "submitted"
                            ? "Terminé"
                            : "En cours"}
                        </Badge>

                        {submission.face_verified && (
                          <Badge variant="secondary" className="text-xs">
                            ✓ Vérifié
                          </Badge>
                        )}

                        {submission.suspicious_count > 0 && (
                          <Badge variant="destructive" className="text-xs">
                            {submission.suspicious_count} suspect(s)
                          </Badge>
                        )}

                        {submission.tab_switch_count > 0 && (
                          <Badge variant="outline" className="text-xs">
                            {submission.tab_switch_count} tab
                          </Badge>
                        )}
                      </div>
                    </button>
                  ))}

                  {submissions.length === 0 && (
                    <div className="p-8 text-center text-muted-foreground">
                      <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p>Aucun étudiant n'a commencé l'examen</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Events Feed */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Eye className="w-5 h-5" />
                    Événements de Surveillance
                  </CardTitle>
                  {selectedSubmission && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedSubmission(null)}
                    >
                      Voir tout
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="max-h-[600px] overflow-y-auto">
                  {filteredEvents.map((event) => {
                    const submission = submissions.find(
                      (s) => s.id === event.submission_id,
                    );

                    return (
                      <div
                        key={event.id}
                        className="p-4 border-b border-border hover:bg-secondary/30 transition-colors"
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`p-2 rounded-lg ${
                              event.severity === "critical"
                                ? "bg-destructive/10 text-destructive"
                                : event.severity === "warning"
                                  ? "bg-warning/10 text-warning"
                                  : "bg-secondary text-foreground"
                            }`}
                          >
                            {getEventIcon(event)}
                          </div>

                          <div className="flex-1">
                            <div className="flex items-center justify-between mb-1">
                              <p className="font-medium text-sm">
                                {submission?.profiles?.full_name || "Étudiant"}
                              </p>
                              <Badge variant={getSeverityColor(event.severity)}>
                                {event.severity}
                              </Badge>
                            </div>

                            <p className="text-sm text-foreground mb-1">
                              {getEventDescription(event)}
                            </p>

                            <p className="text-xs text-muted-foreground">
                              {new Date(event.created_at).toLocaleString(
                                "fr-FR",
                              )}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {filteredEvents.length === 0 && (
                    <div className="p-8 text-center text-muted-foreground">
                      <Eye className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p>Aucun événement détecté</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ProctorDashboard;
