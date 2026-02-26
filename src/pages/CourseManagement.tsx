import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { CreateExamDialog } from "@/components/teacher/CreateExamDialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Shield,
  ArrowLeft,
  Users,
  FileText,
  BarChart3,
  Copy,
  Check,
  Loader2,
  GraduationCap,
  Clock,
  TrendingUp,
  Trash2,
  UserMinus,
  Edit,
  Eye,
} from "lucide-react";

interface Course {
  id: string;
  title: string;
  description: string | null;
  access_code: string | null;
  created_at: string;
}

interface Enrollment {
  id: string;
  student_id: string;
  enrolled_at: string;
  profiles: {
    first_name: string;
    last_name: string;
    email: string;
  } | null;
}

interface Assignment {
  id: string;
  title: string;
  start_date_time: string;
  end_date_time: string;
  submission_count: number;
  avg_score: number | null;
}

interface CourseStats {
  totalStudents: number;
  totalExams: number;
  completedSubmissions: number;
  avgScore: number | null;
}

const CourseManagement = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [isLoading, setIsLoading] = useState(true);
  const [course, setCourse] = useState<Course | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [stats, setStats] = useState<CourseStats>({
    totalStudents: 0,
    totalExams: 0,
    completedSubmissions: 0,
    avgScore: null,
  });
  const [codeCopied, setCodeCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<"students" | "exams">("students");
  const [editingExamId, setEditingExamId] = useState<string | null>(null);

  useEffect(() => {
    if (!courseId) {
      navigate("/teacher");
      return;
    }
    loadCourseData();
  }, [courseId, navigate]);

  const loadCourseData = async () => {
    if (!courseId) return;

    try {
      // Check auth
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        navigate("/auth");
        return;
      }

      // Load course
      const { data: courseData, error: courseError } = await supabase
        .from("courses")
        .select("*")
        .eq("id", courseId)
        .eq("professor_id", user.id)
        .maybeSingle();

      if (courseError) throw courseError;
      if (!courseData) {
        toast({
          title: "Cours non trouvé",
          description: "Ce cours n'existe pas ou vous n'y avez pas accès.",
          variant: "destructive",
        });
        navigate("/teacher");
        return;
      }

      setCourse(courseData);

      // Load enrollments with profiles (using RPC or proper join)
      const { data: enrollmentData } = await supabase
        .from("course_enrollments")
        .select("id, student_id, enrolled_at")
        .eq("course_id", courseId);

      if (enrollmentData && enrollmentData.length > 0) {
        // Get profiles for each student
        const studentIds = enrollmentData.map((e) => e.student_id);
        const { data: profilesData } = await supabase
          .from("profiles")
          .select("user_id, first_name, last_name, email")
          .in("user_id", studentIds);

        const enrichedEnrollments = enrollmentData.map((enrollment) => ({
          ...enrollment,
          profiles:
            profilesData?.find((p) => p.user_id === enrollment.student_id) ||
            null,
        }));

        setEnrollments(enrichedEnrollments as Enrollment[]);
      }

      // Load assignments with submission stats
      const { data: assignmentsData } = await supabase
        .from("assignments")
        .select("id, title, start_date_time, end_date_time")
        .eq("course_id", courseId)
        .order("start_date_time", { ascending: false });

      if (assignmentsData) {
        const enrichedAssignments = await Promise.all(
          assignmentsData.map(async (assignment) => {
            const { data: submissions } = await supabase
              .from("submissions")
              .select("score")
              .eq("assignment_id", assignment.id)
              .in("status", ["submitted", "graded"]);

            const scores =
              submissions
                ?.filter((s) => s.score !== null)
                .map((s) => s.score as number) || [];
            const avgScore =
              scores.length > 0
                ? Math.round(
                    (scores.reduce((a, b) => a + b, 0) / scores.length) * 10,
                  ) / 10
                : null;

            return {
              ...assignment,
              submission_count: submissions?.length || 0,
              avg_score: avgScore,
            };
          }),
        );
        setAssignments(enrichedAssignments);
      }

      // Calculate stats
      const { data: allSubmissions } = await supabase
        .from("submissions")
        .select("score, status, assignment_id")
        .in("assignment_id", assignmentsData?.map((a) => a.id) || []);

      const completedSubmissions =
        allSubmissions?.filter(
          (s) => s.status === "submitted" || s.status === "graded",
        ) || [];
      const gradedScores =
        allSubmissions
          ?.filter((s) => s.score !== null)
          .map((s) => s.score as number) || [];

      setStats({
        totalStudents: enrollmentData?.length || 0,
        totalExams: assignmentsData?.length || 0,
        completedSubmissions: completedSubmissions.length,
        avgScore:
          gradedScores.length > 0
            ? Math.round(
                (gradedScores.reduce((a, b) => a + b, 0) /
                  gradedScores.length) *
                  10,
              ) / 10
            : null,
      });
    } catch (error) {
      console.error("Load course error:", error);
      toast({
        title: "Erreur",
        description: "Impossible de charger les données du cours.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const copyAccessCode = () => {
    if (course?.access_code) {
      navigator.clipboard.writeText(course.access_code);
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2000);
    }
  };

  const removeStudent = async (enrollmentId: string, studentName: string) => {
    try {
      const { error } = await supabase
        .from("course_enrollments")
        .delete()
        .eq("id", enrollmentId);

      if (error) throw error;

      setEnrollments((prev) => prev.filter((e) => e.id !== enrollmentId));
      setStats((prev) => ({ ...prev, totalStudents: prev.totalStudents - 1 }));

      toast({
        title: "Étudiant exclu",
        description: `${studentName} a été retiré du cours.`,
      });
    } catch (error) {
      console.error("Error removing student:", error);
      toast({
        title: "Erreur",
        description: "Impossible de retirer l'étudiant.",
        variant: "destructive",
      });
    }
  };

  const handleEditExam = (assignmentId: string) => {
    setEditingExamId(assignmentId);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!course) return null;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border sticky top-0 z-50">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate("/teacher")}
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <Link to="/" className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg gradient-hero flex items-center justify-center">
                  <Shield className="w-5 h-5 text-primary-foreground" />
                </div>
                <span className="font-display font-bold text-lg text-foreground">
                  SecureExam Suite
                </span>
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Course Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="font-display text-3xl font-bold text-foreground mb-2">
            {course.title}
          </h1>
          {course.description && (
            <p className="text-muted-foreground mb-4">{course.description}</p>
          )}

          {/* Access Code */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-secondary">
            <span className="text-sm text-muted-foreground">Code d'accès:</span>
            <span className="font-mono font-bold text-foreground">
              {course.access_code || "N/A"}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="w-8 h-8"
              onClick={copyAccessCode}
            >
              {codeCopied ? (
                <Check className="w-4 h-4 text-accent" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </Button>
          </div>
        </motion.div>

        {/* Stats */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[
            {
              icon: Users,
              label: "Étudiants inscrits",
              value: stats.totalStudents,
              color: "primary",
            },
            {
              icon: FileText,
              label: "Examens créés",
              value: stats.totalExams,
              color: "accent",
            },
            {
              icon: GraduationCap,
              label: "Soumissions",
              value: stats.completedSubmissions,
              color: "primary",
            },
            {
              icon: TrendingUp,
              label: "Score moyen",
              value: stats.avgScore !== null ? `${stats.avgScore} pts` : "-",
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

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          <Button
            variant={activeTab === "students" ? "default" : "outline"}
            onClick={() => setActiveTab("students")}
          >
            <Users className="w-4 h-4 mr-2" />
            Étudiants ({stats.totalStudents})
          </Button>
          <Button
            variant={activeTab === "exams" ? "default" : "outline"}
            onClick={() => setActiveTab("exams")}
          >
            <FileText className="w-4 h-4 mr-2" />
            Examens ({stats.totalExams})
          </Button>
        </div>

        {/* Content */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="bg-card rounded-2xl border border-border overflow-hidden"
        >
          {activeTab === "students" && (
            <>
              {enrollments.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mb-4">
                    <Users className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <p className="text-muted-foreground mb-2">
                    Aucun étudiant inscrit
                  </p>
                  <p className="text-sm text-muted-foreground/70">
                    Partagez le code d'accès avec vos étudiants
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Étudiant</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Inscrit le</TableHead>
                      <TableHead className="w-[100px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {enrollments.map((enrollment) => {
                      const studentName = enrollment.profiles
                        ? `${enrollment.profiles.first_name} ${enrollment.profiles.last_name}`
                        : "Inconnu";
                      return (
                        <TableRow key={enrollment.id}>
                          <TableCell className="font-medium">
                            {studentName}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {enrollment.profiles?.email || "-"}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {new Date(
                              enrollment.enrolled_at,
                            ).toLocaleDateString("fr-FR")}
                          </TableCell>
                          <TableCell>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-destructive hover:text-destructive"
                                >
                                  <UserMinus className="w-4 h-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>
                                    Exclure l'étudiant ?
                                  </AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Êtes-vous sûr de vouloir retirer{" "}
                                    <strong>{studentName}</strong> de ce cours ?
                                    Cette action est irréversible.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Annuler</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() =>
                                      removeStudent(enrollment.id, studentName)
                                    }
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Exclure
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </>
          )}

          {activeTab === "exams" && (
            <>
              {assignments.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mb-4">
                    <FileText className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <p className="text-muted-foreground mb-2">
                    Aucun examen créé
                  </p>
                  <p className="text-sm text-muted-foreground/70">
                    Créez votre premier examen pour ce cours
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Examen</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Soumissions</TableHead>
                      <TableHead>Score moyen</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {assignments.map((assignment) => (
                      <TableRow key={assignment.id}>
                        <TableCell className="font-medium">
                          {assignment.title}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {new Date(
                              assignment.start_date_time,
                            ).toLocaleDateString("fr-FR")}
                          </div>
                        </TableCell>
                        <TableCell>{assignment.submission_count}</TableCell>
                        <TableCell>
                          {assignment.avg_score !== null ? (
                            <span className="text-accent font-medium">
                              {assignment.avg_score} pts
                            </span>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                navigate(`/teacher/exam/${assignment.id}`)
                              }
                            >
                              <Eye className="w-4 h-4 mr-1" />
                              Voir
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEditExam(assignment.id)}
                            >
                              <Edit className="w-4 h-4 mr-1" />
                              Modifier
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </>
          )}
        </motion.div>
      </main>

      <CreateExamDialog
        open={!!editingExamId}
        onOpenChange={(open) => {
          if (!open) setEditingExamId(null);
        }}
        onSuccess={() => {
          setEditingExamId(null);
          loadCourseData();
        }}
        courses={course ? [{ id: course.id, title: course.title }] : []}
        editingAssignmentId={editingExamId}
      />
    </div>
  );
};

export default CourseManagement;
