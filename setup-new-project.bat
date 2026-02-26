@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

REM 📋 Script d'installation pour nouveau projet Supabase (Windows)
REM Ce script vous guide dans la configuration d'un nouveau projet

echo.
echo ========================================
echo    CONFIGURATION NOUVEAU PROJET SUPABASE
echo ========================================
echo.

REM Vérifier si Supabase CLI est installé
where supabase >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Supabase CLI n'est pas installé.
    echo.
    echo Pour l'installer :
    echo   scoop install supabase               # Via scoop
    echo   npm install -g supabase              # Via npm
    echo.
    pause
    exit /b 1
)

echo ✓ Supabase CLI détecté
echo.

REM Demander le project ref
echo Étape 1/4 : Liaison au projet Supabase
echo.
echo Où trouver votre Project Reference ID :
echo   1. Ouvrir https://app.supabase.com
echo   2. Sélectionner votre projet
echo   3. L'ID est dans l'URL : app.supabase.com/project/VOTRE-ID
echo   4. Ou dans Settings → General → Reference ID
echo.
set /p project_ref="Entrez votre Project Reference ID : "

if "!project_ref!"=="" (
    echo ❌ Project Reference ID requis
    pause
    exit /b 1
)

REM Lier le projet
echo.
echo Liaison au projet en cours...
supabase link --project-ref "%project_ref%"

if %errorlevel% neq 0 (
    echo ❌ Échec de la liaison au projet
    echo.
    echo Vérifiez que :
    echo   - Vous êtes connecté : supabase login
    echo   - Le Project Reference ID est correct
    echo   - Vous avez les permissions sur le projet
    echo.
    pause
    exit /b 1
)

echo ✓ Projet lié avec succès
echo.

REM Appliquer les migrations
echo Étape 2/4 : Application des migrations
echo.
echo Les migrations vont créer :
echo   - Toutes les tables (profiles, courses, assignments, etc.)
echo   - Les fonctions PostgreSQL
echo   - Les triggers automatiques
echo   - Les policies Row Level Security
echo.
set /p apply_migrations="Appliquer toutes les migrations maintenant ? (O/n) : "

if /i not "!apply_migrations!"=="n" (
    echo.
    echo Application des migrations...
    supabase db push
    
    if !errorlevel! equ 0 (
        echo.
        echo ✓ Migrations appliquées avec succès
        echo.
    ) else (
        echo.
        echo ❌ Erreur lors de l'application des migrations
        echo.
        echo Solutions possibles :
        echo   - Vérifier les fichiers de migration dans supabase/migrations/
        echo   - Consulter les logs d'erreur ci-dessus
        echo   - Appliquer manuellement via le SQL Editor
        echo.
        pause
        exit /b 1
    )
) else (
    echo.
    echo ⚠ Migrations non appliquées
    echo Vous devrez les appliquer manuellement via :
    echo   - supabase db push
    echo   - Ou via le SQL Editor du Dashboard Supabase
    echo.
)

REM Configuration Resend
echo Étape 3/4 : Configuration de l'envoi d'emails
echo.
echo Pour envoyer des emails de bienvenue, vous avez besoin de Resend :
echo   1. Créer un compte sur https://resend.com (gratuit)
echo   2. Obtenir une clé API (format : re_...)
echo   3. L'ajouter dans Supabase Dashboard :
echo      → Settings → Edge Functions → Secrets
echo      → Name: RESEND_API_KEY
echo      → Value: votre_clé
echo.
set /p resend_configured="Avez-vous configuré Resend ? (o/N) : "

if /i "!resend_configured!"=="o" (
    echo.
    echo ✓ Resend configuré
    echo.
    
    REM Déployer l'edge function
    echo Déploiement de l'Edge Function d'envoi d'emails...
    supabase functions deploy send-enrollment-email
    
    if !errorlevel! equ 0 (
        echo.
        echo ✓ Edge Function déployée
        echo.
    ) else (
        echo.
        echo ⚠ Échec du déploiement de l'Edge Function
        echo Vous pourrez le faire plus tard avec :
        echo   supabase functions deploy send-enrollment-email
        echo.
    )
) else (
    echo.
    echo ⚠ Resend non configuré
    echo Les emails ne seront pas envoyés pour l'instant.
    echo Vous pourrez configurer Resend plus tard.
    echo.
)

REM Créer .env.local
echo Étape 4/4 : Configuration des variables d'environnement
echo.
echo Où trouver ces informations :
echo   1. Dashboard Supabase → Settings → API
echo   2. Project URL (format : https://xxx.supabase.co)
echo   3. anon public key (format : eyJ...)
echo.
set /p project_url="Project URL : "
set /p anon_key="Anon Key : "

if not exist ".env.local" (
    echo.
    echo Création du fichier .env.local...
    (
        echo # Configuration Supabase
        echo VITE_SUPABASE_URL=!project_url!
        echo VITE_SUPABASE_ANON_KEY=!anon_key!
    ) > .env.local
    echo ✓ Fichier .env.local créé
    echo.
) else (
    echo.
    echo ⚠ Le fichier .env.local existe déjà
    echo Vérifiez qu'il contient les bonnes valeurs.
    echo.
)

REM Résumé final
echo.
echo ========================================
echo    CONFIGURATION TERMINÉE
echo ========================================
echo.
echo Prochaines étapes :
echo.
echo 1. Lancer l'application :
echo    npm run dev
echo.
echo 2. Créer votre premier compte :
echo    → Aller sur http://localhost:5173/auth
echo    → Cliquer sur 'Sign Up'
echo    → Remplir le formulaire
echo.
echo 3. Promouvoir en administrateur (SQL Editor) :
echo    INSERT INTO user_roles (user_id, role)
echo    SELECT id, 'admin'
echo    FROM auth.users
echo    WHERE email = 'votre@email.com';
echo.
echo 4. Tester l'accès admin :
echo    → /dashboard → Bouton 'Dashboard Admin'
echo.
echo Documentation complète : NOUVEAU_PROJET_SUPABASE.md
echo.
echo ========================================
echo.
pause
