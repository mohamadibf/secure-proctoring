import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FaceCapture } from "@/components/biometric/FaceCapture";

interface BiometricSetupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export const BiometricSetupDialog = ({
  open,
  onOpenChange,
  onSuccess,
}: BiometricSetupDialogProps) => {
  const handleSuccess = () => {
    onSuccess?.();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">
            Configuration de la reconnaissance faciale
          </DialogTitle>
          <DialogDescription>
            Enregistrez votre visage pour sécuriser vos examens. Cette étape est
            nécessaire pour passer des examens surveillés.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4">
          <FaceCapture mode="register" onSuccess={handleSuccess} />
        </div>
      </DialogContent>
    </Dialog>
  );
};
