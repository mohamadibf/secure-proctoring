import { useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Download, Loader2, Shield } from "lucide-react";

interface SEBDownloadButtonProps {
  assignmentId: string;
  examTitle: string;
}

export const SEBDownloadButton = ({ assignmentId, examTitle }: SEBDownloadButtonProps) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  const handleDownload = async () => {
    setIsGenerating(true);

    try {
      const { data: session } = await supabase.auth.getSession();
      
      if (!session.session) {
        toast({
          title: "Non authentifié",
          description: "Veuillez vous reconnecter.",
          variant: "destructive",
        });
        return;
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-seb-config`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.session.access_token}`,
          },
          body: JSON.stringify({ assignmentId }),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to generate SEB config");
      }

      const { sebConfig, filename } = await response.json();

      // Decode base64 and create download
      const binaryString = atob(sebConfig);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      
      const blob = new Blob([bytes], { type: "application/seb" });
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
        description: "Le fichier .seb a été téléchargé. Partagez-le avec vos étudiants.",
      });
    } catch (error) {
      console.error("SEB generation error:", error);
      toast({
        title: "Erreur",
        description: "Impossible de générer la configuration SEB.",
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
