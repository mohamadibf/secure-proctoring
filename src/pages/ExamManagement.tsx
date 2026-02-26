import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Shield,
  ArrowLeft,
  Users,
  Clock,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Eye,
  RefreshCw,
  Download,
  Calendar,
  BarChart3,
  MonitorPlay,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface Assignment {
  id: string;
  title: string;
  description: string | null;
  start_date_time: string;
  end_date_time: string;
  duration_minutes: number;
  require_webcam: boolean;
  require_face_verification: boolean;
  course_id: string;
}

interface Submission {
  id: string;
  student_id: string;
  status: string;
  started_at: string;
  submitted_at: string | null;
  score: number | null;
  suspicious_count: number;
  face_verified: boolean;
  student_name?: string;
  student_email?: string;
}

interface ProctoringEvent {
  id: string;
  event_type: string;
  severity: string;
  created_at: string;
  submission_id: string;
  student_name?: string;
}

const ExamManagement = () => {
  const { assignmentId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [proctoringEvents, setProctoringEvents] = useState<ProctoringEvent[]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({
    total: 0,
    completed: 0,
    inProgress: 0,
    avgScore: 0,
    alerts: 0,
  });

  useEffect(() => {
    loadExamData();
  }, [assignmentId]);

  const loadExamData = async () => {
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
        .eq("professor_id", user.id)
        .single();

      if (assignmentError || !assignmentData) {
        toast({
          title: "Erreur",
          description: "Examen non trouvé ou accès refusé.",
          variant: "destructive",
        });
        navigate("/teacher");
        return;
      }

      setAssignment(assignmentData);

      // Fetch submissions with student profiles - using separate query
      const { data: submissionsData } = await supabase
        .from("submissions")
        .select("*")
        .eq("assignment_id", assignmentId)
        .order("started_at", { ascending: false });

      if (submissionsData && submissionsData.length > 0) {
        // Fetch student profiles separately
        const studentIds = [
          ...new Set(submissionsData.map((s) => s.student_id)),
        ];
        const { data: profilesData } = await supabase
          .from("profiles")
          .select("user_id, first_name, last_name, email")
          .in("user_id", studentIds);

        const profilesMap = new Map(
          profilesData?.map((p) => [p.user_id, p]) || [],
        );

        const formattedSubmissions = submissionsData.map((s) => {
          const profile = profilesMap.get(s.student_id);
          return {
            ...s,
            student_name: profile
              ? `${profile.first_name} ${profile.last_name}`
              : "Étudiant",
            student_email: profile?.email || "",
          };
        });

        setSubmissions(formattedSubmissions);

        // Calculate stats
        const completed = formattedSubmissions.filter(
          (s) => s.status === "submitted" || s.status === "graded",
        ).length;
        const inProgress = formattedSubmissions.filter(
          (s) => s.status === "in_progress",
        ).length;
        const scores = formattedSubmissions
          .filter((s) => s.score !== null)
          .map((s) => s.score as number);
        const avgScore =
          scores.length > 0
            ? scores.reduce((a, b) => a + b, 0) / scores.length
            : 0;

        setStats({
          total: formattedSubmissions.length,
          completed,
          inProgress,
          avgScore: Math.round(avgScore * 10) / 10,
          alerts: formattedSubmissions.reduce(
            (acc, s) => acc + s.suspicious_count,
            0,
          ),
        });

        // Fetch proctoring events for this assignment's submissions
        const submissionIds = submissionsData.map((s) => s.id);
        if (submissionIds.length > 0) {
          const { data: eventsData } = await supabase
            .from("proctoring_events")
            .select("*")
            .in("submission_id", submissionIds)
            .order("created_at", { ascending: false })
            .limit(50);

          if (eventsData) {
            const formattedEvents = eventsData.map((e) => {
              const submission = formattedSubmissions.find(
                (s) => s.id === e.submission_id,
              );
              return {
                ...e,
                student_name: submission?.student_name || "Étudiant",
              };
            });
            setProctoringEvents(formattedEvents);
          }
        }
      }
    } catch (error) {
      console.error("Error loading exam data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "submitted":
      case "graded":
        return (
          <Badge className="bg-accent/10 text-accent hover:bg-accent/20">
            Terminé
          </Badge>
        );
      case "in_progress":
        return (
          <Badge className="bg-warning/10 text-warning hover:bg-warning/20">
            En cours
          </Badge>
        );
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case "error":
        return <Badge variant="destructive">Critique</Badge>;
      case "warning":
        return (
          <Badge className="bg-warning/10 text-warning hover:bg-warning/20">
            Attention
          </Badge>
        );
      default:
        return <Badge variant="secondary">Info</Badge>;
    }
  };

  const getEventLabel = (eventType: string) => {
    const labels: Record<string, string> = {
      face_not_detected: "Visage non détecté",
      multiple_faces: "Plusieurs visages",
      tab_switch: "Changement d'onglet",
      window_blur: "Fenêtre inactive",
      copy_paste: "Copier-coller détecté",
      fullscreen_exit: "Sortie plein écran",
    };
    return labels[eventType] || eventType;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!assignment) {
    return null;
  }

  const now = new Date();
  const startDate = new Date(assignment.start_date_time);
  const endDate = new Date(assignment.end_date_time);
  const isActive = now >= startDate && now <= endDate;
  const isUpcoming = now < startDate;
  const isPast = now > endDate;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="icon" asChild>
                <Link to="/teacher">
                  <ArrowLeft className="w-5 h-5" />
                </Link>
              </Button>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg gradient-hero flex items-center justify-center">
                  <Shield className="w-5 h-5 text-primary-foreground" />
                </div>
                <span className="font-display font-bold text-lg text-foreground">
                  SecureExam Suite
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/teacher/monitor/${assignmentId}`)}
              >
                <MonitorPlay className="w-4 h-4 mr-2" />
                Monitoring Live
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/teacher/analytics/${assignmentId}`)}
              >
                <BarChart3 className="w-4 h-4 mr-2" />
                Analytics
              </Button>
              <Button variant="outline" size="sm" onClick={loadExamData}>
                <RefreshCw className="w-4 h-4 mr-2" />
                Actualiser
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Exam Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="font-display text-2xl font-bold text-foreground">
              {assignment.title}
            </h1>
            {isActive && (
              <Badge className="bg-accent/10 text-accent">En cours</Badge>
            )}
            {isUpcoming && (
              <Badge className="bg-primary/10 text-primary">À venir</Badge>
            )}
            {isPast && <Badge variant="secondary">Terminé</Badge>}
          </div>
          {assignment.description && (
            <p className="text-muted-foreground mb-4">
              {assignment.description}
            </p>
          )}
          <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              {startDate.toLocaleDateString("fr-FR")} -{" "}
              {endDate.toLocaleDateString("fr-FR")}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-4 h-4" />
              {assignment.duration_minutes} minutes
            </span>
          </div>
        </div>

        {/* Stats */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
          {[
            {
              icon: Users,
              label: "Participants",
              value: stats.total,
              color: "primary",
            },
            {
              icon: CheckCircle2,
              label: "Terminés",
              value: stats.completed,
              color: "accent",
            },
            {
              icon: Clock,
              label: "En cours",
              value: stats.inProgress,
              color: "warning",
            },
            {
              icon: BarChart3,
              label: "Moyenne",
              value: `${stats.avgScore}%`,
              color: "primary",
            },
            {
              icon: AlertTriangle,
              label: "Alertes",
              value: stats.alerts,
              color: "destructive",
            },
          ].map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="bg-card rounded-xl p-4 border border-border"
            >
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center mb-2 ${
                  stat.color === "primary"
                    ? "bg-primary/10 text-primary"
                    : stat.color === "accent"
                      ? "bg-accent/10 text-accent"
                      : stat.color === "warning"
                        ? "bg-warning/10 text-warning"
                        : "bg-destructive/10 text-destructive"
                }`}
              >
                <stat.icon className="w-4 h-4" />
              </div>
              <p className="text-xl font-bold text-foreground">{stat.value}</p>
              <p className="text-xs text-muted-foreground">{stat.label}</p>
            </motion.div>
          ))}
        </div>

        {/* Tabs */}
        <Tabs defaultValue="submissions" className="space-y-6">
          <TabsList>
            <TabsTrigger value="submissions">
              <Users className="w-4 h-4 mr-2" />
              Soumissions ({submissions.length})
            </TabsTrigger>
            <TabsTrigger value="alerts">
              <AlertTriangle className="w-4 h-4 mr-2" />
              Alertes ({proctoringEvents.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="submissions">
            <div className="bg-card rounded-xl border border-border overflow-hidden">
              {submissions.length === 0 ? (
                <div className="p-12 text-center">
                  <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">
                    Aucune soumission pour cet examen
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Étudiant</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Début</TableHead>
                      <TableHead>Fin</TableHead>
                      <TableHead>Score</TableHead>
                      <TableHead>Alertes</TableHead>
                      <TableHead>Vérification</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {submissions.map((submission) => (
                      <TableRow key={submission.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">
                              {submission.student_name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {submission.student_email}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(submission.status)}
                        </TableCell>
                        <TableCell>
                          {new Date(submission.started_at).toLocaleString(
                            "fr-FR",
                            {
                              day: "2-digit",
                              month: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            },
                          )}
                        </TableCell>
                        <TableCell>
                          {submission.submitted_at
                            ? new Date(submission.submitted_at).toLocaleString(
                                "fr-FR",
                                {
                                  day: "2-digit",
                                  month: "2-digit",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                },
                              )
                            : "-"}
                        </TableCell>
                        <TableCell>
                          {submission.score !== null
                            ? `${submission.score}%`
                            : "-"}
                        </TableCell>
                        <TableCell>
                          {submission.suspicious_count > 0 ? (
                            <Badge className="bg-warning/10 text-warning">
                              {submission.suspicious_count}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {submission.face_verified ? (
                            <CheckCircle2 className="w-5 h-5 text-accent" />
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon">
                            <Eye className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </TabsContent>

          <TabsContent value="alerts">
            <div className="bg-card rounded-xl border border-border overflow-hidden">
              {proctoringEvents.length === 0 ? (
                <div className="p-12 text-center">
                  <CheckCircle2 className="w-12 h-12 text-accent mx-auto mb-4" />
                  <p className="text-muted-foreground">
                    Aucune alerte de surveillance
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Événement</TableHead>
                      <TableHead>Étudiant</TableHead>
                      <TableHead>Sévérité</TableHead>
                      <TableHead>Date/Heure</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {proctoringEvents.map((event) => (
                      <TableRow key={event.id}>
                        <TableCell className="font-medium">
                          {getEventLabel(event.event_type)}
                        </TableCell>
                        <TableCell>{event.student_name}</TableCell>
                        <TableCell>
                          {getSeverityBadge(event.severity)}
                        </TableCell>
                        <TableCell>
                          {new Date(event.created_at).toLocaleString("fr-FR")}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default ExamManagement;
