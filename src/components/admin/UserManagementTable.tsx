import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import CreateUserDialog from "@/components/admin/CreateUserDialog";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  MoreHorizontal,
  Search,
  Shield,
  GraduationCap,
  BookOpen,
  Loader2,
  CheckCircle2,
  XCircle,
  Trash2,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";

type AppRole = "admin" | "professor" | "student";

interface UserData {
  id: string;
  user_id: string;
  email: string;
  first_name: string;
  last_name: string;
  face_registered_at: string | null;
  registered_at: string;
  roles: AppRole[];
  enrolled_courses_count: number;
  created_courses_count: number;
  submissions_count: number;
}

interface UserManagementTableProps {
  onUserUpdate?: () => void;
}

const UserManagementTable = ({ onUserUpdate }: UserManagementTableProps) => {
  const [users, setUsers] = useState<UserData[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<UserData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedUser, setSelectedUser] = useState<UserData | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const { toast } = useToast();

  // Charger tous les utilisateurs
  const loadUsers = async () => {
    try {
      setIsLoading(true);

      // Appeler la fonction RPC pour obtenir tous les utilisateurs
      // @ts-ignore - RPC function not yet in generated types
      const { data, error } = await supabase.rpc("get_all_users_for_admin");

      if (error) throw error;

      // @ts-ignore - Types will be correct after regenerating Supabase types
      setUsers((data as unknown as UserData[]) || []);
      // @ts-ignore - Types will be correct after regenerating Supabase types
      setFilteredUsers((data as unknown as UserData[]) || []);
    } catch (error: any) {
      console.error("Error loading users:", error);
      toast({
        title: "Erreur de chargement",
        description: error.message || "Impossible de charger les utilisateurs",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  // Filtrer les utilisateurs par recherche
  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredUsers(users);
      return;
    }

    const term = searchTerm.toLowerCase();
    const filtered = users.filter(
      (user) =>
        user.email.toLowerCase().includes(term) ||
        user.first_name.toLowerCase().includes(term) ||
        user.last_name.toLowerCase().includes(term),
    );
    setFilteredUsers(filtered);
  }, [searchTerm, users]);

  // Ajouter un rôle à un utilisateur
  const handleAddRole = async (userId: string, role: AppRole) => {
    try {
      // @ts-ignore - RPC function not yet in generated types
      const { error } = await supabase.rpc("admin_update_user_role", {
        target_user_id: userId,
        new_role: role,
        add_role: true,
      });

      if (error) throw error;

      toast({
        title: "Rôle ajouté",
        description: `Le rôle ${role} a été ajouté avec succès`,
      });

      await loadUsers();
      onUserUpdate?.();
    } catch (error: any) {
      console.error("Error adding role:", error);
      toast({
        title: "Erreur",
        description: error.message || "Impossible d'ajouter le rôle",
        variant: "destructive",
      });
    }
  };

  // Retirer un rôle d'un utilisateur
  const handleRemoveRole = async (userId: string, role: AppRole) => {
    try {
      // @ts-ignore - RPC function not yet in generated types
      const { error } = await supabase.rpc("admin_update_user_role", {
        target_user_id: userId,
        new_role: role,
        add_role: false,
      });

      if (error) throw error;

      toast({
        title: "Rôle retiré",
        description: `Le rôle ${role} a été retiré avec succès`,
      });

      await loadUsers();
      onUserUpdate?.();
    } catch (error: any) {
      console.error("Error removing role:", error);
      toast({
        title: "Erreur",
        description: error.message || "Impossible de retirer le rôle",
        variant: "destructive",
      });
    }
  };

  // Supprimer un utilisateur
  const handleDeleteUser = async () => {
    if (!selectedUser) return;

    try {
      setIsDeleting(true);
      // @ts-ignore - RPC function not yet in generated types

      const { error } = await supabase.rpc("admin_delete_user_account", {
        target_user_id: selectedUser.user_id,
      });

      if (error) throw error;

      toast({
        title: "Utilisateur supprimé",
        description: "L'utilisateur a été supprimé avec succès",
      });

      setShowDeleteDialog(false);
      setSelectedUser(null);
      await loadUsers();
      onUserUpdate?.();
    } catch (error: any) {
      console.error("Error deleting user:", error);
      toast({
        title: "Erreur",
        description: error.message || "Impossible de supprimer l'utilisateur",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const getRoleBadgeColor = (role: AppRole) => {
    switch (role) {
      case "admin":
        return "bg-red-100 text-red-800 hover:bg-red-200";
      case "professor":
        return "bg-blue-100 text-blue-800 hover:bg-blue-200";
      case "student":
        return "bg-green-100 text-green-800 hover:bg-green-200";
      default:
        return "bg-gray-100 text-gray-800 hover:bg-gray-200";
    }
  };

  const getRoleIcon = (role: AppRole) => {
    switch (role) {
      case "admin":
        return <Shield className="h-3 w-3 mr-1" />;
      case "professor":
        return <GraduationCap className="h-3 w-3 mr-1" />;
      case "student":
        return <BookOpen className="h-3 w-3 mr-1" />;
    }
  };

  const getRoleLabel = (role: AppRole) => {
    switch (role) {
      case "admin":
        return "Admin";
      case "professor":
        return "Enseignant";
      case "student":
        return "Étudiant";
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Barre de recherche */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher par nom ou email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button onClick={loadUsers} variant="outline">
          Actualiser
        </Button>
        <CreateUserDialog onUserCreated={loadUsers} />
      </div>

      {/* Tableau des utilisateurs */}
      <div className="rounded-md border">
        <Table>
          <TableCaption>
            {filteredUsers.length} utilisateur(s) trouvé(s)
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Utilisateur</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Rôles</TableHead>
              <TableHead className="text-center">Biométrie</TableHead>
              <TableHead className="text-center">Cours</TableHead>
              <TableHead className="text-center">Examens</TableHead>
              <TableHead>Inscription</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredUsers.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center text-muted-foreground"
                >
                  Aucun utilisateur trouvé
                </TableCell>
              </TableRow>
            ) : (
              filteredUsers.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">
                    {user.first_name} {user.last_name}
                  </TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {user.roles && user.roles.length > 0 ? (
                        user.roles.map((role) => (
                          <Badge
                            key={role}
                            variant="secondary"
                            className={getRoleBadgeColor(role)}
                          >
                            <span className="flex items-center">
                              {getRoleIcon(role)}
                              {getRoleLabel(role)}
                            </span>
                          </Badge>
                        ))
                      ) : (
                        <span className="text-sm text-muted-foreground">
                          Aucun rôle
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    {user.face_registered_at ? (
                      <CheckCircle2 className="h-4 w-4 text-green-600 mx-auto" />
                    ) : (
                      <XCircle className="h-4 w-4 text-gray-400 mx-auto" />
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    {user.enrolled_courses_count > 0 && (
                      <Badge variant="outline">
                        {user.enrolled_courses_count}
                      </Badge>
                    )}
                    {user.created_courses_count > 0 && (
                      <Badge variant="outline" className="ml-1">
                        +{user.created_courses_count} créé(s)
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    {user.submissions_count > 0 && (
                      <Badge variant="outline">{user.submissions_count}</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDistanceToNow(new Date(user.registered_at), {
                      addSuffix: true,
                      locale: fr,
                    })}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuSeparator />

                        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                          Ajouter un rôle
                        </DropdownMenuLabel>
                        {!user.roles?.includes("admin") && (
                          <DropdownMenuItem
                            onClick={() => handleAddRole(user.user_id, "admin")}
                          >
                            <Shield className="h-4 w-4 mr-2" />
                            Admin
                          </DropdownMenuItem>
                        )}
                        {!user.roles?.includes("professor") && (
                          <DropdownMenuItem
                            onClick={() =>
                              handleAddRole(user.user_id, "professor")
                            }
                          >
                            <GraduationCap className="h-4 w-4 mr-2" />
                            Enseignant
                          </DropdownMenuItem>
                        )}
                        {!user.roles?.includes("student") && (
                          <DropdownMenuItem
                            onClick={() =>
                              handleAddRole(user.user_id, "student")
                            }
                          >
                            <BookOpen className="h-4 w-4 mr-2" />
                            Étudiant
                          </DropdownMenuItem>
                        )}

                        {user.roles && user.roles.length > 0 && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                              Retirer un rôle
                            </DropdownMenuLabel>
                            {user.roles.map((role) => (
                              <DropdownMenuItem
                                key={`remove-${role}`}
                                onClick={() =>
                                  handleRemoveRole(user.user_id, role)
                                }
                              >
                                {getRoleIcon(role)}
                                Retirer {getRoleLabel(role)}
                              </DropdownMenuItem>
                            ))}
                          </>
                        )}

                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => {
                            setSelectedUser(user);
                            setShowDeleteDialog(true);
                          }}
                          className="text-red-600"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Supprimer l'utilisateur
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Dialog de confirmation de suppression */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer l'utilisateur{" "}
              <strong>
                {selectedUser?.first_name} {selectedUser?.last_name}
              </strong>{" "}
              ({selectedUser?.email}) ?
              <br />
              <br />
              Cette action est irréversible et supprimera toutes les données
              associées à cet utilisateur.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteUser}
              disabled={isDeleting}
              className="bg-red-600 hover:bg-red-700"
            >
              {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default UserManagementTable;
