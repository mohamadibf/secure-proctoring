import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { UserPlus, Loader2 } from "lucide-react";

type AppRole = "admin" | "professor" | "student";

interface CreateUserDialogProps {
  onUserCreated?: () => void;
}

const CreateUserDialog = ({ onUserCreated }: CreateUserDialogProps) => {
  const [open, setOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<AppRole[]>(["student"]);
  const { toast } = useToast();

  const handleRoleToggle = (role: AppRole) => {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    );
  };

  const resetForm = () => {
    setEmail("");
    setPassword("");
    setFirstName("");
    setLastName("");
    setSelectedRoles(["student"]);
  };

  const handleCreateUser = async () => {
    // Validation
    if (!email || !password || !firstName || !lastName) {
      toast({
        title: "Champs requis",
        description: "Veuillez remplir tous les champs",
        variant: "destructive",
      });
      return;
    }

    if (password.length < 6) {
      toast({
        title: "Mot de passe trop court",
        description: "Le mot de passe doit contenir au moins 6 caractères",
        variant: "destructive",
      });
      return;
    }

    if (selectedRoles.length === 0) {
      toast({
        title: "Rôle requis",
        description: "Sélectionnez au moins un rôle",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsCreating(true);

      // Créer l'utilisateur via Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            first_name: firstName.trim(),
            last_name: lastName.trim(),
          },
          emailRedirectTo: `${window.location.origin}/dashboard`,
        },
      });

      if (authError) {
        // Gérer spécifiquement l'erreur de rate limit
        if (
          authError.message.includes("rate limit") ||
          authError.message.includes("Email rate limit exceeded")
        ) {
          throw new Error(
            "Limite d'envoi d'emails atteinte. Veuillez désactiver la confirmation email dans Supabase (Settings → Auth → Enable email confirmations) ou attendre quelques minutes.",
          );
        }
        throw authError;
      }
      if (!authData.user) throw new Error("Utilisateur non créé");

      // Attendre un peu pour que le trigger crée le profil
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // Ajouter les rôles sélectionnés
      for (const role of selectedRoles) {
        // @ts-ignore - RPC function not yet in generated types
        const { error: roleError } = await supabase.rpc(
          "admin_update_user_role",
          {
            target_user_id: authData.user.id,
            new_role: role,
            add_role: true,
          },
        );

        if (roleError) {
          console.error(`Error adding role ${role}:`, roleError);
        }
      }

      toast({
        title: "Utilisateur créé",
        description: `${firstName} ${lastName} a été créé avec succès`,
      });

      resetForm();
      setOpen(false);
      onUserCreated?.();
    } catch (error: any) {
      console.error("Error creating user:", error);
      toast({
        title: "Erreur de création",
        description: error.message || "Impossible de créer l'utilisateur",
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus className="h-4 w-4 mr-2" />
          Créer un utilisateur
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Créer un nouvel utilisateur</DialogTitle>
          <DialogDescription>
            Remplissez les informations pour créer un compte utilisateur
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          {/* Email */}
          <div className="grid gap-2">
            <Label htmlFor="email">Email *</Label>
            <Input
              id="email"
              type="email"
              placeholder="utilisateur@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="off"
            />
          </div>

          {/* Mot de passe */}
          <div className="grid gap-2">
            <Label htmlFor="password">Mot de passe *</Label>
            <Input
              id="password"
              type="password"
              placeholder="Minimum 6 caractères"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
          </div>

          {/* Prénom */}
          <div className="grid gap-2">
            <Label htmlFor="firstName">Prénom *</Label>
            <Input
              id="firstName"
              type="text"
              placeholder="Jean"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              autoComplete="off"
            />
          </div>

          {/* Nom */}
          <div className="grid gap-2">
            <Label htmlFor="lastName">Nom *</Label>
            <Input
              id="lastName"
              type="text"
              placeholder="Dupont"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              autoComplete="off"
            />
          </div>

          {/* Rôles */}
          <div className="grid gap-2">
            <Label>Rôles *</Label>
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="role-student"
                  checked={selectedRoles.includes("student")}
                  onCheckedChange={() => handleRoleToggle("student")}
                />
                <label
                  htmlFor="role-student"
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  Étudiant
                </label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="role-professor"
                  checked={selectedRoles.includes("professor")}
                  onCheckedChange={() => handleRoleToggle("professor")}
                />
                <label
                  htmlFor="role-professor"
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  Enseignant
                </label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="role-admin"
                  checked={selectedRoles.includes("admin")}
                  onCheckedChange={() => handleRoleToggle("admin")}
                />
                <label
                  htmlFor="role-admin"
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  Administrateur
                </label>
              </div>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              resetForm();
              setOpen(false);
            }}
            disabled={isCreating}
          >
            Annuler
          </Button>
          <Button onClick={handleCreateUser} disabled={isCreating}>
            {isCreating && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Créer l'utilisateur
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CreateUserDialog;
