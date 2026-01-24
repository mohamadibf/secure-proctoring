import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { User, Session } from "@supabase/supabase-js";
import { BiometricSetupDialog } from "@/components/dashboard/BiometricSetupDialog";
import { JoinCourseDialog } from "@/components/student/JoinCourseDialog";
import { EnrolledCourseCard } from "@/components/student/EnrolledCourseCard";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import {
  Shield,
  LogOut,
  Camera,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  Settings,
  GraduationCap,
  Play,
  Eye,
  BookOpen,
  Plus,
} from "lucide-react";

interface Submission {
  id: string;
  assignment_id: string;
  status: "in_progress" | "submitted" | "graded";
  score: number | null;
  submitted_at: string | null;
  assignments: {
    title: string;
  };
}

interface Enrollment {
  id: string;
  course_id: string;
  enrolled_at: string;
  courses: {
    id: string;
    title: string;
    description: string | null;
    professor_id: string;
  };
}

interface Assignment {
  id: string;
  title: string;
  start_date_time: string;
  end_date_time: string;
  duration_minutes: number;
  course_id: string;
}

const Dashboard = () => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [biometricConfigured, setBiometricConfigured] = useState(false);
  const [showBiometricSetup, setShowBiometricSetup] = useState(false);
  const [showJoinCourse, setShowJoinCourse] = useState(false);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [upcomingAssignments, setUpcomingAssignments] = useState<Assignment[]>([]);
  
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      setIsLoading(false);
      
      if (!session?.user) {
        navigate("/auth");
      } else {
        // Defer data fetching
        setTimeout(() => {
          loadUserData(session.user.id);
        }, 0);
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setIsLoading(false);
      
      if (!session?.user) {
        navigate("/auth");
      } else {
        loadUserData(session.user.id);
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const loadUserData = async (userId: string) => {
    // Check if biometric is configured
    const { data: profile } = await supabase
      .from("profiles")
      .select("face_descriptor, face_registered_at")
      .eq("user_id", userId)
      .single();

    if (profile?.face_descriptor && profile?.face_registered_at) {
      setBiometricConfigured(true);
    }

    // Fetch completed submissions
    const { data: submissionsData } = await supabase
      .from("submissions")
      .select(`
        id,
        assignment_id,
        status,
        score,
        submitted_at,
        assignments(title)
      `)
      .eq("student_id", userId)
      .in("status", ["submitted", "graded"])
      .order("submitted_at", { ascending: false })
      .limit(5);

    if (submissionsData) {
      setSubmissions(submissionsData as unknown as Submission[]);
    }

    // Fetch enrollments
    await loadEnrollments(userId);
  };

  const loadEnrollments = async (userId: string) => {
    const { data: enrollmentsData } = await supabase
      .from("course_enrollments")
      .select(`
        id,
        course_id,
        enrolled_at,
        courses(id, title, description, professor_id)
      `)
      .eq("student_id", userId);

    if (enrollmentsData) {
      setEnrollments(enrollmentsData as unknown as Enrollment[]);
      
      // Fetch upcoming assignments for enrolled courses
      const courseIds = enrollmentsData.map(e => e.course_id);
      if (courseIds.length > 0) {
        const { data: assignmentsData } = await supabase
          .from("assignments")
          .select("id, title, start_date_time, end_date_time, duration_minutes, course_id")
          .in("course_id", courseIds)
          .gte("end_date_time", new Date().toISOString())
          .order("start_date_time", { ascending: true });

        if (assignmentsData) {
          setUpcomingAssignments(assignmentsData);
        }
      }
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast({
      title: "Déconnexion réussie",
      description: "À bientôt !",
    });
    navigate("/");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const firstName = user?.user_metadata?.first_name || "Utilisateur";
  const lastName = user?.user_metadata?.last_name || "";

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg gradient-hero flex items-center justify-center">
                <Shield className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="font-display font-bold text-lg text-foreground">
                OrthoProxis
              </span>
            </Link>

            <div className="flex items-center gap-2">
              <NotificationBell />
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

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {/* Welcome Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="font-display text-3xl font-bold text-foreground mb-2">
            Bienvenue, {firstName} !
          </h1>
          <p className="text-muted-foreground">
            Gérez vos examens et votre profil de sécurité.
          </p>
        </motion.div>

        {/* Biometric Alert */}
        {!biometricConfigured && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8 p-6 rounded-2xl bg-accent/10 border border-accent/30"
          >
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-accent/20 flex items-center justify-center flex-shrink-0">
                <Camera className="w-6 h-6 text-accent" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-foreground mb-1">
                  Configuration biométrique requise
                </h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Pour passer des examens sécurisés, vous devez configurer la reconnaissance faciale.
                  Cette étape garantit votre identité lors des évaluations.
                </p>
                <Button 
                  variant="accent" 
                  size="sm"
                  onClick={() => setShowBiometricSetup(true)}
                >
                  <Camera className="w-4 h-4 mr-2" />
                  Configurer maintenant
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Biometric Setup Dialog */}
        <BiometricSetupDialog
          open={showBiometricSetup}
          onOpenChange={setShowBiometricSetup}
          onSuccess={() => {
            setBiometricConfigured(true);
            toast({
              title: "Configuration terminée",
              description: "Votre reconnaissance faciale est maintenant active.",
            });
          }}
        />

        {/* Join Course Dialog */}
        <JoinCourseDialog
          open={showJoinCourse}
          onOpenChange={setShowJoinCourse}
          onSuccess={() => {
            if (user) {
              loadEnrollments(user.id);
            }
          }}
        />

        {/* Quick Stats */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[
            { icon: FileText, label: "Examens à venir", value: "0", color: "primary" },
            { icon: CheckCircle2, label: "Examens terminés", value: "0", color: "accent" },
            { icon: Clock, label: "Temps moyen", value: "-", color: "primary" },
            { icon: GraduationCap, label: "Score moyen", value: "-", color: "accent" },
          ].map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + index * 0.1 }}
              className="bg-card rounded-xl p-5 border border-border"
            >
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-3 ${
                stat.color === "primary" ? "bg-primary/10 text-primary" : "bg-accent/10 text-accent"
              }`}>
                <stat.icon className="w-5 h-5" />
              </div>
              <p className="text-2xl font-bold text-foreground mb-1">{stat.value}</p>
              <p className="text-sm text-muted-foreground">{stat.label}</p>
            </motion.div>
          ))}
        </div>

        {/* Enrolled Courses Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="mb-8"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-xl text-foreground flex items-center gap-2">
              <BookOpen className="w-5 h-5" />
              Mes cours
            </h2>
            <Button onClick={() => setShowJoinCourse(true)} size="sm">
              <Plus className="w-4 h-4 mr-2" />
              Rejoindre un cours
            </Button>
          </div>

          {enrollments.length === 0 ? (
            <div className="bg-card rounded-2xl p-8 border border-border text-center">
              <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mx-auto mb-4">
                <BookOpen className="w-8 h-8 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground mb-2">Aucun cours inscrit</p>
              <p className="text-sm text-muted-foreground/70 mb-4">
                Rejoignez un cours avec le code d'accès fourni par votre professeur
              </p>
              <Button onClick={() => setShowJoinCourse(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Rejoindre un cours
              </Button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {enrollments.map((enrollment) => (
                <EnrolledCourseCard
                  key={enrollment.id}
                  enrollment={enrollment}
                  upcomingAssignments={upcomingAssignments.filter(
                    (a) => a.course_id === enrollment.course_id
                  )}
                  onUnenroll={() => {
                    if (user) {
                      loadEnrollments(user.id);
                    }
                  }}
                />
              ))}
            </div>
          )}
        </motion.div>

        {/* Main Sections */}
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Completed Exams with Results */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="bg-card rounded-2xl p-6 border border-border"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display font-semibold text-xl text-foreground">
                Résultats d'examens
              </h2>
            </div>

            {submissions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mb-4">
                  <FileText className="w-8 h-8 text-muted-foreground" />
                </div>
                <p className="text-muted-foreground mb-2">Aucun examen terminé</p>
                <p className="text-sm text-muted-foreground/70">
                  Vos résultats apparaîtront ici après vos examens
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {submissions.map((submission) => (
                  <div
                    key={submission.id}
                    className="flex items-center justify-between p-4 rounded-xl bg-secondary/50 hover:bg-secondary transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                        submission.status === "graded" 
                          ? "bg-accent/10 text-accent" 
                          : "bg-primary/10 text-primary"
                      }`}>
                        {submission.status === "graded" ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : (
                          <Clock className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-foreground">
                          {submission.assignments?.title || "Examen"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {submission.submitted_at
                            ? new Date(submission.submitted_at).toLocaleDateString("fr-FR")
                            : "En cours"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {submission.status === "graded" && submission.score !== null && (
                        <span className="font-semibold text-accent">
                          {submission.score} pts
                        </span>
                      )}
                      {submission.status === "submitted" && (
                        <span className="text-sm text-muted-foreground">
                          En correction
                        </span>
                      )}
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => navigate(`/results/${submission.id}`)}
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>

          {/* Security Status */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="bg-card rounded-2xl p-6 border border-border"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display font-semibold text-xl text-foreground">
                Statut de sécurité
              </h2>
              <Button variant="ghost" size="sm">
                <Settings className="w-4 h-4 mr-2" />
                Paramètres
              </Button>
            </div>

            <div className="space-y-4">
              {[
                { 
                  label: "Email vérifié", 
                  status: true, 
                  description: user?.email,
                  action: null,
                },
                { 
                  label: "Mot de passe", 
                  status: true, 
                  description: "Configuré",
                  action: null,
                },
                { 
                  label: "Reconnaissance faciale", 
                  status: biometricConfigured, 
                  description: biometricConfigured ? "Configurée" : "Non configurée",
                  action: biometricConfigured ? null : () => setShowBiometricSetup(true),
                },
                { 
                  label: "Safe Exam Browser", 
                  status: false, 
                  description: "Téléchargez SEB pour vos examens",
                  action: () => window.open("https://safeexambrowser.org/download_en.html", "_blank"),
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between py-3 border-b border-border last:border-0"
                >
                  <div className="flex items-center gap-3">
                    {item.status ? (
                      <CheckCircle2 className="w-5 h-5 text-accent" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-warning" />
                    )}
                    <div>
                      <p className="font-medium text-foreground">{item.label}</p>
                      <p className="text-sm text-muted-foreground">{item.description}</p>
                    </div>
                  </div>
                  {item.action && (
                    <Button variant="outline" size="sm" onClick={item.action}>
                      Configurer
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
