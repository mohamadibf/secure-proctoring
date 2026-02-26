import { useState, useEffect } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  FileText,
  Clock,
  Camera,
  Shield,
  ArrowRight,
  Plus,
  Loader2,
} from "lucide-react";
import { QuestionEditor } from "./QuestionEditor";
import { notifyStudentsOfNewExam } from "@/lib/notifications";

interface Course {
  id: string;
  title: string;
}

interface Question {
  id: string;
  question_text: string;
  question_type: "mcq" | "open";
  points: number;
  answers: {
    id: string;
    answer_text: string;
    is_correct: boolean;
  }[];
}

interface CreateExamDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  courses: Course[];
  editingAssignmentId?: string | null;
}

export const CreateExamDialog = ({
  open,
  onOpenChange,
  onSuccess,
  courses,
  editingAssignmentId = null,
}: CreateExamDialogProps) => {
  const [step, setStep] = useState<"info" | "questions">("info");
  const [isLoading, setIsLoading] = useState(false);
  const [createdAssignmentId, setCreatedAssignmentId] = useState<string | null>(
    null,
  );
  const [isLoadingExam, setIsLoadingExam] = useState(false);

  // Exam info
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [courseId, setCourseId] = useState("");
  const [newCourseName, setNewCourseName] = useState("");
  const [startDateTime, setStartDateTime] = useState("");
  const [endDateTime, setEndDateTime] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [requireWebcam, setRequireWebcam] = useState(true);
  const [requireFaceVerification, setRequireFaceVerification] = useState(true);
  const [allowBacktrack, setAllowBacktrack] = useState(true);
  const [shuffleQuestions, setShuffleQuestions] = useState(false);

  // Questions
  const [questions, setQuestions] = useState<Question[]>([]);

  const { toast } = useToast();

  // Load exam data when editing
  useEffect(() => {
    if (open && editingAssignmentId) {
      loadExamForEditing(editingAssignmentId);
    } else if (open && !editingAssignmentId) {
      // Reset form for new exam
      resetForm();
    }
  }, [open, editingAssignmentId]);

  // Calculate duration automatically when dates change
  useEffect(() => {
    if (startDateTime && endDateTime) {
      const start = new Date(startDateTime);
      const end = new Date(endDateTime);
      const diffMs = end.getTime() - start.getTime();
      const diffMinutes = Math.floor(diffMs / (1000 * 60));

      if (diffMinutes > 0) {
        setDurationMinutes(diffMinutes);
      }
    }
  }, [startDateTime, endDateTime]);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setCourseId("");
    setNewCourseName("");
    setStartDateTime("");
    setEndDateTime("");
    setDurationMinutes(60);
    setRequireWebcam(true);
    setRequireFaceVerification(true);
    setAllowBacktrack(true);
    setShuffleQuestions(false);
    setQuestions([]);
    setStep("info");
    setCreatedAssignmentId(null);
  };

  const loadExamForEditing = async (assignmentId: string) => {
    setIsLoadingExam(true);
    try {
      // Load assignment
      const { data: assignment, error: assignmentError } = await supabase
        .from("assignments")
        .select("*")
        .eq("id", assignmentId)
        .single();

      if (assignmentError) throw assignmentError;

      // Set form values
      setTitle(assignment.title);
      setDescription(assignment.description || "");
      setCourseId(assignment.course_id);
      setStartDateTime(
        new Date(assignment.start_date_time).toISOString().slice(0, 16),
      );
      setEndDateTime(
        new Date(assignment.end_date_time).toISOString().slice(0, 16),
      );
      setDurationMinutes(assignment.duration_minutes);
      setRequireWebcam(assignment.require_webcam);
      setRequireFaceVerification(assignment.require_face_verification);
      setAllowBacktrack(assignment.allow_backtrack);
      setShuffleQuestions(assignment.shuffle_questions);
      setCreatedAssignmentId(assignmentId);

      // Load questions
      const { data: questionsData, error: questionsError } = await supabase
        .from("questions")
        .select("*, answers(*)")
        .eq("assignment_id", assignmentId)
        .order("order_index", { ascending: true });

      if (questionsError) throw questionsError;

      setQuestions(questionsData || []);
      setStep("questions");
    } catch (error) {
      console.error("Load exam error:", error);
      toast({
        title: "Erreur",
        description: "Impossible de charger l'examen.",
        variant: "destructive",
      });
    } finally {
      setIsLoadingExam(false);
    }
  };

  const handleCreateExam = async () => {
    if (!title.trim()) {
      toast({
        title: "Titre requis",
        description: "Veuillez entrer un titre pour l'examen.",
        variant: "destructive",
      });
      return;
    }

    if (!courseId && !newCourseName.trim()) {
      toast({
        title: "Cours requis",
        description: "Sélectionnez un cours existant ou créez-en un nouveau.",
        variant: "destructive",
      });
      return;
    }

    if (!startDateTime || !endDateTime) {
      toast({
        title: "Dates requises",
        description: "Veuillez définir les dates de début et de fin.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Non authentifié");

      let finalCourseId = courseId;

      // Create new course if needed (only for new exams)
      if (!editingAssignmentId && !courseId && newCourseName.trim()) {
        const { data: newCourse, error: courseError } = await supabase
          .from("courses")
          .insert({
            title: newCourseName.trim(),
            professor_id: user.id,
          })
          .select()
          .single();

        if (courseError) throw courseError;
        finalCourseId = newCourse.id;
      }

      if (editingAssignmentId) {
        // Update existing assignment
        const { error: updateError } = await supabase
          .from("assignments")
          .update({
            title: title.trim(),
            description: description.trim() || null,
            start_date_time: new Date(startDateTime).toISOString(),
            end_date_time: new Date(endDateTime).toISOString(),
            duration_minutes: durationMinutes,
            require_webcam: requireWebcam,
            require_face_verification: requireFaceVerification,
            allow_backtrack: allowBacktrack,
            shuffle_questions: shuffleQuestions,
          })
          .eq("id", editingAssignmentId);

        if (updateError) throw updateError;

        toast({
          title: "Examen modifié",
          description: "L'examen a été mis à jour avec succès.",
        });

        setStep("questions");
      } else {
        // Create new assignment
        const { data: assignment, error: assignmentError } = await supabase
          .from("assignments")
          .insert({
            title: title.trim(),
            description: description.trim() || null,
            course_id: finalCourseId,
            professor_id: user.id,
            start_date_time: new Date(startDateTime).toISOString(),
            end_date_time: new Date(endDateTime).toISOString(),
            duration_minutes: durationMinutes,
            require_webcam: requireWebcam,
            require_face_verification: requireFaceVerification,
            allow_backtrack: allowBacktrack,
            shuffle_questions: shuffleQuestions,
          })
          .select()
          .single();

        if (assignmentError) throw assignmentError;

        // Notify students enrolled in this course
        try {
          await notifyStudentsOfNewExam(
            finalCourseId,
            title.trim(),
            assignment.id,
            new Date(startDateTime).toISOString(),
          );
        } catch (notifyError) {
          console.error("Failed to send notifications:", notifyError);
          // Don't fail the exam creation if notifications fail
        }

        setCreatedAssignmentId(assignment.id);
        setStep("questions");
      }
    } catch (error) {
      console.error("Create exam error:", error);
      toast({
        title: "Erreur",
        description: "Impossible de créer l'examen. Veuillez réessayer.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddQuestion = () => {
    const newQuestion: Question = {
      id: `temp-${Date.now()}`,
      question_text: "",
      question_type: "mcq",
      points: 1,
      answers: [
        { id: `temp-ans-${Date.now()}-1`, answer_text: "", is_correct: true },
        { id: `temp-ans-${Date.now()}-2`, answer_text: "", is_correct: false },
      ],
    };
    setQuestions([...questions, newQuestion]);
  };

  const handleSaveQuestions = async () => {
    if (!createdAssignmentId && !editingAssignmentId) return;

    const assignmentId = createdAssignmentId || editingAssignmentId;
    if (!assignmentId) return;

    const validQuestions = questions.filter((q) => q.question_text.trim());

    if (validQuestions.length === 0) {
      toast({
        title: "Questions requises",
        description: "Ajoutez au moins une question à l'examen.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      // For editing: delete all existing questions first
      if (editingAssignmentId) {
        await supabase
          .from("questions")
          .delete()
          .eq("assignment_id", editingAssignmentId);
      }

      // Save each question
      for (let i = 0; i < validQuestions.length; i++) {
        const q = validQuestions[i];

        const { data: question, error: qError } = await supabase
          .from("questions")
          .insert({
            assignment_id: assignmentId,
            question_text: q.question_text,
            question_type: q.question_type,
            order_index: i,
            points: q.points,
          })
          .select()
          .single();

        if (qError) throw qError;

        // Save answers for MCQ and True/False questions
        if (
          (q.question_type === "mcq" || q.question_type === "true_false") &&
          q.answers.length > 0
        ) {
          const answersToInsert = q.answers
            .filter((a) => a.answer_text.trim())
            .map((a, idx) => ({
              question_id: question.id,
              answer_text: a.answer_text,
              is_correct: a.is_correct,
              order_index: idx,
            }));

          if (answersToInsert.length > 0) {
            const { error: aError } = await supabase
              .from("answers")
              .insert(answersToInsert);

            if (aError) throw aError;
          }
        }
      }

      toast({
        title: editingAssignmentId ? "Examen modifié" : "Examen créé",
        description: editingAssignmentId
          ? "L'examen a été mis à jour avec succès."
          : "L'examen a été créé avec succès.",
      });

      onSuccess();
      resetForm();
    } catch (error) {
      console.error("Save questions error:", error);
      toast({
        title: "Erreur",
        description: "Impossible de sauvegarder les questions.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) resetForm();
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-xl flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            {editingAssignmentId
              ? step === "info"
                ? "Modifier l'examen"
                : "Modifier les questions"
              : step === "info"
                ? "Créer un examen"
                : "Ajouter des questions"}
          </DialogTitle>
          <DialogDescription>
            {step === "info"
              ? editingAssignmentId
                ? "Modifiez les paramètres de votre examen sécurisé"
                : "Configurez les paramètres de votre examen sécurisé"
              : "Ajoutez des questions QCM ou à réponse libre"}
          </DialogDescription>
        </DialogHeader>

        {isLoadingExam ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        ) : step === "info" ? (
          <div className="space-y-6 py-4">
            {/* Basic Info */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Titre de l'examen *</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Examen final - Mathématiques"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Instructions pour les étudiants..."
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label>Cours *</Label>
                {courses.length > 0 ? (
                  <Select
                    value={courseId}
                    onValueChange={setCourseId}
                    disabled={!!editingAssignmentId}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner un cours" />
                    </SelectTrigger>
                    <SelectContent>
                      {courses.map((course) => (
                        <SelectItem key={course.id} value={course.id}>
                          {course.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}
                {!editingAssignmentId && (
                  <>
                    <div className="text-sm text-muted-foreground">ou</div>
                    <Input
                      value={newCourseName}
                      onChange={(e) => {
                        setNewCourseName(e.target.value);
                        if (e.target.value) setCourseId("");
                      }}
                      placeholder="Créer un nouveau cours..."
                    />
                  </>
                )}
              </div>
            </div>

            {/* Schedule */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Planification
              </h3>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startDateTime">
                    Date et heure de début *
                  </Label>
                  <Input
                    id="startDateTime"
                    type="datetime-local"
                    value={startDateTime}
                    onChange={(e) => setStartDateTime(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endDateTime">Date et heure de fin *</Label>
                  <Input
                    id="endDateTime"
                    type="datetime-local"
                    value={endDateTime}
                    onChange={(e) => setEndDateTime(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="duration">Durée (minutes)</Label>
                <Input
                  id="duration"
                  type="number"
                  min={5}
                  max={480}
                  value={durationMinutes}
                  onChange={(e) =>
                    setDurationMinutes(parseInt(e.target.value) || 60)
                  }
                  disabled
                  className="bg-secondary/50"
                />
                <p className="text-xs text-muted-foreground">
                  Calculée automatiquement selon les dates de début et fin
                </p>
              </div>
            </div>

            {/* Security Settings */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Shield className="w-4 h-4" />
                Sécurité & Surveillance
              </h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-3">
                    <Camera className="w-5 h-5 text-muted-foreground" />
                    <div>
                      <p className="font-medium text-sm">Webcam requise</p>
                      <p className="text-xs text-muted-foreground">
                        Surveillance vidéo pendant l'examen
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={requireWebcam}
                    onCheckedChange={setRequireWebcam}
                  />
                </div>
                <div className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-3">
                    <Shield className="w-5 h-5 text-muted-foreground" />
                    <div>
                      <p className="font-medium text-sm">
                        Vérification faciale
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Vérifier l'identité avant le début
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={requireFaceVerification}
                    onCheckedChange={setRequireFaceVerification}
                  />
                </div>
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium text-sm">
                      Retour en arrière autorisé
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Permettre de revenir aux questions précédentes
                    </p>
                  </div>
                  <Switch
                    checked={allowBacktrack}
                    onCheckedChange={setAllowBacktrack}
                  />
                </div>
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium text-sm">
                      Mélanger les questions
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Ordre aléatoire pour chaque étudiant
                    </p>
                  </div>
                  <Switch
                    checked={shuffleQuestions}
                    onCheckedChange={setShuffleQuestions}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Annuler
              </Button>
              <Button
                variant="hero"
                onClick={handleCreateExam}
                disabled={isLoading}
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    Continuer
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : (
          <div className="py-4">
            {/* Questions Editor */}
            <div className="space-y-4">
              {questions.map((question, index) => (
                <QuestionEditor
                  key={question.id}
                  question={question}
                  index={index}
                  onChange={(updated) => {
                    const newQuestions = [...questions];
                    newQuestions[index] = updated;
                    setQuestions(newQuestions);
                  }}
                  onRemove={() => {
                    setQuestions(questions.filter((_, i) => i !== index));
                  }}
                />
              ))}

              <Button
                variant="outline"
                onClick={handleAddQuestion}
                className="w-full border-dashed"
              >
                <Plus className="w-4 h-4 mr-2" />
                Ajouter une question
              </Button>
            </div>

            <div className="flex justify-between gap-3 pt-6 border-t mt-6">
              <Button variant="ghost" onClick={() => setStep("info")}>
                Retour
              </Button>
              <Button
                variant="hero"
                onClick={handleSaveQuestions}
                disabled={isLoading}
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  "Créer l'examen"
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
