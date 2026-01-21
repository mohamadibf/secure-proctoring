import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FaceCapture } from "./FaceCapture";
import { Shield } from "lucide-react";

interface FaceVerificationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  storedDescriptor?: number[];
  onVerificationSuccess: () => void;
  onVerificationFailure?: () => void;
}

export const FaceVerificationDialog = ({
  open,
  onOpenChange,
  storedDescriptor,
  onVerificationSuccess,
  onVerificationFailure,
}: FaceVerificationDialogProps) => {
  const handleVerificationResult = (success: boolean) => {
    if (success) {
      setTimeout(() => {
        onOpenChange(false);
        onVerificationSuccess();
      }, 1500);
    } else {
      onVerificationFailure?.();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="text-center">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
            <Shield className="w-6 h-6 text-primary" />
          </div>
          <DialogTitle className="font-display text-xl">
            Vérification d'identité
          </DialogTitle>
          <DialogDescription>
            Regardez la caméra pour vérifier votre identité avant de commencer l'examen.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4">
          <FaceCapture
            mode="verify"
            storedDescriptor={storedDescriptor}
            onVerificationResult={handleVerificationResult}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
};
