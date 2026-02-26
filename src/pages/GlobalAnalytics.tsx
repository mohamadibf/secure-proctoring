import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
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
  FileText,
  Shield,
  Activity,
  Eye,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface ExamStats {
  id: string;
  title: string;
  total_submissions: number;
  completed_submissions: number;
  avg_score: number;
  suspicious_count: number;
  critical_events: number;
  warning_events: number;
}

interface PlatformStats {
  totalExams: number;
  totalSubmissions: number;
  totalStudents: number;
  totalEvents: number;
  criticalEvents: number;
  avgScore: number;
}

const GlobalAnalytics = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [examStats, setExamStats] = useState<ExamStats[]>([]);
  const [platformStats, setPlatformStats] = useState<PlatformStats>({
    totalExams: 0,
    totalSubmissions: 0,
    totalStudents: 0,
    totalEvents: 0,
    criticalEvents: 0,
    avgScore: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        // Check authorization
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          navigate("/auth");
          return;
        }

        // Fetch assignments with stats
        const { data: assignments } = await supabase
          .from("assignments")
          .select("id, title")
          .order("created_at", { ascending: false });

        if (assignments) {
          const statsPromises = assignments.map(async (assignment) => {
            // Get submissions count
            const { data: submissions } = await supabase
              .from("submissions")
              .select("id, status, score, suspicious_count")
              .eq("assignment_id", assignment.id);

            const completedSubmissions =
              submissions?.filter(
                (s) => s.status === "submitted" || s.status === "graded",
              ) || [];

            // Get max points for this assignment to normalize scores to percentage
            const { data: questions } = await supabase
              .from("questions")
              .select("points")
              .eq("assignment_id", assignment.id);

            const maxPoints =
              questions?.reduce((sum, question) => sum + question.points, 0) ||
              0;

            const evaluatedSubmissions = completedSubmissions.filter(
              (submission) => submission.score !== null && maxPoints > 0,
            );

            const avgScore =
              evaluatedSubmissions.length > 0
                ? evaluatedSubmissions.reduce(
                    (sum, s) => sum + ((s.score || 0) / maxPoints) * 100,
                    0,
                  ) / evaluatedSubmissions.length
                : 0;

            const suspiciousCount =
              submissions?.reduce(
                (sum, s) => sum + (s.suspicious_count || 0),
                0,
              ) || 0;

            // Get events for this assignment
            const submissionIds = submissions?.map((s) => s.id) || [];
            let criticalEvents = 0;
            let warningEvents = 0;

            if (submissionIds.length > 0) {
              const { data: events } = await supabase
                .from("proctoring_events")
                .select("severity")
                .in("submission_id", submissionIds);

              criticalEvents =
                events?.filter((e) => e.severity === "critical").length || 0;
              warningEvents =
                events?.filter((e) => e.severity === "warning").length || 0;
            }

            return {
              id: assignment.id,
              title: assignment.title,
              total_submissions: submissions?.length || 0,
              completed_submissions: completedSubmissions.length,
              avg_score: avgScore,
              suspicious_count: suspiciousCount,
              critical_events: criticalEvents,
              warning_events: warningEvents,
            };
          });

          const stats = await Promise.all(statsPromises);
          setExamStats(stats);

          // Calculate platform-wide stats
          const { count: totalExams } = await supabase
            .from("assignments")
            .select("*", { count: "exact", head: true });

          const { count: totalSubmissions } = await supabase
            .from("submissions")
            .select("*", { count: "exact", head: true });

          const { data: uniqueStudents } = await supabase
            .from("submissions")
            .select("student_id");

          const uniqueStudentIds = new Set(
            uniqueStudents?.map((s) => s.student_id) || [],
          );

          const { count: totalEvents } = await supabase
            .from("proctoring_events")
            .select("*", { count: "exact", head: true });

          const { data: criticalEventsData } = await supabase
            .from("proctoring_events")
            .select("id")
            .eq("severity", "critical");

          const totalAvgScore =
            stats.reduce(
              (sum, s) => sum + s.avg_score * s.completed_submissions,
              0,
            ) / stats.reduce((sum, s) => sum + s.completed_submissions, 0) || 0;

          setPlatformStats({
            totalExams: totalExams || 0,
            totalSubmissions: totalSubmissions || 0,
            totalStudents: uniqueStudentIds.size,
            totalEvents: totalEvents || 0,
            criticalEvents: criticalEventsData?.length || 0,
            avgScore: totalAvgScore,
          });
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
  }, [navigate, toast]);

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
                onClick={() => navigate("/admin")}
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <div>
                <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
                  <BarChart3 className="w-6 h-6 text-primary" />
                  Analytics Globales
                </h1>
                <p className="text-sm text-muted-foreground">
                  Vue d'ensemble de la plateforme
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Platform Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Total Examens
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">
                {platformStats.totalExams}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Users className="w-4 h-4" />
                Étudiants Actifs
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-primary">
                {platformStats.totalStudents}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {platformStats.totalSubmissions} soumissions
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                Score Moyen Global
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-accent">
                {platformStats.avgScore.toFixed(1)}%
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                Alertes Critiques
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-destructive">
                {platformStats.criticalEvents}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {platformStats.totalEvents} événements totaux
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Exams Table */}
        <Card>
          <CardHeader>
            <CardTitle>Statistiques par Examen</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Examen</TableHead>
                  <TableHead>Soumissions</TableHead>
                  <TableHead>Terminés</TableHead>
                  <TableHead>Score Moyen</TableHead>
                  <TableHead>Incidents</TableHead>
                  <TableHead>Alertes</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {examStats.map((exam) => (
                  <TableRow key={exam.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{exam.title}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{exam.total_submissions}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="default">
                        {exam.completed_submissions}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">
                        {exam.avg_score.toFixed(1)}%
                      </span>
                    </TableCell>
                    <TableCell>
                      {exam.suspicious_count > 0 && (
                        <Badge variant="destructive" className="text-xs">
                          {exam.suspicious_count} suspect(s)
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {exam.critical_events > 0 && (
                          <Badge variant="destructive" className="text-xs">
                            {exam.critical_events} critiques
                          </Badge>
                        )}
                        {exam.warning_events > 0 && (
                          <Badge variant="outline" className="text-xs">
                            {exam.warning_events} warnings
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            navigate(`/teacher/monitor/${exam.id}`)
                          }
                        >
                          <Activity className="w-4 h-4 mr-1" />
                          Monitor
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            navigate(`/teacher/analytics/${exam.id}`)
                          }
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          Détails
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}

                {examStats.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      <p className="text-muted-foreground">
                        Aucun examen disponible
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

export default GlobalAnalytics;
