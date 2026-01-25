import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, Users, Award, AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PerformanceData {
  courseScores: { name: string; average: number; submissions: number }[];
  monthlySubmissions: { month: string; count: number }[];
  statusDistribution: { name: string; value: number; color: string }[];
  alertsByType: { type: string; count: number }[];
  stats: {
    totalStudents: number;
    averageScore: number;
    totalSubmissions: number;
    completionRate: number;
  };
}

const chartConfig = {
  average: {
    label: "Moyenne",
    color: "hsl(var(--primary))",
  },
  count: {
    label: "Soumissions",
    color: "hsl(var(--accent))",
  },
};

export const PerformanceCharts = () => {
  const [data, setData] = useState<PerformanceData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchPerformanceData = async () => {
    setIsLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch courses with assignments and submissions
      const { data: courses } = await supabase
        .from("courses")
        .select("id, title")
        .eq("professor_id", user.id);

      if (!courses || courses.length === 0) {
        setData({
          courseScores: [],
          monthlySubmissions: [],
          statusDistribution: [],
          alertsByType: [],
          stats: { totalStudents: 0, averageScore: 0, totalSubmissions: 0, completionRate: 0 },
        });
        setIsLoading(false);
        return;
      }

      const courseIds = courses.map(c => c.id);

      // Fetch all assignments for these courses
      const { data: assignments } = await supabase
        .from("assignments")
        .select("id, title, course_id")
        .in("course_id", courseIds);

      const assignmentIds = assignments?.map(a => a.id) || [];

      // Fetch all submissions
      const { data: submissions } = await supabase
        .from("submissions")
        .select("*")
        .in("assignment_id", assignmentIds);

      // Fetch enrollments count
      const { data: enrollments } = await supabase
        .from("course_enrollments")
        .select("student_id")
        .in("course_id", courseIds);

      const uniqueStudents = new Set(enrollments?.map(e => e.student_id) || []);

      // Calculate course scores
      const courseScoresMap = new Map<string, { total: number; count: number; submissions: number }>();
      courses.forEach(c => courseScoresMap.set(c.id, { total: 0, count: 0, submissions: 0 }));

      submissions?.forEach(s => {
        const assignment = assignments?.find(a => a.id === s.assignment_id);
        if (assignment && s.score !== null) {
          const courseData = courseScoresMap.get(assignment.course_id);
          if (courseData) {
            courseData.total += s.score;
            courseData.count += 1;
            courseData.submissions += 1;
          }
        }
      });

      const courseScores = courses.map(c => {
        const data = courseScoresMap.get(c.id) || { total: 0, count: 0, submissions: 0 };
        return {
          name: c.title.length > 15 ? c.title.substring(0, 15) + "..." : c.title,
          average: data.count > 0 ? Math.round(data.total / data.count) : 0,
          submissions: data.submissions,
        };
      });

      // Calculate monthly submissions (last 6 months)
      const monthlyData = new Map<string, number>();
      const now = new Date();
      for (let i = 5; i >= 0; i--) {
        const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthKey = date.toLocaleDateString("fr-FR", { month: "short" });
        monthlyData.set(monthKey, 0);
      }

      submissions?.forEach(s => {
        const date = new Date(s.started_at);
        const monthKey = date.toLocaleDateString("fr-FR", { month: "short" });
        if (monthlyData.has(monthKey)) {
          monthlyData.set(monthKey, (monthlyData.get(monthKey) || 0) + 1);
        }
      });

      const monthlySubmissions = Array.from(monthlyData.entries()).map(([month, count]) => ({
        month,
        count,
      }));

      // Status distribution
      const statusCounts = {
        submitted: 0,
        graded: 0,
        in_progress: 0,
      };
      submissions?.forEach(s => {
        if (s.status in statusCounts) {
          statusCounts[s.status as keyof typeof statusCounts] += 1;
        }
      });

      const statusDistribution = [
        { name: "Terminés", value: statusCounts.submitted + statusCounts.graded, color: "hsl(var(--accent))" },
        { name: "En cours", value: statusCounts.in_progress, color: "hsl(var(--warning))" },
      ].filter(s => s.value > 0);

      // Fetch proctoring events
      const submissionIds = submissions?.map(s => s.id) || [];
      let alertsByType: { type: string; count: number }[] = [];

      if (submissionIds.length > 0) {
        const { data: events } = await supabase
          .from("proctoring_events")
          .select("event_type")
          .in("submission_id", submissionIds);

        const eventCounts = new Map<string, number>();
        events?.forEach(e => {
          eventCounts.set(e.event_type, (eventCounts.get(e.event_type) || 0) + 1);
        });

        const eventLabels: Record<string, string> = {
          face_not_detected: "Visage absent",
          tab_switch: "Changement onglet",
          window_blur: "Fenêtre inactive",
          fullscreen_exit: "Sortie plein écran",
        };

        alertsByType = Array.from(eventCounts.entries())
          .map(([type, count]) => ({
            type: eventLabels[type] || type,
            count,
          }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 5);
      }

      // Calculate overall stats
      const scores = submissions?.filter(s => s.score !== null).map(s => s.score as number) || [];
      const averageScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
      const completedCount = submissions?.filter(s => s.status === "submitted" || s.status === "graded").length || 0;
      const totalSubmissions = submissions?.length || 0;
      const completionRate = totalSubmissions > 0 ? Math.round((completedCount / totalSubmissions) * 100) : 0;

      setData({
        courseScores,
        monthlySubmissions,
        statusDistribution,
        alertsByType,
        stats: {
          totalStudents: uniqueStudents.size,
          averageScore,
          totalSubmissions,
          completionRate,
        },
      });
    } catch (error) {
      console.error("Error fetching performance data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPerformanceData();
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <RefreshCw className="w-6 h-6 text-primary animate-spin" />
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">
            Tableau de bord analytique
          </h1>
          <p className="text-muted-foreground mt-1">
            Visualisez les performances de vos étudiants
          </p>
        </div>
        <Button variant="outline" onClick={fetchPerformanceData}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Actualiser
        </Button>
      </div>

      {/* Quick Stats */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: Users, label: "Étudiants inscrits", value: data.stats.totalStudents, color: "primary" },
          { icon: Award, label: "Note moyenne", value: `${data.stats.averageScore}%`, color: "accent" },
          { icon: TrendingUp, label: "Taux de complétion", value: `${data.stats.completionRate}%`, color: "primary" },
          { icon: AlertTriangle, label: "Total soumissions", value: data.stats.totalSubmissions, color: "accent" },
        ].map((stat, index) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card>
              <CardContent className="pt-6">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-3 ${
                  stat.color === "primary" ? "bg-primary/10 text-primary" : "bg-accent/10 text-accent"
                }`}>
                  <stat.icon className="w-5 h-5" />
                </div>
                <p className="text-2xl font-bold text-foreground">{stat.value}</p>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Course Performance Bar Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Performance par cours</CardTitle>
          </CardHeader>
          <CardContent>
            {data.courseScores.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground">
                Aucune donnée disponible
              </div>
            ) : (
              <ChartContainer config={chartConfig} className="h-64 w-full">
                <BarChart data={data.courseScores} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis 
                    dataKey="name" 
                    tick={{ fontSize: 12 }}
                    className="text-muted-foreground"
                  />
                  <YAxis 
                    tick={{ fontSize: 12 }}
                    className="text-muted-foreground"
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar 
                    dataKey="average" 
                    fill="hsl(var(--primary))" 
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        {/* Monthly Submissions Line Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Soumissions mensuelles</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-64 w-full">
              <LineChart data={data.monthlySubmissions} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis 
                  dataKey="month" 
                  tick={{ fontSize: 12 }}
                  className="text-muted-foreground"
                />
                <YAxis 
                  tick={{ fontSize: 12 }}
                  className="text-muted-foreground"
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line 
                  type="monotone" 
                  dataKey="count" 
                  stroke="hsl(var(--accent))" 
                  strokeWidth={2}
                  dot={{ fill: "hsl(var(--accent))" }}
                />
              </LineChart>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* Status Distribution Pie Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Distribution des statuts</CardTitle>
          </CardHeader>
          <CardContent>
            {data.statusDistribution.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground">
                Aucune donnée disponible
              </div>
            ) : (
              <div className="h-64 flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.statusDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {data.statusDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Alerts by Type */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Alertes de surveillance</CardTitle>
          </CardHeader>
          <CardContent>
            {data.alertsByType.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground">
                Aucune alerte enregistrée
              </div>
            ) : (
              <ChartContainer config={chartConfig} className="h-64 w-full">
                <BarChart 
                  data={data.alertsByType} 
                  layout="vertical"
                  margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis type="number" tick={{ fontSize: 12 }} />
                  <YAxis 
                    type="category" 
                    dataKey="type" 
                    width={100}
                    tick={{ fontSize: 11 }}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar 
                    dataKey="count" 
                    fill="hsl(var(--warning))" 
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
