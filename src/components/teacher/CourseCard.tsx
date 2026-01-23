import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { BookOpen, FileText, Users, ChevronRight, Copy, Check } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

interface Course {
  id: string;
  title: string;
  description: string | null;
  created_at: string;
  assignment_count?: number;
  student_count?: number;
  access_code?: string;
}

interface CourseCardProps {
  course: Course;
  index: number;
}

export const CourseCard = ({ course, index }: CourseCardProps) => {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const handleCopyCode = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!course.access_code) return;
    
    try {
      await navigator.clipboard.writeText(course.access_code);
      setCopied(true);
      toast({
        title: "Code copié !",
        description: `Le code "${course.access_code}" a été copié.`,
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de copier le code.",
        variant: "destructive",
      });
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
    >
      <Link
        to={`/teacher/course/${course.id}`}
        className="block bg-card rounded-xl p-6 border border-border hover:border-primary/30 hover:shadow-lg transition-all group"
      >
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
            <BookOpen className="w-6 h-6 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-display font-semibold text-foreground truncate group-hover:text-primary transition-colors">
              {course.title}
            </h3>
            {course.description && (
              <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                {course.description}
              </p>
            )}
            <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <FileText className="w-3.5 h-3.5" />
                {course.assignment_count || 0} examens
              </span>
              <span className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                {course.student_count || 0} étudiants
              </span>
            </div>
            {course.access_code && (
              <div className="mt-3 flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Code :</span>
                <button
                  onClick={handleCopyCode}
                  className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-secondary/50 hover:bg-secondary transition-colors font-mono text-xs font-semibold text-foreground"
                >
                  {course.access_code}
                  {copied ? (
                    <Check className="w-3 h-3 text-accent" />
                  ) : (
                    <Copy className="w-3 h-3 text-muted-foreground" />
                  )}
                </button>
              </div>
            )}
          </div>
          <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
        </div>
      </Link>
    </motion.div>
  );
};
