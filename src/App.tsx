import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import TeacherDashboard from "./pages/TeacherDashboard";
import ExamSession from "./pages/ExamSession";
import ExamResults from "./pages/ExamResults";
import AdminRoleManager from "./pages/AdminRoleManager";
import CourseManagement from "./pages/CourseManagement";
import ExamManagement from "./pages/ExamManagement";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/teacher" element={<TeacherDashboard />} />
          <Route path="/teacher/course/:courseId" element={<CourseManagement />} />
          <Route path="/teacher/exam/:assignmentId" element={<ExamManagement />} />
          <Route path="/admin/roles" element={<AdminRoleManager />} />
          <Route path="/exam/:assignmentId" element={<ExamSession />} />
          <Route path="/results/:submissionId" element={<ExamResults />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
