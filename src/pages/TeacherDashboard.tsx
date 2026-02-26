import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { User, Session } from "@supabase/supabase-js";
import {
  Shield,
  LogOut,
  Plus,
  BookOpen,
  Users,
  BarChart3,
  FileText,
  Clock,
  AlertTriangle,
  ChevronRight,
  GraduationCap,
} from "lucide-react";
import { CreateExamDialog } from "@/components/teacher/CreateExamDialog";
import { CourseCard } from "@/components/teacher/CourseCard";
import { LiveSupervision } from "@/components/teacher/LiveSupervision";
import { PerformanceCharts } from "@/components/teacher/PerformanceCharts";

interface Course {
  id: string;
  title: string;
  description: string | null;
  created_at: string;
  assignment_count?: number;
  student_count?: number;
  access_code?: string;
}

interface Assignment {
  id: string;
  title: string;
  course_id: string;
  start_date_time: string;
  end_date_time: string;
  duration_minutes: number;
}

interface DashboardStats {
  activeExams: number;
  totalStudents: number;
  successRate: string;
}

const TeacherDashboard = () => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [courses, setCourses] = useState<Course[]>([]);
  const [upcomingExams, setUpcomingExams] = useState<Assignment[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    activeExams: 0,
    totalStudents: 0,
    successRate: "-",
  });
  const [activeTab, setActiveTab] = useState<
    "courses" | "supervision" | "analytics"
  >("courses");
  const [showCreateExam, setShowCreateExam] = useState(false);
  const [isProfessor, setIsProfessor] = useState(false);

  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    const checkAuth = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        navigate("/auth");
        return;
      }

      setSession(session);
      setUser(session.user);

      // Check if user is a professor
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id);

      const hasProfessorRole = roles?.some(
        (r) => r.role === "professor" || r.role === "admin",
      );
      setIsProfessor(hasProfessorRole || false);

      if (!hasProfessorRole) {
        toast({
          title: "Accès refusé",
          description:
            "Vous n'avez pas les permissions pour accéder à cette page.",
          variant: "destructive",
        });
        navigate("/dashboard");
        return;
      }

      // Fetch courses with access codes
      const { data: coursesData } = await supabase
        .from("courses")
        .select("*, access_code")
        .eq("professor_id", session.user.id)
        .order("created_at", { ascending: false });

      setCourses(coursesData || []);

      const courseIds = (coursesData || []).map((course) => course.id);

      // Calculate real student count (unique enrolled students across teacher courses)
      let totalStudents = 0;
      if (courseIds.length > 0) {
        const { data: enrollmentsData } = await supabase
          .from("course_enrollments")
          .select("student_id")
          .in("course_id", courseIds);

        totalStudents = new Set(
          (enrollmentsData || []).map((e) => e.student_id),
        ).size;
      }

      // Fetch all teacher assignments for active exams and success rate calculations
      const { data: allAssignmentsData } = await supabase
        .from("assignments")
        .select("id, start_date_time, end_date_time")
        .eq("professor_id", session.user.id);

      const now = new Date();
      const activeExams = (allAssignmentsData || []).filter((assignment) => {
        const start = new Date(assignment.start_date_time);
        const end = new Date(assignment.end_date_time);
        return start <= now && end >= now;
      }).length;

      let successRate = "-";
      const assignmentIds = (allAssignmentsData || []).map(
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

        const { data: submissionsData } = await supabase
          .from("submissions")
          .select("assignment_id, score, status")
          .in("assignment_id", assignmentIds)
          .in("status", ["submitted", "graded"])
          .not("score", "is", null);

        const evaluableSubmissions = (submissionsData || []).filter(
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

      setStats({
        activeExams,
        totalStudents,
        successRate,
      });

      // Fetch upcoming exams
      const { data: examsData } = await supabase
        .from("assignments")
        .select("*")
        .eq("professor_id", session.user.id)
        .gte("end_date_time", new Date().toISOString())
        .order("start_date_time", { ascending: true })
        .limit(5);

      setUpcomingExams(examsData || []);
      setIsLoading(false);
    };

    checkAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session?.user) {
        navigate("/auth");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate, toast]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast({
      title: "Déconnexion réussie",
      description: "À bientôt !",
    });
    navigate("/");
  };

  const handleExamCreated = () => {
    setShowCreateExam(false);
    toast({
      title: "Examen créé",
      description: "L'examen a été créé avec succès.",
    });
    // Refresh data
    window.location.reload();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const firstName = user?.user_metadata?.first_name || "Professeur";
  const lastName = user?.user_metadata?.last_name || "";

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg gradient-hero flex items-center justify-center">
                <Shield className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="font-display font-bold text-lg text-foreground">
                SecureExam Suite
              </span>
              <span className="text-xs px-2 py-1 rounded-full bg-accent/10 text-accent font-medium">
                Enseignant
              </span>
            </Link>

            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground hidden sm:block">
                {firstName} {lastName}
              </span>
              <Button variant="ghost" size="icon" onClick={handleLogout}>
                <LogOut className="w-5 h-5" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <aside className="w-64 min-h-[calc(100vh-4rem)] bg-card border-r border-border p-4 hidden lg:block">
          <nav className="space-y-2">
            <button
              onClick={() => setActiveTab("courses")}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
                activeTab === "courses"
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-secondary text-muted-foreground hover:text-foreground"
              }`}
            >
              <BookOpen className="w-5 h-5" />
              <span className="font-medium">Mes cours</span>
            </button>
            <button
              onClick={() => setActiveTab("supervision")}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
                activeTab === "supervision"
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-secondary text-muted-foreground hover:text-foreground"
              }`}
            >
              <Users className="w-5 h-5" />
              <span className="font-medium">Supervision</span>
            </button>
            <button
              onClick={() => setActiveTab("analytics")}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
                activeTab === "analytics"
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-secondary text-muted-foreground hover:text-foreground"
              }`}
            >
              <BarChart3 className="w-5 h-5" />
              <span className="font-medium">Analytique</span>
            </button>
          </nav>

          <div className="mt-8">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 px-4">
              Examens à venir
            </h3>
            {upcomingExams.length === 0 ? (
              <p className="text-sm text-muted-foreground px-4">
                Aucun examen programmé
              </p>
            ) : (
              <div className="space-y-2">
                {upcomingExams.map((exam) => (
                  <Link
                    key={exam.id}
                    to={`/teacher/exam/${exam.id}`}
                    className="block px-4 py-2 rounded-lg hover:bg-secondary transition-colors"
                  >
                    <p className="text-sm font-medium text-foreground truncate">
                      {exam.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(exam.start_date_time).toLocaleDateString(
                        "fr-FR",
                      )}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-6 lg:p-8">
          {/* Stats */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {[
              {
                icon: BookOpen,
                label: "Cours",
                value: courses.length,
                color: "primary",
              },
              {
                icon: FileText,
                label: "Examens actifs",
                value: stats.activeExams,
                color: "accent",
              },
              {
                icon: Users,
                label: "Étudiants",
                value: stats.totalStudents,
                color: "primary",
              },
              {
                icon: BarChart3,
                label: "Taux de réussite",
                value: stats.successRate,
                color: "accent",
              },
            ].map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="bg-card rounded-xl p-5 border border-border"
              >
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center mb-3 ${
                    stat.color === "primary"
                      ? "bg-primary/10 text-primary"
                      : "bg-accent/10 text-accent"
                  }`}
                >
                  <stat.icon className="w-5 h-5" />
                </div>
                <p className="text-2xl font-bold text-foreground mb-1">
                  {stat.value}
                </p>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
              </motion.div>
            ))}
          </div>

          {activeTab === "courses" && (
            <>
              {/* Header with actions */}
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h1 className="font-display text-2xl font-bold text-foreground">
                    Mes cours et examens
                  </h1>
                  <p className="text-muted-foreground mt-1">
                    Gérez vos cours et créez des examens sécurisés
                  </p>
                </div>
                <Button variant="hero" onClick={() => setShowCreateExam(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  Nouvel examen
                </Button>
              </div>

              {/* Courses Grid */}
              {courses.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="bg-card rounded-2xl p-12 border border-border text-center"
                >
                  <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mx-auto mb-4">
                    <GraduationCap className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <h3 className="font-display font-semibold text-lg text-foreground mb-2">
                    Aucun cours
                  </h3>
                  <p className="text-muted-foreground mb-6">
                    Créez votre premier examen pour commencer
                  </p>
                  <Button
                    variant="hero"
                    onClick={() => setShowCreateExam(true)}
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Créer un examen
                  </Button>
                </motion.div>
              ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {courses.map((course, index) => (
                    <CourseCard key={course.id} course={course} index={index} />
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === "supervision" && <LiveSupervision />}

          {activeTab === "analytics" && <PerformanceCharts />}
        </main>
      </div>

      {/* Create Exam Dialog */}
      <CreateExamDialog
        open={showCreateExam}
        onOpenChange={setShowCreateExam}
        onSuccess={handleExamCreated}
        courses={courses}
      />
    </div>
  );
};

export default TeacherDashboard;
