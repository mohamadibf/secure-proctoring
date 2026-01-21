import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { useFaceApi } from "@/hooks/useFaceApi";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Camera,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Shield,
} from "lucide-react";

interface FaceCaptureProps {
  mode: "register" | "verify";
  storedDescriptor?: number[];
  onSuccess?: () => void;
  onVerificationResult?: (success: boolean) => void;
}

export const FaceCapture = ({
  mode,
  storedDescriptor,
  onSuccess,
  onVerificationResult,
}: FaceCaptureProps) => {
  const [status, setStatus] = useState<"idle" | "detecting" | "captured" | "verified" | "failed">("idle");
  const [capturedDescriptor, setCapturedDescriptor] = useState<Float32Array | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  
  const { toast } = useToast();
  
  const {
    isLoading,
    isModelLoaded,
    error,
    videoRef,
    canvasRef,
    startCamera,
    stopCamera,
    captureDescriptor,
    verifyFace,
    faceDetected,
    isDetecting,
  } = useFaceApi();

  const handleStartCapture = async () => {
    setStatus("detecting");
    await startCamera();
  };

  const handleCapture = async () => {
    const descriptor = await captureDescriptor();
    
    if (descriptor) {
      setCapturedDescriptor(descriptor);
      setStatus("captured");
      
      if (mode === "verify" && storedDescriptor) {
        const result = await verifyFace(storedDescriptor);
        
        if (result.match) {
          setStatus("verified");
          onVerificationResult?.(true);
          toast({
            title: "Identité vérifiée",
            description: "Votre visage a été reconnu avec succès.",
          });
        } else {
          setStatus("failed");
          onVerificationResult?.(false);
          toast({
            title: "Vérification échouée",
            description: "Votre visage n'a pas pu être vérifié. Veuillez réessayer.",
            variant: "destructive",
          });
        }
      }
    } else {
      toast({
        title: "Aucun visage détecté",
        description: "Veuillez vous positionner face à la caméra.",
        variant: "destructive",
      });
    }
  };

  const handleSaveDescriptor = async () => {
    if (!capturedDescriptor) return;
    
    setIsSaving(true);
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        throw new Error("Non authentifié");
      }
      
      const descriptorArray = Array.from(capturedDescriptor);
      
      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          face_descriptor: descriptorArray,
          face_registered_at: new Date().toISOString(),
        })
        .eq("user_id", user.id);
      
      if (updateError) throw updateError;
      
      toast({
        title: "Visage enregistré",
        description: "Votre reconnaissance faciale est maintenant configurée.",
      });
      
      stopCamera();
      onSuccess?.();
    } catch (err) {
      console.error("Save descriptor error:", err);
      toast({
        title: "Erreur d'enregistrement",
        description: "Impossible d'enregistrer votre visage. Veuillez réessayer.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRetry = () => {
    setStatus("detecting");
    setCapturedDescriptor(null);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center">
        <AlertCircle className="w-12 h-12 text-destructive mb-4" />
        <p className="text-destructive mb-4">{error}</p>
        <Button onClick={() => window.location.reload()}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Recharger
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center">
      {/* Camera View */}
      <div className="relative w-full max-w-md aspect-[4/3] bg-secondary rounded-2xl overflow-hidden mb-6">
        <AnimatePresence mode="wait">
          {status === "idle" ? (
            <motion.div
              key="idle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex flex-col items-center justify-center"
            >
              <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                <Camera className="w-12 h-12 text-primary" />
              </div>
              <p className="text-muted-foreground text-center px-4">
                {mode === "register"
                  ? "Enregistrez votre visage pour sécuriser vos examens"
                  : "Vérifiez votre identité avec la reconnaissance faciale"}
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="camera"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="relative w-full h-full"
            >
              <video
                ref={videoRef}
                className="absolute inset-0 w-full h-full object-cover mirror"
                playsInline
                muted
                style={{ transform: "scaleX(-1)" }}
              />
              <canvas
                ref={canvasRef}
                className="absolute inset-0 w-full h-full object-cover"
                style={{ transform: "scaleX(-1)" }}
              />
              
              {/* Face Guide */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className={`w-48 h-56 border-4 border-dashed rounded-[50%] transition-colors duration-300 ${
                  faceDetected ? "border-accent" : "border-primary/50"
                }`} />
              </div>
              
              {/* Status Indicator */}
              <div className="absolute bottom-4 left-4 right-4">
                <div className={`px-4 py-2 rounded-lg backdrop-blur-sm flex items-center gap-2 ${
                  faceDetected 
                    ? "bg-accent/20 text-accent" 
                    : "bg-warning/20 text-warning"
                }`}>
                  {faceDetected ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span className="text-sm font-medium">Visage détecté</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-4 h-4" />
                      <span className="text-sm font-medium">Positionnez votre visage</span>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        
        {/* Loading Overlay */}
        {isLoading && (
          <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        )}
        
        {/* Success Overlay */}
        {(status === "captured" || status === "verified") && mode === "register" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 bg-accent/20 backdrop-blur-sm flex items-center justify-center"
          >
            <div className="text-center">
              <CheckCircle2 className="w-16 h-16 text-accent mx-auto mb-4" />
              <p className="text-accent font-semibold">Capture réussie !</p>
            </div>
          </motion.div>
        )}
        
        {/* Verified Overlay */}
        {status === "verified" && mode === "verify" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 bg-accent/20 backdrop-blur-sm flex items-center justify-center"
          >
            <div className="text-center">
              <Shield className="w-16 h-16 text-accent mx-auto mb-4" />
              <p className="text-accent font-semibold">Identité vérifiée !</p>
            </div>
          </motion.div>
        )}
        
        {/* Failed Overlay */}
        {status === "failed" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 bg-destructive/20 backdrop-blur-sm flex items-center justify-center"
          >
            <div className="text-center">
              <AlertCircle className="w-16 h-16 text-destructive mx-auto mb-4" />
              <p className="text-destructive font-semibold">Vérification échouée</p>
            </div>
          </motion.div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3">
        {status === "idle" && (
          <Button onClick={handleStartCapture} disabled={isLoading} variant="hero">
            {isLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <Camera className="w-5 h-5 mr-2" />
                Démarrer la caméra
              </>
            )}
          </Button>
        )}
        
        {status === "detecting" && (
          <Button
            onClick={handleCapture}
            disabled={!faceDetected}
            variant="hero"
          >
            <Camera className="w-5 h-5 mr-2" />
            {mode === "register" ? "Capturer" : "Vérifier"}
          </Button>
        )}
        
        {status === "captured" && mode === "register" && (
          <>
            <Button variant="outline" onClick={handleRetry}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Reprendre
            </Button>
            <Button variant="hero" onClick={handleSaveDescriptor} disabled={isSaving}>
              {isSaving ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <CheckCircle2 className="w-5 h-5 mr-2" />
                  Enregistrer
                </>
              )}
            </Button>
          </>
        )}
        
        {status === "failed" && (
          <Button onClick={handleRetry} variant="hero">
            <RefreshCw className="w-4 h-4 mr-2" />
            Réessayer
          </Button>
        )}
      </div>
    </div>
  );
};
