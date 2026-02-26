import { useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Download, Loader2, Shield } from "lucide-react";

interface SEBDownloadButtonProps {
  assignmentId: string;
  examTitle: string;
}

export const SEBDownloadButton = ({
  assignmentId,
  examTitle,
}: SEBDownloadButtonProps) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  const handleDownload = async () => {
    setIsGenerating(true);

    try {
      await supabase.auth.refreshSession();

      // Vérifier que l'utilisateur est connecté
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        throw new Error(
          "Vous devez être connecté pour générer la configuration SEB",
        );
      }

      // Invoquer la fonction avec le token explicite
      const { data, error } = await supabase.functions.invoke(
        "generate-seb-config",
        {
          body: { assignmentId },
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        },
      );

      if (error) {
        const functionError = error as {
          message?: string;
          context?: Response;
        };

        let detailedError =
          functionError.message || "Failed to generate SEB config";
        if (functionError.context) {
          try {
            const clonedResponse = functionError.context.clone();
            const rawBody = await clonedResponse.text();

            if (rawBody) {
              try {
                const errorBody = JSON.parse(rawBody);
                detailedError =
                  errorBody?.error || errorBody?.message || rawBody;
              } catch {
                detailedError = rawBody;
              }
            }
          } catch {
            // Ignore parse error and keep default message
          }
        }

        throw new Error(detailedError);
      }

      if (!data || !data.sebConfig || !data.filename) {
        throw new Error("Invalid response from function");
      }

      const { sebConfig, filename } = data;

      // Decode base64 binary data (gzipped .seb file)
      const binaryString = atob(sebConfig);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      // Create blob with proper MIME type for .seb files
      const blob = new Blob([bytes], {
        type: "application/seb",
      });
      const url = URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Configuration SEB générée",
        description:
          "Le fichier .seb a été téléchargé. Partagez-le avec vos étudiants.",
      });
    } catch (error) {
      console.error("SEB generation error:", error);
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Impossible de générer la configuration SEB.";
      toast({
        title: "Erreur",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleDownload}
      disabled={isGenerating}
    >
      {isGenerating ? (
        <Loader2 className="w-4 h-4 animate-spin mr-2" />
      ) : (
        <Shield className="w-4 h-4 mr-2" />
      )}
      Télécharger .seb
    </Button>
  );
};
