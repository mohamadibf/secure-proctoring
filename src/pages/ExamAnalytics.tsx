import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  BarChart3,
  TrendingUp,
  Users,
  AlertTriangle,
  ArrowLeft,
  Download,
  Eye,
  CheckCircle2,
  XCircle,
  Camera,
  Mic,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface Assignment {
  id: string;
  title: string;
}

interface StudentResult {
  id: string;
  student_id: string;
  status: string;
  face_verified: boolean;
  suspicious_count: number;
  tab_switch_count: number;
  score: number | null;
  created_at: string;
  submitted_at: string | null;
  profiles: {
    full_name: string;
    email: string;
  };
}

interface EventStats {
  event_type: string;
  count: number;
  severity: string;
}

const ExamAnalytics = () => {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [results, setResults] = useState<StudentResult[]>([]);
  const [eventStats, setEventStats] = useState<EventStats[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      if (!assignmentId) return;

      try {
        // Fetch assignment
        const { data: assignmentData } = await supabase
          .from("assignments")
          .select("id, title")
          .eq("id", assignmentId)
          .single();

        setAssignment(assignmentData);

        // Fetch submissions with profiles
        const { data: submissionsData } = await supabase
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

        setResults(submissionsData || []);

        // Fetch event statistics
        if (submissionsData && submissionsData.length > 0) {
          const submissionIds = submissionsData.map((s) => s.id);

          const { data: eventsData } = await supabase
            .from("proctoring_events")
            .select("event_type, severity")
            .in("submission_id", submissionIds);

          if (eventsData) {
            // Aggregate by event_type
            const stats = eventsData.reduce(
              (acc: Record<string, EventStats>, event) => {
                if (!acc[event.event_type]) {
                  acc[event.event_type] = {
                    event_type: event.event_type,
                    count: 0,
                    severity: event.severity,
                  };
                }
                acc[event.event_type].count += 1;
                return acc;
              },
              {},
            );

            setEventStats(Object.values(stats));
          }
        }

        setIsLoading(false);
      } catch (error) {
        console.error("Load error:", error);
        toast({
          title: "Erreur",
          description: "Impossible de charger les données",
          variant: "destructive",
        });
      }
    };

    loadData();
  }, [assignmentId, toast]);

  const exportCSV = () => {
    const headers = [
      "Nom",
      "Email",
      "Statut",
      "Score",
      "Vérifié",
      "Incidents Suspects",
      "Changements d'Onglet",
      "Soumis le",
    ];

    const rows = results.map((r) => [
      r.profiles?.full_name || "",
      r.profiles?.email || "",
      r.status,
      r.score || "N/A",
      r.face_verified ? "Oui" : "Non",
      r.suspicious_count,
      r.tab_switch_count,
      r.submitted_at
        ? new Date(r.submitted_at).toLocaleString("fr-FR")
        : "En cours",
    ]);

    const csv = [headers, ...rows].map((row) => row.join(",")).join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${assignment?.title || "exam"}_results.csv`;
    link.click();
  };

  const getEventIcon = (eventType: string) => {
    switch (eventType) {
      case "voice_detected":
        return <Mic className="w-4 h-4" />;
      case "multiple_faces":
      case "face_not_detected":
        return <Camera className="w-4 h-4" />;
      case "person_switch":
        return <Users className="w-4 h-4" />;
      default:
        return <AlertTriangle className="w-4 h-4" />;
    }
  };

  const getEventLabel = (eventType: string): string => {
    const labels: Record<string, string> = {
      tab_switch: "Changement d'onglet",
      window_blur: "Perte de focus",
      face_not_detected: "Visage non détecté",
      multiple_faces: "Visages multiples",
      gaze_away: "Regard détourné",
      voice_detected: "Voix détectée",
      fullscreen_exit: "Sortie plein écran",
      person_switch: "Substitution de personne",
    };
    return labels[eventType] || eventType;
  };

  const getRiskLevel = (
    submission: StudentResult,
  ): "low" | "medium" | "high" => {
    if (submission.suspicious_count > 5 || submission.tab_switch_count >= 3) {
      return "high";
    }
    if (submission.suspicious_count > 2 || submission.tab_switch_count > 0) {
      return "medium";
    }
    return "low";
  };

  const getRiskBadge = (level: "low" | "medium" | "high") => {
    switch (level) {
      case "high":
        return (
          <Badge variant="destructive" className="gap-1">
            <XCircle className="w-3 h-3" />
            Risque élevé
          </Badge>
        );
      case "medium":
        return (
          <Badge
            variant="outline"
            className="gap-1 border-warning text-warning"
          >
            <AlertTriangle className="w-3 h-3" />
            Risque moyen
          </Badge>
        );
      case "low":
        return (
          <Badge variant="default" className="gap-1">
            <CheckCircle2 className="w-3 h-3" />
            Faible risque
          </Badge>
        );
    }
  };

  // Statistics
  const totalSubmissions = results.length;
  const completedSubmissions = results.filter(
    (r) => r.status === "submitted",
  ).length;
  const verifiedStudents = results.filter((r) => r.face_verified).length;
  const suspiciousStudents = results.filter(
    (r) => r.suspicious_count > 2,
  ).length;

  const averageScore =
    results
      .filter((r) => r.score !== null)
      .reduce((sum, r) => sum + (r.score || 0), 0) /
      results.filter((r) => r.score !== null).length || 0;

  const totalEvents = eventStats.reduce((sum, stat) => sum + stat.count, 0);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <BarChart3 className="w-12 h-12 text-primary animate-pulse mx-auto mb-4" />
          <p className="text-muted-foreground">Chargement des analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border">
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
                  <BarChart3 className="w-6 h-6 text-primary" />
                  Analytics de l'Examen
                </h1>
                <p className="text-sm text-muted-foreground">
                  {assignment?.title}
                </p>
              </div>
            </div>

            <Button variant="outline" onClick={exportCSV}>
              <Download className="w-4 h-4 mr-2" />
              Exporter CSV
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Users className="w-4 h-4" />
                Total Soumissions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{totalSubmissions}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {completedSubmissions} terminées
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                Vérifiés
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-accent">
                {verifiedStudents}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {((verifiedStudents / totalSubmissions) * 100).toFixed(0)}%
                identifiés
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                Score Moyen
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-primary">
                {averageScore.toFixed(1)}%
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Sur {totalSubmissions} étudiants
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                Suspects
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-destructive">
                {suspiciousStudents}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {totalEvents} événements détectés
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Event Statistics */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Statistiques des Événements</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {eventStats.map((stat) => (
                <div
                  key={stat.event_type}
                  className="p-4 rounded-lg bg-secondary/50 border border-border"
                >
                  <div className="flex items-center justify-between mb-2">
                    {getEventIcon(stat.event_type)}
                    <Badge
                      variant={
                        stat.severity === "critical" ? "destructive" : "outline"
                      }
                      className="text-xs"
                    >
                      {stat.severity}
                    </Badge>
                  </div>
                  <div className="text-2xl font-bold mb-1">{stat.count}</div>
                  <div className="text-xs text-muted-foreground">
                    {getEventLabel(stat.event_type)}
                  </div>
                </div>
              ))}

              {eventStats.length === 0 && (
                <div className="col-span-4 text-center py-8 text-muted-foreground">
                  <p>Aucun événement détecté</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Student Results Table */}
        <Card>
          <CardHeader>
            <CardTitle>Résultats par Étudiant</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Étudiant</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Vérifié</TableHead>
                  <TableHead>Incidents</TableHead>
                  <TableHead>Risque</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.map((result) => {
                  const riskLevel = getRiskLevel(result);

                  return (
                    <TableRow key={result.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">
                            {result.profiles?.full_name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {result.profiles?.email}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            result.status === "submitted"
                              ? "default"
                              : "outline"
                          }
                        >
                          {result.status === "submitted"
                            ? "Terminé"
                            : "En cours"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="font-medium">
                          {result.score !== null ? `${result.score}%` : "N/A"}
                        </span>
                      </TableCell>
                      <TableCell>
                        {result.face_verified ? (
                          <CheckCircle2 className="w-5 h-5 text-accent" />
                        ) : (
                          <XCircle className="w-5 h-5 text-muted-foreground" />
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          {result.suspicious_count > 0 && (
                            <Badge variant="destructive" className="text-xs">
                              {result.suspicious_count} suspect(s)
                            </Badge>
                          )}
                          {result.tab_switch_count > 0 && (
                            <Badge variant="outline" className="text-xs">
                              {result.tab_switch_count} tab
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{getRiskBadge(riskLevel)}</TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/results/${result.id}`)}
                        >
                          <Eye className="w-4 h-4 mr-2" />
                          Détails
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}

                {results.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      <p className="text-muted-foreground">
                        Aucune soumission disponible
                      </p>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default ExamAnalytics;
