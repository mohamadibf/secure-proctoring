import { useState, useEffect, useCallback } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type AppRole = "admin" | "professor" | "student";

interface UserProfile {
  id: string;
  user_id: string;
  email: string;
  first_name: string;
  last_name: string;
  face_descriptor: any;
  face_registered_at: string | null;
  created_at: string;
  updated_at: string;
}

interface UseAuthReturn {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  roles: AppRole[];
  isLoading: boolean;
  isAuthenticated: boolean;
  hasRole: (role: AppRole) => boolean;
  isAdmin: boolean;
  isProfessor: boolean;
  isStudent: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

/**
 * Hook personnalisé pour gérer l'authentification et les rôles utilisateur
 * Utilise Supabase Auth et le système RBAC
 */
export const useAuth = (): UseAuthReturn => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Charger le profil utilisateur
  const loadProfile = useCallback(async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", userId)
        .single();

      if (error) throw error;
      setProfile(data);
    } catch (error) {
      console.error("Error loading profile:", error);
      setProfile(null);
    }
  }, []);

  // Charger les rôles utilisateur
  const loadRoles = useCallback(async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId);

      if (error) throw error;
      setRoles(data?.map((r) => r.role as AppRole) || []);
    } catch (error) {
      console.error("Error loading roles:", error);
      setRoles([]);
    }
  }, []);

  // Rafraîchir le profil
  const refreshProfile = useCallback(async () => {
    if (user?.id) {
      await Promise.all([loadProfile(user.id), loadRoles(user.id)]);
    }
  }, [user?.id, loadProfile, loadRoles]);

  // Vérifier si l'utilisateur a un rôle spécifique
  const hasRole = useCallback(
    (role: AppRole): boolean => {
      return roles.includes(role);
    },
    [roles],
  );

  // Déconnexion
  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setProfile(null);
    setRoles([]);
  }, []);

  // Charger la session initiale
  useEffect(() => {
    const initAuth = async () => {
      try {
        const {
          data: { session: currentSession },
          error,
        } = await supabase.auth.getSession();

        if (error) throw error;

        setSession(currentSession);
        setUser(currentSession?.user ?? null);

        if (currentSession?.user) {
          await Promise.all([
            loadProfile(currentSession.user.id),
            loadRoles(currentSession.user.id),
          ]);
        }
      } catch (error) {
        console.error("Error initializing auth:", error);
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, [loadProfile, loadRoles]);

  // Écouter les changements d'authentification
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, currentSession) => {
      console.log("Auth state changed:", event);

      setSession(currentSession);
      setUser(currentSession?.user ?? null);

      if (currentSession?.user) {
        await Promise.all([
          loadProfile(currentSession.user.id),
          loadRoles(currentSession.user.id),
        ]);
      } else {
        setProfile(null);
        setRoles([]);
      }

      setIsLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [loadProfile, loadRoles]);

  return {
    user,
    session,
    profile,
    roles,
    isLoading,
    isAuthenticated: !!user,
    hasRole,
    isAdmin: hasRole("admin"),
    isProfessor: hasRole("professor"),
    isStudent: hasRole("student"),
    signOut,
    refreshProfile,
  };
};
