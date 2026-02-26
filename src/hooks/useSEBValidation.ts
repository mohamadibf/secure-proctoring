import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface SEBValidationResult {
  isValid: boolean;
  isLoading: boolean;
  error: string | null;
  examTitle?: string;
}

/**
 * Hook to validate Safe Exam Browser (SEB) requirements for an exam
 * This checks if the exam is being accessed from SEB by validating the headers
 *
 * @param assignmentId - The ID of the assignment/exam
 * @param requireSEB - Whether SEB is required for this exam
 * @returns Validation state and error information
 */
export const useSEBValidation = (
  assignmentId: string | null,
  requireSEB: boolean = true,
): SEBValidationResult => {
  const [isValid, setIsValid] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [examTitle, setExamTitle] = useState<string | undefined>(undefined);
  const { toast } = useToast();

  useEffect(() => {
    if (!assignmentId || !requireSEB) {
      setIsValid(true);
      setIsLoading(false);
      return;
    }

    validateSEB();
  }, [assignmentId, requireSEB]);

  const validateSEB = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const { data: session } = await supabase.auth.getSession();

      if (!session.session) {
        setError("Non authentifié");
        setIsValid(false);
        setIsLoading(false);
        return;
      }

      // Get current URL for validation
      const requestUrl = window.location.href;

      // Call validation Edge Function
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/validate-seb`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.session.access_token}`,
          },
          body: JSON.stringify({
            assignmentId,
            requestUrl,
          }),
        },
      );

      const result = await response.json();

      if (result.valid) {
        setIsValid(true);
        setExamTitle(result.examTitle);
        toast({
          title: "SEB Validé",
          description: "Safe Exam Browser est correctement configuré",
        });
      } else {
        setIsValid(false);
        setError(result.message || result.error || "Validation SEB échouée");

        toast({
          title: "Accès Refusé",
          description:
            result.message ||
            "Vous devez ouvrir cet examen avec Safe Exam Browser (.seb)",
          variant: "destructive",
          duration: 10000,
        });
      }
    } catch (err: any) {
      console.error("SEB validation error:", err);
      setError(err.message || "Erreur de validation SEB");
      setIsValid(false);

      toast({
        title: "Erreur de Validation",
        description: "Impossible de valider Safe Exam Browser",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return {
    isValid,
    isLoading,
    error,
    examTitle,
  };
};
