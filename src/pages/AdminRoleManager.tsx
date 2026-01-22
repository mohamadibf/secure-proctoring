import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Shield, UserPlus, Search, Loader2 } from "lucide-react";

interface UserProfile {
  id: string;
  user_id: string;
  email: string;
  first_name: string;
  last_name: string;
}

interface UserRole {
  id: string;
  user_id: string;
  role: "admin" | "professor" | "student";
}

const AdminRoleManager = () => {
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [searchEmail, setSearchEmail] = useState("");
  const [foundUser, setFoundUser] = useState<UserProfile | null>(null);
  const [userRoles, setUserRoles] = useState<UserRole[]>([]);
  const [selectedRole, setSelectedRole] = useState<"admin" | "professor" | "student">("professor");
  const [isSearching, setIsSearching] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    const checkAdmin = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        navigate("/auth");
        return;
      }

      // Check if user is admin
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);

      const hasAdminRole = roles?.some(r => r.role === "admin");
      setIsAdmin(hasAdminRole || false);

      if (!hasAdminRole) {
        toast({
          title: "Accès refusé",
          description: "Vous devez être administrateur pour accéder à cette page.",
          variant: "destructive",
        });
        navigate("/dashboard");
        return;
      }

      setIsLoading(false);
    };

    checkAdmin();
  }, [navigate, toast]);

  const handleSearch = async () => {
    if (!searchEmail.trim()) return;

    setIsSearching(true);
    setFoundUser(null);
    setUserRoles([]);

    try {
      // Search for user by email
      const { data: profiles, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .ilike("email", `%${searchEmail}%`)
        .limit(1);

      if (profileError) throw profileError;

      if (profiles && profiles.length > 0) {
        const profile = profiles[0];
        setFoundUser(profile);

        // Get user's current roles
        const { data: roles } = await supabase
          .from("user_roles")
          .select("*")
          .eq("user_id", profile.user_id);

        setUserRoles(roles || []);
      } else {
        toast({
          title: "Utilisateur non trouvé",
          description: "Aucun utilisateur avec cet email.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Search error:", error);
      toast({
        title: "Erreur",
        description: "Impossible de rechercher l'utilisateur.",
        variant: "destructive",
      });
    } finally {
      setIsSearching(false);
    }
  };

  const handleAddRole = async () => {
    if (!foundUser) return;

    // Check if user already has this role
    if (userRoles.some(r => r.role === selectedRole)) {
      toast({
        title: "Rôle existant",
        description: `L'utilisateur a déjà le rôle "${selectedRole}".`,
        variant: "destructive",
      });
      return;
    }

    setIsUpdating(true);

    try {
      const { error } = await supabase
        .from("user_roles")
        .insert({
          user_id: foundUser.user_id,
          role: selectedRole,
        });

      if (error) throw error;

      // Refresh roles
      const { data: roles } = await supabase
        .from("user_roles")
        .select("*")
        .eq("user_id", foundUser.user_id);

      setUserRoles(roles || []);

      toast({
        title: "Rôle ajouté",
        description: `Le rôle "${selectedRole}" a été attribué à ${foundUser.first_name} ${foundUser.last_name}.`,
      });
    } catch (error) {
      console.error("Add role error:", error);
      toast({
        title: "Erreur",
        description: "Impossible d'ajouter le rôle.",
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleRemoveRole = async (roleId: string, roleName: string) => {
    setIsUpdating(true);

    try {
      const { error } = await supabase
        .from("user_roles")
        .delete()
        .eq("id", roleId);

      if (error) throw error;

      setUserRoles(prev => prev.filter(r => r.id !== roleId));

      toast({
        title: "Rôle supprimé",
        description: `Le rôle "${roleName}" a été retiré.`,
      });
    } catch (error) {
      console.error("Remove role error:", error);
      toast({
        title: "Erreur",
        description: "Impossible de supprimer le rôle.",
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-lg gradient-hero flex items-center justify-center">
            <Shield className="w-6 h-6 text-primary-foreground" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">
              Gestion des rôles
            </h1>
            <p className="text-muted-foreground">
              Attribuer des rôles aux utilisateurs
            </p>
          </div>
        </div>

        {/* Search Section */}
        <div className="bg-card rounded-2xl p-6 border border-border mb-6">
          <Label htmlFor="email" className="text-foreground">
            Rechercher un utilisateur par email
          </Label>
          <div className="flex gap-3 mt-2">
            <Input
              id="email"
              type="email"
              placeholder="email@exemple.com"
              value={searchEmail}
              onChange={(e) => setSearchEmail(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            />
            <Button onClick={handleSearch} disabled={isSearching}>
              {isSearching ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
            </Button>
          </div>
        </div>

        {/* User Found */}
        {foundUser && (
          <div className="bg-card rounded-2xl p-6 border border-border">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                <span className="text-lg font-semibold text-primary">
                  {foundUser.first_name?.[0]}{foundUser.last_name?.[0]}
                </span>
              </div>
              <div>
                <h3 className="font-semibold text-foreground">
                  {foundUser.first_name} {foundUser.last_name}
                </h3>
                <p className="text-sm text-muted-foreground">{foundUser.email}</p>
              </div>
            </div>

            {/* Current Roles */}
            <div className="mb-6">
              <Label className="text-foreground mb-2 block">Rôles actuels</Label>
              <div className="flex flex-wrap gap-2">
                {userRoles.length === 0 ? (
                  <span className="text-sm text-muted-foreground">Aucun rôle</span>
                ) : (
                  userRoles.map((role) => (
                    <div
                      key={role.id}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-sm"
                    >
                      <span className="capitalize">{role.role}</span>
                      <button
                        onClick={() => handleRemoveRole(role.id, role.role)}
                        className="hover:text-destructive transition-colors"
                        disabled={isUpdating}
                      >
                        ×
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Add Role */}
            <div className="flex gap-3">
              <Select
                value={selectedRole}
                onValueChange={(v) => setSelectedRole(v as "admin" | "professor" | "student")}
              >
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="student">Student</SelectItem>
                  <SelectItem value="professor">Professor</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={handleAddRole} disabled={isUpdating}>
                {isUpdating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <UserPlus className="w-4 h-4 mr-2" />
                    Ajouter le rôle
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminRoleManager;
