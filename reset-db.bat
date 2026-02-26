@echo off
REM Script de réinitialisation de la base de données pour Windows
REM Utilisation : reset-db.bat

echo.
echo ========================================
echo   REINITIALISATION DE LA BASE DE DONNEES
echo ========================================
echo.
color 0C
echo ATTENTION : Cette operation va SUPPRIMER TOUTES LES DONNEES :
color 07
echo   - Tous les utilisateurs
echo   - Tous les cours
echo   - Tous les examens
echo   - Toutes les soumissions
echo   - Toutes les notifications
echo.
color 0E
echo Cette action est IRREVERSIBLE !
color 07
echo.

REM Demander confirmation
set /p confirmation="Etes-vous sur de vouloir continuer ? (tapez OUI en majuscules) : "

if not "%confirmation%"=="OUI" (
    echo.
    color 0A
    echo Operation annulee. Aucune modification effectuee.
    color 07
    echo.
    pause
    exit /b 0
)

echo.
echo Reinitialisation en cours...
echo.

REM Vérifier si Supabase CLI est installé
where supabase >nul 2>&1
if errorlevel 1 (
    color 0C
    echo Erreur : Supabase CLI n'est pas installe.
    color 07
    echo.
    echo Pour l'installer :
    echo   scoop install supabase
    echo.
    echo Ou telecharger depuis : https://github.com/supabase/cli
    echo.
    pause
    exit /b 1
)

REM Exécuter la réinitialisation
supabase db reset

if errorlevel 0 (
    echo.
    color 0A
    echo ========================================
    echo   REINITIALISATION TERMINEE AVEC SUCCES
    echo ========================================
    color 07
    echo.
    echo Prochaines etapes :
    echo   1. Lancer l'application : npm run dev
    echo   2. Creer un compte via /auth
    echo   3. Promouvoir en admin :
    echo.
    color 0B
    echo      INSERT INTO user_roles (user_id, role^)
    echo      SELECT id, 'admin'
    echo      FROM auth.users
    echo      WHERE email = 'votre@email.com';
    color 07
    echo.
    echo   4. Tester l'acces au dashboard admin
    echo.
    echo ========================================
    echo.
) else (
    color 0C
    echo.
    echo ERREUR lors de la reinitialisation
    color 07
    echo.
    echo Causes possibles :
    echo   - Supabase n'est pas demarre (supabase start^)
    echo   - Probleme de connexion a la base de donnees
    echo   - Migrations corrompues
    echo.
    echo Pour plus d'aide, consultez : GUIDE_REINITIALISATION.md
    echo.
)

pause
