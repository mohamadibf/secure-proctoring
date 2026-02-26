import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Trash2, Plus, GripVertical, CheckCircle2 } from "lucide-react";

interface Answer {
  id: string;
  answer_text: string;
  is_correct: boolean;
}

interface Question {
  id: string;
  question_text: string;
  question_type: "mcq" | "open" | "true_false";
  points: number;
  answers: Answer[];
}

interface QuestionEditorProps {
  question: Question;
  index: number;
  onChange: (question: Question) => void;
  onRemove: () => void;
}

export const QuestionEditor = ({
  question,
  index,
  onChange,
  onRemove,
}: QuestionEditorProps) => {
  const handleAddAnswer = () => {
    onChange({
      ...question,
      answers: [
        ...question.answers,
        {
          id: `temp-ans-${Date.now()}`,
          answer_text: "",
          is_correct: false,
        },
      ],
    });
  };

  const handleRemoveAnswer = (answerId: string) => {
    onChange({
      ...question,
      answers: question.answers.filter((a) => a.id !== answerId),
    });
  };

  const handleAnswerChange = (answerId: string, text: string) => {
    onChange({
      ...question,
      answers: question.answers.map((a) =>
        a.id === answerId ? { ...a, answer_text: text } : a,
      ),
    });
  };

  const handleCorrectAnswerChange = (answerId: string) => {
    onChange({
      ...question,
      answers: question.answers.map((a) => ({
        ...a,
        is_correct: a.id === answerId,
      })),
    });
  };

  const handleQuestionTypeChange = (newType: "mcq" | "open" | "true_false") => {
    if (newType === "true_false") {
      // Create preset true/false answers
      onChange({
        ...question,
        question_type: newType,
        answers: [
          {
            id: `temp-ans-true-${Date.now()}`,
            answer_text: "Vrai",
            is_correct: false,
          },
          {
            id: `temp-ans-false-${Date.now()}`,
            answer_text: "Faux",
            is_correct: false,
          },
        ],
      });
    } else {
      onChange({
        ...question,
        question_type: newType,
      });
    }
  };

  return (
    <div className="bg-secondary/30 rounded-xl p-4 border border-border">
      <div className="flex items-start gap-3">
        <div className="flex items-center gap-2 text-muted-foreground pt-2">
          <GripVertical className="w-4 h-4 cursor-grab" />
          <span className="font-medium text-sm">{index + 1}</span>
        </div>

        <div className="flex-1 space-y-4">
          {/* Question Type */}
          <div className="flex gap-2">
            <Button
              type="button"
              variant={question.question_type === "mcq" ? "default" : "outline"}
              size="sm"
              onClick={() => handleQuestionTypeChange("mcq")}
            >
              QCM
            </Button>
            <Button
              type="button"
              variant={
                question.question_type === "true_false" ? "default" : "outline"
              }
              size="sm"
              onClick={() => handleQuestionTypeChange("true_false")}
            >
              Vrai/Faux
            </Button>
            <Button
              type="button"
              variant={
                question.question_type === "open" ? "default" : "outline"
              }
              size="sm"
              onClick={() => handleQuestionTypeChange("open")}
            >
              Réponse libre
            </Button>
          </div>

          {/* Question Text */}
          <div className="space-y-2">
            <Label>Question</Label>
            <Textarea
              value={question.question_text}
              onChange={(e) =>
                onChange({ ...question, question_text: e.target.value })
              }
              placeholder="Entrez votre question..."
              rows={2}
            />
          </div>

          {/* Points */}
          <div className="flex items-center gap-2">
            <Label htmlFor={`points-${question.id}`}>Points:</Label>
            <Input
              id={`points-${question.id}`}
              type="number"
              min={0.5}
              step={0.5}
              value={question.points}
              onChange={(e) =>
                onChange({
                  ...question,
                  points: parseFloat(e.target.value) || 1,
                })
              }
              className="w-20"
            />
          </div>

          {/* Answers (for MCQ) */}
          {question.question_type === "mcq" && (
            <div className="space-y-3">
              <Label>Réponses</Label>
              <RadioGroup
                value={question.answers.find((a) => a.is_correct)?.id || ""}
                onValueChange={handleCorrectAnswerChange}
              >
                {question.answers.map((answer, ansIndex) => (
                  <div key={answer.id} className="flex items-center gap-2">
                    <RadioGroupItem value={answer.id} id={answer.id} />
                    <Input
                      value={answer.answer_text}
                      onChange={(e) =>
                        handleAnswerChange(answer.id, e.target.value)
                      }
                      placeholder={`Réponse ${ansIndex + 1}`}
                      className="flex-1"
                    />
                    {answer.is_correct && (
                      <CheckCircle2 className="w-4 h-4 text-accent flex-shrink-0" />
                    )}
                    {question.answers.length > 2 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveAnswer(answer.id)}
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </RadioGroup>
              {question.answers.length < 6 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleAddAnswer}
                  className="text-primary"
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Ajouter une réponse
                </Button>
              )}
              <p className="text-xs text-muted-foreground">
                Sélectionnez la bonne réponse en cliquant sur le cercle à gauche
              </p>
            </div>
          )}

          {/* Answers (for True/False) */}
          {question.question_type === "true_false" && (
            <div className="space-y-3">
              <Label>Bonne réponse</Label>
              <RadioGroup
                value={question.answers.find((a) => a.is_correct)?.id || ""}
                onValueChange={handleCorrectAnswerChange}
              >
                {question.answers.map((answer) => (
                  <div
                    key={answer.id}
                    className="flex items-center gap-3 p-3 rounded-lg border border-border hover:border-primary/50 transition-colors"
                  >
                    <RadioGroupItem value={answer.id} id={answer.id} />
                    <Label
                      htmlFor={answer.id}
                      className="flex-1 cursor-pointer font-medium"
                    >
                      {answer.answer_text}
                    </Label>
                    {answer.is_correct && (
                      <CheckCircle2 className="w-5 h-5 text-accent flex-shrink-0" />
                    )}
                  </div>
                ))}
              </RadioGroup>
              <p className="text-xs text-muted-foreground">
                Sélectionnez Vrai ou Faux comme réponse correcte
              </p>
            </div>
          )}

          {question.question_type === "open" && (
            <p className="text-sm text-muted-foreground bg-secondary/50 rounded-lg p-3">
              Les étudiants pourront rédiger une réponse libre. La correction
              sera manuelle.
            </p>
          )}
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onRemove}
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};
