import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2, BookOpen, CheckCircle2 } from "lucide-react";

interface JoinCourseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function JoinCourseDialog({
  open,
  onOpenChange,
  onSuccess,
}: JoinCourseDialogProps) {
  const [accessCode, setAccessCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [joinedCourse, setJoinedCourse] = useState<string | null>(null);
  const { toast } = useToast();

  const handleJoin = async () => {
    if (!accessCode.trim()) {
      toast({
        title: "Code requis",
        description: "Veuillez entrer un code d'accès.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      // Get current user
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Non authentifié",
          description: "Veuillez vous connecter.",
          variant: "destructive",
        });
        return;
      }

      // Find course with this access code
      const { data: course, error: courseError } = await supabase
        .from("courses")
        .select("id, title")
        .eq("access_code", accessCode.toUpperCase().trim())
        .maybeSingle();

      if (courseError) throw courseError;

      if (!course) {
        toast({
          title: "Code invalide",
          description: "Aucun cours trouvé avec ce code d'accès.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      // Check if already enrolled
      const { data: existingEnrollment } = await supabase
        .from("course_enrollments")
        .select("id")
        .eq("course_id", course.id)
        .eq("student_id", user.id)
        .maybeSingle();

      if (existingEnrollment) {
        toast({
          title: "Déjà inscrit",
          description: `Vous êtes déjà inscrit au cours "${course.title}".`,
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      // Enroll student
      const { error: enrollError } = await supabase
        .from("course_enrollments")
        .insert({
          course_id: course.id,
          student_id: user.id,
        });

      if (enrollError) throw enrollError;

      // Try to send welcome email (non-blocking)
      try {
        await supabase.functions.invoke("send-enrollment-email", {
          body: {
            studentId: user.id,
            courseId: course.id,
          },
        });
      } catch (emailError) {
        console.error("Error sending welcome email:", emailError);
        // Continue even if email fails
      }

      setJoinedCourse(course.title);

      toast({
        title: "Inscription réussie",
        description: `Vous êtes maintenant inscrit au cours "${course.title}". Un email de confirmation a été envoyé.`,
      });

      // Reset after success
      setTimeout(() => {
        setAccessCode("");
        setJoinedCourse(null);
        onSuccess();
        onOpenChange(false);
      }, 2000);
    } catch (error) {
      console.error("Join course error:", error);
      toast({
        title: "Erreur",
        description: "Impossible de rejoindre le cours.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = (newOpen: boolean) => {
    if (!isLoading) {
      setAccessCode("");
      setJoinedCourse(null);
      onOpenChange(newOpen);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" />
            Rejoindre un cours
          </DialogTitle>
          <DialogDescription>
            Entrez le code d'accès fourni par votre professeur pour vous
            inscrire à un cours.
          </DialogDescription>
        </DialogHeader>

        {joinedCourse ? (
          <div className="flex flex-col items-center py-8">
            <div className="w-16 h-16 rounded-full bg-accent/20 flex items-center justify-center mb-4">
              <CheckCircle2 className="w-8 h-8 text-accent" />
            </div>
            <p className="text-lg font-semibold text-foreground mb-1">
              Inscription confirmée !
            </p>
            <p className="text-sm text-muted-foreground text-center">
              Vous êtes inscrit au cours "{joinedCourse}"
            </p>
          </div>
        ) : (
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="access-code">Code d'accès</Label>
              <Input
                id="access-code"
                placeholder="Ex: ABC123"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === "Enter" && handleJoin()}
                maxLength={6}
                className="text-center text-2xl font-mono tracking-widest uppercase"
              />
              <p className="text-xs text-muted-foreground text-center">
                Le code d'accès contient 6 caractères alphanumériques
              </p>
            </div>

            <div className="flex gap-3 pt-4">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => handleClose(false)}
                disabled={isLoading}
              >
                Annuler
              </Button>
              <Button
                className="flex-1"
                onClick={handleJoin}
                disabled={isLoading || !accessCode.trim()}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Vérification...
                  </>
                ) : (
                  "Rejoindre"
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
