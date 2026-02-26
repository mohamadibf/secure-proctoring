-- ⚠️ SCRIPT DE RÉINITIALISATION COMPLÈTE DE LA BASE DE DONNÉES ⚠️
-- 
-- Ce script supprime TOUTES les données de la base de données
-- et réinitialise le système à zéro.
--
-- ⚠️ ATTENTION : Cette opération est IRRÉVERSIBLE !
-- ⚠️ Assurez-vous de sauvegarder vos données avant d'exécuter ce script.
--
-- Utilisation :
-- 1. Ouvrir le SQL Editor de Supabase Dashboard
-- 2. Copier-coller l'intégralité de ce fichier
-- 3. Exécuter
--
-- Date: 2026-02-25
-- Version: 1.0.0

BEGIN;

-- ============================================================
-- ÉTAPE 1 : Désactiver temporairement RLS
-- ============================================================
DO $$
BEGIN
    ALTER TABLE IF EXISTS public.proctoring_events DISABLE ROW LEVEL SECURITY;
    ALTER TABLE IF EXISTS public.student_answers DISABLE ROW LEVEL SECURITY;
    ALTER TABLE IF EXISTS public.submissions DISABLE ROW LEVEL SECURITY;
    ALTER TABLE IF EXISTS public.answers DISABLE ROW LEVEL SECURITY;
    ALTER TABLE IF EXISTS public.questions DISABLE ROW LEVEL SECURITY;
    ALTER TABLE IF EXISTS public.assignments DISABLE ROW LEVEL SECURITY;
    ALTER TABLE IF EXISTS public.notifications DISABLE ROW LEVEL SECURITY;
    ALTER TABLE IF EXISTS public.course_enrollments DISABLE ROW LEVEL SECURITY;
    ALTER TABLE IF EXISTS public.courses DISABLE ROW LEVEL SECURITY;
    ALTER TABLE IF EXISTS public.user_roles DISABLE ROW LEVEL SECURITY;
    ALTER TABLE IF EXISTS public.profiles DISABLE ROW LEVEL SECURITY;
    
    RAISE NOTICE '✓ RLS désactivé temporairement';
END $$;

-- ============================================================
-- ÉTAPE 2 : Supprimer toutes les données (ordre des dépendances)
-- ============================================================
DO $$
BEGIN
    -- Supprimer les données des tables enfants en premier
    TRUNCATE TABLE IF EXISTS public.proctoring_events CASCADE;
    RAISE NOTICE '✓ Table proctoring_events vidée';
    
    TRUNCATE TABLE IF EXISTS public.student_answers CASCADE;
    RAISE NOTICE '✓ Table student_answers vidée';
    
    TRUNCATE TABLE IF EXISTS public.submissions CASCADE;
    RAISE NOTICE '✓ Table submissions vidée';
    
    TRUNCATE TABLE IF EXISTS public.answers CASCADE;
    RAISE NOTICE '✓ Table answers vidée';
    
    TRUNCATE TABLE IF EXISTS public.questions CASCADE;
    RAISE NOTICE '✓ Table questions vidée';
    
    TRUNCATE TABLE IF EXISTS public.assignments CASCADE;
    RAISE NOTICE '✓ Table assignments vidée';
    
    TRUNCATE TABLE IF EXISTS public.notifications CASCADE;
    RAISE NOTICE '✓ Table notifications vidée';
    
    TRUNCATE TABLE IF EXISTS public.course_enrollments CASCADE;
    RAISE NOTICE '✓ Table course_enrollments vidée';
    
    TRUNCATE TABLE IF EXISTS public.courses CASCADE;
    RAISE NOTICE '✓ Table courses vidée';
    
    TRUNCATE TABLE IF EXISTS public.user_roles CASCADE;
    RAISE NOTICE '✓ Table user_roles vidée';
    
    TRUNCATE TABLE IF EXISTS public.profiles CASCADE;
    RAISE NOTICE '✓ Table profiles vidée';
END $$;

-- ============================================================
-- ÉTAPE 3 : Supprimer les utilisateurs authentifiés
-- ============================================================
DO $$
DECLARE
    user_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO user_count FROM auth.users;
    DELETE FROM auth.users;
    RAISE NOTICE '✓ % utilisateur(s) supprimé(s) de auth.users', user_count;
END $$;

-- ============================================================
-- ÉTAPE 4 : Réactiver RLS
-- ============================================================
DO $$
BEGIN
    ALTER TABLE public.proctoring_events ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.student_answers ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.answers ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.course_enrollments ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
    
    RAISE NOTICE '✓ RLS réactivé';
END $$;

-- ============================================================
-- ÉTAPE 5 : Vérification finale
-- ============================================================
DO $$
DECLARE
    total_users INTEGER;
    total_profiles INTEGER;
    total_roles INTEGER;
    total_courses INTEGER;
    total_enrollments INTEGER;
BEGIN
    SELECT COUNT(*) INTO total_users FROM auth.users;
    SELECT COUNT(*) INTO total_profiles FROM public.profiles;
    SELECT COUNT(*) INTO total_roles FROM public.user_roles;
    SELECT COUNT(*) INTO total_courses FROM public.courses;
    SELECT COUNT(*) INTO total_enrollments FROM public.course_enrollments;
    
    RAISE NOTICE '';
    RAISE NOTICE '========================================';
    RAISE NOTICE '   RÉINITIALISATION TERMINÉE AVEC SUCCÈS';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Statistiques :';
    RAISE NOTICE '  - Utilisateurs : %', total_users;
    RAISE NOTICE '  - Profils : %', total_profiles;
    RAISE NOTICE '  - Rôles : %', total_roles;
    RAISE NOTICE '  - Cours : %', total_courses;
    RAISE NOTICE '  - Inscriptions : %', total_enrollments;
    RAISE NOTICE '';
    RAISE NOTICE 'Prochaines étapes :';
    RAISE NOTICE '  1. Créer un nouveau compte via /auth';
    RAISE NOTICE '  2. Promouvoir ce compte en admin';
    RAISE NOTICE '  3. Tester l''accès au dashboard admin';
    RAISE NOTICE '========================================';
END $$;

COMMIT;

-- ============================================================
-- Résultat final
-- ============================================================
SELECT 
    '✅ Base de données réinitialisée avec succès !' as status,
    'La structure a été conservée, toutes les données ont été supprimées.' as message,
    NOW() as timestamp;
