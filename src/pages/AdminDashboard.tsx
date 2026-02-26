import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Shield,
  Users,
  BookOpen,
  FileText,
  TrendingUp,
  LogOut,
  ChevronLeft,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import UserManagementTable from "@/components/admin/UserManagementTable";
import { Skeleton } from "@/components/ui/skeleton";

interface DashboardStats {
  totalUsers: number;
  totalCourses: number;
  totalExams: number;
  activeExams: number;
  totalSubmissions: number;
  successRate: string;
  adminCount: number;
  professorCount: number;
  studentCount: number;
}

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { isLoading: authLoading, isAdmin, user, signOut } = useAuth();
  const { toast } = useToast();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(true);

  // Vérifier si l'utilisateur est admin
  useEffect(() => {
    if (!authLoading && !isAdmin) {
      toast({
        title: "Accès refusé",
        description:
          "Vous devez être administrateur pour accéder à cette page.",
        variant: "destructive",
      });
      navigate("/dashboard");
    }
  }, [authLoading, isAdmin, navigate, toast]);

  // Charger les statistiques
  const loadStats = async () => {
    try {
      setIsLoadingStats(true);

      // Compter les utilisateurs
      const { count: totalUsers } = await supabase
        .from("profiles")
        .select("*", { count: "exact", head: true });

      // Compter les cours
      const { count: totalCourses } = await supabase
        .from("courses")
        .select("*", { count: "exact", head: true });

      // Compter les examens
      const { count: totalExams } = await supabase
        .from("assignments")
        .select("*", { count: "exact", head: true });

      // Compter les soumissions
      const { count: totalSubmissions } = await supabase
        .from("submissions")
        .select("*", { count: "exact", head: true });

      // Calculer les examens actifs (en cours)
      const { data: assignmentsData } = await supabase
        .from("assignments")
        .select("id, start_date_time, end_date_time");

      const now = new Date();
      const activeExams = (assignmentsData || []).filter((assignment) => {
        const start = new Date(assignment.start_date_time);
        const end = new Date(assignment.end_date_time);
        return start <= now && end >= now;
      }).length;

      // Calculer le taux de réussite global (>= 50% du total des points)
      let successRate = "-";
      const assignmentIds = (assignmentsData || []).map(
        (assignment) => assignment.id,
      );

      if (assignmentIds.length > 0) {
        const { data: questionsData } = await supabase
          .from("questions")
          .select("assignment_id, points")
          .in("assignment_id", assignmentIds);

        const maxPointsByAssignment = (questionsData || []).reduce<
          Record<string, number>
        >((accumulator, question) => {
          accumulator[question.assignment_id] =
            (accumulator[question.assignment_id] || 0) + question.points;
          return accumulator;
        }, {});

        const { data: gradedSubmissions } = await supabase
          .from("submissions")
          .select("assignment_id, score, status")
          .in("assignment_id", assignmentIds)
          .in("status", ["submitted", "graded"])
          .not("score", "is", null);

        const evaluableSubmissions = (gradedSubmissions || []).filter(
          (submission) => {
            const maxPoints =
              maxPointsByAssignment[submission.assignment_id] || 0;
            return maxPoints > 0 && submission.score !== null;
          },
        );

        if (evaluableSubmissions.length > 0) {
          const passedCount = evaluableSubmissions.filter((submission) => {
            const maxPoints =
              maxPointsByAssignment[submission.assignment_id] || 0;
            return maxPoints > 0 && (submission.score || 0) / maxPoints >= 0.5;
          }).length;

          successRate = `${Math.round((passedCount / evaluableSubmissions.length) * 100)}%`;
        }
      }

      // Compter les utilisateurs par rôle
      const { data: roleCounts } = await supabase
        .from("user_roles")
        .select("role");

      const adminCount =
        roleCounts?.filter((r) => r.role === "admin").length || 0;
      const professorCount =
        roleCounts?.filter((r) => r.role === "professor").length || 0;
      const studentCount =
        roleCounts?.filter((r) => r.role === "student").length || 0;

      setStats({
        totalUsers: totalUsers || 0,
        totalCourses: totalCourses || 0,
        totalExams: totalExams || 0,
        activeExams,
        totalSubmissions: totalSubmissions || 0,
        successRate,
        adminCount,
        professorCount,
        studentCount,
      });
    } catch (error) {
      console.error("Error loading stats:", error);
      toast({
        title: "Erreur",
        description: "Impossible de charger les statistiques",
        variant: "destructive",
      });
    } finally {
      setIsLoadingStats(false);
    }
  };

  useEffect(() => {
    if (isAdmin && !authLoading) {
      loadStats();
    }
  }, [isAdmin, authLoading]);

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  if (authLoading || !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <Shield className="h-12 w-12 animate-pulse text-primary mx-auto" />
          <p className="text-muted-foreground">
            Vérification des permissions...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-50 shadow-sm">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate("/dashboard")}
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <div className="flex items-center gap-3">
                <div className="bg-gradient-to-br from-red-500 to-pink-600 p-2 rounded-lg">
                  <Shield className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">
                    Tableau de bord Admin
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    Gestion globale de la plateforme
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-sm font-medium">{user?.email}</p>
                <p className="text-xs text-muted-foreground">Administrateur</p>
              </div>
              <Button
                variant="default"
                onClick={() => navigate("/admin/analytics")}
              >
                <BarChart3 className="h-4 w-4 mr-2" />
                Analytics Globales
              </Button>
              <Button variant="outline" onClick={handleSignOut}>
                <LogOut className="h-4 w-4 mr-2" />
                Déconnexion
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="container mx-auto px-6 py-8">
        {/* Statistiques */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Total Utilisateurs
              </CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoadingStats ? (
                <Skeleton className="h-8 w-20" />
              ) : (
                <>
                  <div className="text-2xl font-bold">{stats?.totalUsers}</div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {stats?.adminCount} admins · {stats?.professorCount}{" "}
                    enseignants · {stats?.studentCount} étudiants
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Cours</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoadingStats ? (
                <Skeleton className="h-8 w-20" />
              ) : (
                <>
                  <div className="text-2xl font-bold">
                    {stats?.totalCourses}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Cours créés sur la plateforme
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Total Examens
              </CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoadingStats ? (
                <Skeleton className="h-8 w-20" />
              ) : (
                <>
                  <div className="text-2xl font-bold">{stats?.totalExams}</div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {stats?.activeExams || 0} actif(s) actuellement
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Soumissions</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoadingStats ? (
                <Skeleton className="h-8 w-20" />
              ) : (
                <>
                  <div className="text-2xl font-bold">
                    {stats?.totalSubmissions}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Taux de réussite global: {stats?.successRate || "-"}
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Onglets de gestion */}
        <Card>
          <CardHeader>
            <CardTitle>Gestion de la plateforme</CardTitle>
            <CardDescription>
              Gérez les utilisateurs, leurs rôles et les permissions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="users" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="users">
                  <Users className="h-4 w-4 mr-2" />
                  Utilisateurs
                </TabsTrigger>
                <TabsTrigger value="roles">
                  <Shield className="h-4 w-4 mr-2" />
                  Gestion des rôles
                </TabsTrigger>
              </TabsList>

              <TabsContent value="users" className="mt-6">
                <UserManagementTable onUserUpdate={loadStats} />
              </TabsContent>

              <TabsContent value="roles" className="mt-6">
                <div className="space-y-4">
                  <div className="rounded-lg border p-6 bg-blue-50">
                    <h3 className="font-semibold mb-2 flex items-center">
                      <Shield className="h-5 w-5 mr-2 text-red-600" />
                      Administrateur
                    </h3>
                    <ul className="text-sm text-muted-foreground space-y-1 ml-7">
                      <li>✓ Accès complet à la plateforme</li>
                      <li>✓ Gestion des utilisateurs et des rôles</li>
                      <li>✓ Visualisation de toutes les statistiques</li>
                      <li>✓ Suppression d'utilisateurs</li>
                    </ul>
                  </div>

                  <div className="rounded-lg border p-6 bg-purple-50">
                    <h3 className="font-semibold mb-2 flex items-center">
                      <Users className="h-5 w-5 mr-2 text-blue-600" />
                      Enseignant
                    </h3>
                    <ul className="text-sm text-muted-foreground space-y-1 ml-7">
                      <li>✓ Création et gestion de cours</li>
                      <li>✓ Création et gestion d'examens</li>
                      <li>✓ Génération de codes d'invitation</li>
                      <li>✓ Surveillance en temps réel des examens</li>
                      <li>✓ Notation et analyse des résultats</li>
                    </ul>
                  </div>

                  <div className="rounded-lg border p-6 bg-green-50">
                    <h3 className="font-semibold mb-2 flex items-center">
                      <BookOpen className="h-5 w-5 mr-2 text-green-600" />
                      Étudiant
                    </h3>
                    <ul className="text-sm text-muted-foreground space-y-1 ml-7">
                      <li>✓ Inscription aux cours via code d'invitation</li>
                      <li>✓ Passage d'examens avec surveillance</li>
                      <li>✓ Configuration de la biométrie faciale</li>
                      <li>✓ Consultation des résultats</li>
                    </ul>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default AdminDashboard;
