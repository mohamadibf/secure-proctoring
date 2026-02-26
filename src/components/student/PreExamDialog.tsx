import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Shield,
  Download,
  Loader2,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface PreExamDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assignmentId: string;
  examTitle: string;
  requireSEB: boolean;
  onProceed: () => void;
}

export const PreExamDialog = ({
  open,
  onOpenChange,
  assignmentId,
  examTitle,
  requireSEB,
  onProceed,
}: PreExamDialogProps) => {
  const [isDownloading, setIsDownloading] = useState(false);
  const [sebDownloaded, setSebDownloaded] = useState(false);
  const { toast } = useToast();

  const handleDownloadSEB = async () => {
    setIsDownloading(true);

    try {
      await supabase.auth.refreshSession();

      // Vérifier que l'utilisateur est connecté
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        throw new Error(
          "Vous devez être connecté pour télécharger la configuration SEB",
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

      console.log("Function response:", { data, error });

      if (error) {
        console.error("Function error:", error);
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
      const blobUrl = URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);

      setSebDownloaded(true);
      toast({
        title: "Fichier téléchargé",
        description:
          "Ouvrez le fichier .seb pour lancer l'examen dans Safe Exam Browser.",
      });
    } catch (error) {
      console.error("SEB generation error:", error);
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Impossible de télécharger le fichier de configuration SEB.";
      toast({
        title: "Erreur",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const handleProceedWithoutSEB = () => {
    if (requireSEB) {
      toast({
        title: "SEB requis",
        description:
          "Cet examen nécessite Safe Exam Browser. Veuillez télécharger et utiliser le fichier .seb.",
        variant: "destructive",
      });
      return;
    }
    onProceed();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <Shield className="w-6 h-6 text-primary" />
            </div>
            <div>
              <DialogTitle className="font-display text-xl">
                Démarrage de l'examen
              </DialogTitle>
            </div>
          </div>
          <DialogDescription className="text-base">
            {examTitle}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {requireSEB ? (
            <>
              <Alert>
                <AlertTriangle className="w-4 h-4" />
                <AlertDescription className="text-sm">
                  <strong>Safe Exam Browser requis</strong>
                  <br />
                  Cet examen doit être passé dans un environnement sécurisé.
                  Téléchargez le fichier de configuration et ouvrez-le avec SEB.
                </AlertDescription>
              </Alert>

              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-xs">
                    1
                  </div>
                  <span>Téléchargez le fichier de configuration (.seb)</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-xs">
                    2
                  </div>
                  <span>Ouvrez le fichier avec Safe Exam Browser</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-xs">
                    3
                  </div>
                  <span>L'examen se lancera automatiquement dans SEB</span>
                </div>
              </div>

              {sebDownloaded && (
                <Alert className="bg-accent/10 border-accent/30">
                  <CheckCircle2 className="w-4 h-4 text-accent" />
                  <AlertDescription className="text-sm text-accent">
                    Fichier téléchargé ! Ouvrez-le maintenant pour démarrer
                    l'examen.
                  </AlertDescription>
                </Alert>
              )}
            </>
          ) : (
            <Alert>
              <Shield className="w-4 h-4" />
              <AlertDescription className="text-sm">
                Cet examen peut être passé directement dans votre navigateur ou
                avec Safe Exam Browser pour une surveillance renforcée.
              </AlertDescription>
            </Alert>
          )}

          {!requireSEB && (
            <div className="text-xs text-muted-foreground bg-secondary/50 rounded-lg p-3">
              <strong>Conseil :</strong> Utilisez Safe Exam Browser pour une
              expérience optimale et éviter les interruptions.
            </div>
          )}
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          {requireSEB ? (
            <>
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="w-full sm:w-auto"
              >
                Annuler
              </Button>
              <Button
                onClick={handleDownloadSEB}
                disabled={isDownloading}
                className="w-full sm:w-auto"
              >
                {isDownloading ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Download className="w-4 h-4 mr-2" />
                )}
                Télécharger .seb
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                onClick={handleDownloadSEB}
                disabled={isDownloading}
                className="w-full sm:w-auto"
              >
                {isDownloading ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Download className="w-4 h-4 mr-2" />
                )}
                Télécharger .seb
              </Button>
              <Button
                onClick={handleProceedWithoutSEB}
                className="w-full sm:w-auto"
              >
                Continuer dans le navigateur
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
