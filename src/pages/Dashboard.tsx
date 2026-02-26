import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { User, Session } from "@supabase/supabase-js";
import {
  AlertCircle,
  BookOpen,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  GraduationCap,
  LogOut,
  Play,
  Settings,
  Shield,
  Plus,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { BiometricSetupDialog } from "@/components/dashboard/BiometricSetupDialog";
import { JoinCourseDialog } from "@/components/student/JoinCourseDialog";
import { EnrolledCourseCard } from "@/components/student/EnrolledCourseCard";
import { NotificationBell } from "@/components/notifications/NotificationBell";

interface Submission {
  id: string;
  assignment_id: string;
  status: "in_progress" | "submitted" | "graded";
  score: number | null;
  submitted_at: string | null;
  assignments: {
    title: string;
  } | null;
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
  } | null;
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
  const navigate = useNavigate();
  const { toast } = useToast();
  const { section } = useParams<{ section?: string }>();

  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [biometricConfigured, setBiometricConfigured] = useState(false);
  const [showBiometricSetup, setShowBiometricSetup] = useState(false);
  const [showJoinCourse, setShowJoinCourse] = useState(false);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [upcomingAssignments, setUpcomingAssignments] = useState<Assignment[]>(
    [],
  );
  const [isAdmin, setIsAdmin] = useState(false);

  const isAllView = !section;
  const activeSection = section?.toLowerCase();
  const shouldShow = (key: string) => isAllView || activeSection === key;

  const sidebarLinks = useMemo(
    () => [
      {
        key: "overview",
        label: "Vue générale",
        to: "/dashboard/overview",
        icon: Play,
      },
      {
        key: "biometric",
        label: "Biométrie",
        to: "/dashboard/biometric",
        icon: Shield,
      },
      {
        key: "upcoming",
        label: "Examens à venir",
        to: "/dashboard/upcoming",
        icon: Clock,
      },
      {
        key: "courses",
        label: "Mes cours",
        to: "/dashboard/courses",
        icon: BookOpen,
      },
      {
        key: "submissions",
        label: "Historique",
        to: "/dashboard/submissions",
        icon: FileText,
      },
      {
        key: "security",
        label: "Sécurité",
        to: "/dashboard/security",
        icon: Shield,
      },
    ],
    [],
  );

  const firstName = useMemo(() => {
    if (!session?.user.email) return "";
    return session.user.email
      .split("@")[0]
      .split(".")[0]
      .replace(/^./, (c) => c.toUpperCase());
  }, [session?.user.email]);

  useEffect(() => {
    const init = async () => {
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session) {
        navigate("/auth");
        return;
      }

      setSession(data.session);
      setUser(data.session.user);

      await Promise.all([
        loadEnrollments(data.session.user.id),
        loadSubmissions(data.session.user.id),
        loadUpcomingAssignments(data.session.user.id),
        checkBiometricSetup(data.session.user.id),
        checkAdminRole(data.session.user.id),
      ]);

      setIsLoading(false);
    };

    init();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, newSession) => {
        if (event === "SIGNED_OUT" || !newSession) {
          navigate("/auth");
        } else {
          setSession(newSession);
          setUser(newSession.user);
        }
      },
    );

    return () => {
      listener?.subscription.unsubscribe();
    };
  }, [navigate, toast]);

  // Refresh data when page becomes visible
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && user) {
        // Reload data when returning to the page
        loadSubmissions(user.id);
        loadUpcomingAssignments(user.id);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [user]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  const loadEnrollments = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("course_enrollments")
        .select(
          "id, course_id, enrolled_at, courses(id, title, description, professor_id)",
        )
        .eq("student_id", userId)
        .order("enrolled_at", { ascending: false });

      if (error) {
        console.error("Erreur enrollments:", error);
        toast({
          title: "Erreur",
          description: "Impossible de charger les cours",
        });
        return;
      }

      setEnrollments(data || []);
    } catch (err) {
      console.error("Exception enrollments:", err);
    }
  };

  const loadSubmissions = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("submissions")
        .select(
          "id, assignment_id, status, score, submitted_at, assignments(title)",
        )
        .eq("student_id", userId)
        .order("submitted_at", { ascending: false });

      if (error) {
        console.error("Erreur submissions:", error);
        toast({
          title: "Erreur",
          description: "Impossible de charger vos résultats",
        });
        return;
      }

      setSubmissions(data || []);
    } catch (err) {
      console.error("Exception submissions:", err);
    }
  };

  const loadUpcomingAssignments = async (userId: string) => {
    try {
      // Load assignments from 7 days ago to handle recently completed exams
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const { data, error } = await supabase
        .from("assignments")
        .select(
          "id, title, start_date_time, end_date_time, duration_minutes, course_id",
        )
        .gte("end_date_time", sevenDaysAgo.toISOString())
        .order("start_date_time", { ascending: true })
        .limit(20);

      if (error) {
        console.error("Erreur assignments:", error);
        toast({
          title: "Erreur",
          description: "Impossible de charger les examens à venir",
        });
        return;
      }

      setUpcomingAssignments(data || []);
    } catch (err) {
      console.error("Exception assignments:", err);
    }
  };

  const checkBiometricSetup = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("face_registered_at")
        .eq("user_id", userId)
        .maybeSingle();

      if (error && error.code !== "PGRST116") {
        console.error("Erreur biometric_profiles:", error);
        toast({
          title: "Erreur",
          description: "Impossible de vérifier la biométrie",
        });
        return;
      }

      // Vérifier si face_registered_at est non-null
      setBiometricConfigured(!!data?.face_registered_at);
    } catch (err) {
      console.error("Exception biometric_profiles:", err);
    }
  };

  const checkAdminRole = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "admin")
        .maybeSingle();

      if (error && error.code !== "PGRST116") {
        console.error("Erreur checking admin role:", error);
        return;
      }

      setIsAdmin(!!data);
    } catch (err) {
      console.error("Exception checking admin role:", err);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground">
        Chargement du tableau de bord...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b border-border bg-card/50 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center">
              <Shield className="w-6 h-6 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">
                Tableau de bord étudiant
              </p>
              <h1 className="text-xl font-semibold text-foreground">
                Bienvenue, {firstName}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate("/admin")}
                className="border-red-200 hover:bg-red-50"
              >
                <Shield className="w-4 h-4 mr-2 text-red-600" />
                Dashboard Admin
              </Button>
            )}
            <NotificationBell />
            <Button variant="ghost" size="sm" onClick={handleSignOut}>
              <LogOut className="w-4 h-4 mr-2" />
              Déconnexion
            </Button>
          </div>
        </div>
      </div>

      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="grid lg:grid-cols-[240px,1fr] gap-8">
          <aside className="hidden lg:block">
            <nav className="bg-card border border-border rounded-xl p-4 space-y-1 shadow-sm">
              {sidebarLinks.map((link) => (
                <Link
                  key={link.key}
                  to={link.to}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
                    shouldShow(link.key)
                      ? "bg-primary/10 text-primary border border-primary/30"
                      : "text-muted-foreground hover:bg-secondary"
                  }`}
                >
                  <link.icon className="w-4 h-4" />
                  <span>{link.label}</span>
                </Link>
              ))}
            </nav>
          </aside>

          <div className="space-y-6">
            {/* Mobile sidebar */}
            <section className="lg:hidden" aria-label="Menu rapide">
              <div className="bg-card border border-border rounded-xl p-4 shadow-sm">
                <h3 className="text-sm font-semibold text-foreground mb-3">
                  Menu du sidebar
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  {sidebarLinks.map((link) => (
                    <Link
                      key={link.key}
                      to={link.to}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg bg-secondary/60 hover:bg-secondary border border-border text-sm text-foreground transition-colors"
                    >
                      <link.icon className="w-4 h-4 text-accent" />
                      <span className="truncate">{link.label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </section>

            {shouldShow("overview") && (
              <section id="overview">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-4"
                >
                  <h2 className="font-display text-2xl font-bold text-foreground mb-1">
                    Vue générale
                  </h2>
                  <p className="text-muted-foreground">
                    Gérez vos examens et votre profil de sécurité.
                  </p>
                </motion.div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    {
                      icon: FileText,
                      label: "Examens à venir",
                      value: upcomingAssignments.length.toString(),
                      color: "primary",
                    },
                    {
                      icon: CheckCircle2,
                      label: "Examens terminés",
                      value: submissions.length.toString(),
                      color: "accent",
                    },
                    {
                      icon: Clock,
                      label: "Temps moyen",
                      value: "-",
                      color: "primary",
                    },
                    {
                      icon: GraduationCap,
                      label: "Score moyen",
                      value: "-",
                      color: "accent",
                    },
                  ].map((stat, index) => (
                    <motion.div
                      key={stat.label}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.2 + index * 0.1 }}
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
                      <p className="text-sm text-muted-foreground">
                        {stat.label}
                      </p>
                    </motion.div>
                  ))}
                </div>
              </section>
            )}

            {shouldShow("biometric") && (
              <section id="biometric">
                {biometricConfigured ? (
                  <div className="p-4 rounded-2xl bg-secondary/50 border border-border text-sm text-muted-foreground">
                    Reconnaissance faciale configurée. Vous êtes prêt pour les
                    examens sécurisés.
                  </div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="p-6 rounded-2xl bg-accent/10 border border-accent/30"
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
                          Pour passer des examens sécurisés, vous devez
                          configurer la reconnaissance faciale. Cette étape
                          garantit votre identité lors des évaluations.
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
              </section>
            )}

            {shouldShow("upcoming") && (
              <section id="upcoming" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-semibold text-xl text-foreground flex items-center gap-2">
                    <Clock className="w-5 h-5" />
                    Examens à venir
                  </h2>
                </div>
                {upcomingAssignments.filter(
                  (a) => new Date(a.end_date_time) > new Date(),
                ).length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Aucun examen planifié pour le moment.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {upcomingAssignments
                      .filter((a) => new Date(a.end_date_time) > new Date())
                      .map((assignment) => (
                        <div
                          key={assignment.id}
                          className="flex items-center justify-between px-4 py-3 rounded-lg border border-border bg-card"
                        >
                          <div>
                            <p className="font-medium text-foreground">
                              {assignment.title}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {new Date(
                                assignment.start_date_time,
                              ).toLocaleString("fr-FR")}
                            </p>
                          </div>
                          <span className="text-sm text-muted-foreground">
                            {assignment.duration_minutes} min
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </section>
            )}

            {shouldShow("courses") && (
              <section id="courses">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.35 }}
                  className="space-y-4"
                >
                  <div className="flex items-center justify-between">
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
                      <p className="text-muted-foreground mb-2">
                        Aucun cours inscrit
                      </p>
                      <p className="text-sm text-muted-foreground/70 mb-4">
                        Rejoignez un cours avec le code d'accès fourni par votre
                        professeur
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
                            (a) => a.course_id === enrollment.course_id,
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
              </section>
            )}

            {shouldShow("submissions") && (
              <section id="submissions">
                <div className="grid lg:grid-cols-2 gap-6">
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
                        <p className="text-muted-foreground mb-2">
                          Aucun examen terminé
                        </p>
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
                              <div
                                className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                                  submission.status === "graded"
                                    ? "bg-accent/10 text-accent"
                                    : "bg-primary/10 text-primary"
                                }`}
                              >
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
                                    ? new Date(
                                        submission.submitted_at,
                                      ).toLocaleDateString("fr-FR")
                                    : "En cours"}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              {submission.status === "graded" &&
                                submission.score !== null && (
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
                                onClick={() =>
                                  navigate(`/results/${submission.id}`)
                                }
                              >
                                <Eye className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </motion.div>

                  {shouldShow("security") && (
                    <motion.div
                      id="security"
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
                            action: null as (() => void) | null,
                          },
                          {
                            label: "Mot de passe",
                            status: true,
                            description: "Configuré",
                            action: null as (() => void) | null,
                          },
                          {
                            label: "Reconnaissance faciale",
                            status: biometricConfigured,
                            description: biometricConfigured
                              ? "Configurée"
                              : "Non configurée",
                            action: biometricConfigured
                              ? null
                              : () => setShowBiometricSetup(true),
                          },
                          {
                            label: "Safe Exam Browser",
                            status: false,
                            description: "Téléchargez SEB pour vos examens",
                            action: () =>
                              window.open(
                                "https://safeexambrowser.org/download_en.html",
                                "_blank",
                              ),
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
                                <p className="font-medium text-foreground">
                                  {item.label}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                  {item.description}
                                </p>
                              </div>
                            </div>
                            {item.action && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={item.action}
                              >
                                Configurer
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </div>
              </section>
            )}

            {!shouldShow("submissions") && shouldShow("security") && (
              <section id="security">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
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
                        action: null as (() => void) | null,
                      },
                      {
                        label: "Mot de passe",
                        status: true,
                        description: "Configuré",
                        action: null as (() => void) | null,
                      },
                      {
                        label: "Reconnaissance faciale",
                        status: biometricConfigured,
                        description: biometricConfigured
                          ? "Configurée"
                          : "Non configurée",
                        action: biometricConfigured
                          ? null
                          : () => setShowBiometricSetup(true),
                      },
                      {
                        label: "Safe Exam Browser",
                        status: false,
                        description: "Téléchargez SEB pour vos examens",
                        action: () =>
                          window.open(
                            "https://safeexambrowser.org/download_en.html",
                            "_blank",
                          ),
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
                            <p className="font-medium text-foreground">
                              {item.label}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {item.description}
                            </p>
                          </div>
                        </div>
                        {item.action && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={item.action}
                          >
                            Configurer
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </motion.div>
              </section>
            )}
          </div>
        </div>

        <BiometricSetupDialog
          open={showBiometricSetup}
          onOpenChange={setShowBiometricSetup}
          onSuccess={() => {
            setBiometricConfigured(true);
            toast({
              title: "Configuration terminée",
              description:
                "Votre reconnaissance faciale est maintenant active.",
            });
          }}
        />

        <JoinCourseDialog
          open={showJoinCourse}
          onOpenChange={setShowJoinCourse}
          onSuccess={() => {
            if (user) {
              loadEnrollments(user.id);
            }
          }}
        />
      </main>
    </div>
  );
};

export default Dashboard;
