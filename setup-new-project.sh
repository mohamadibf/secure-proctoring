#!/bin/bash

# 📋 Script d'installation pour nouveau projet Supabase
# Ce script vous guide dans la configuration d'un nouveau projet

set -e

# Couleurs
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo ""
echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}   CONFIGURATION NOUVEAU PROJET SUPABASE${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Vérifier si Supabase CLI est installé
if ! command -v supabase &> /dev/null; then
    echo -e "${RED}❌ Supabase CLI n'est pas installé.${NC}"
    echo ""
    echo "Pour l'installer :"
    echo "  brew install supabase/tap/supabase     # macOS"
    echo "  scoop install supabase                 # Windows"
    echo "  npm install -g supabase                # Via npm"
    echo ""
    exit 1
fi

echo -e "${GREEN}✓ Supabase CLI détecté${NC}"
echo ""

# Demander le project ref
echo -e "${YELLOW}Étape 1/4 : Liaison au projet Supabase${NC}"
echo ""
echo "Où trouver votre Project Reference ID :"
echo "  1. Ouvrir https://app.supabase.com"
echo "  2. Sélectionner votre projet"
echo "  3. L'ID est dans l'URL : app.supabase.com/project/VOTRE-ID"
echo "  4. Ou dans Settings → General → Reference ID"
echo ""
read -p "Entrez votre Project Reference ID : " project_ref

if [ -z "$project_ref" ]; then
    echo -e "${RED}❌ Project Reference ID requis${NC}"
    exit 1
fi

# Lier le projet
echo ""
echo "Liaison au projet en cours..."
supabase link --project-ref "$project_ref"

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Échec de la liaison au projet${NC}"
    echo ""
    echo "Vérifiez que :"
    echo "  - Vous êtes connecté : supabase login"
    echo "  - Le Project Reference ID est correct"
    echo "  - Vous avez les permissions sur le projet"
    echo ""
    exit 1
fi

echo -e "${GREEN}✓ Projet lié avec succès${NC}"
echo ""

# Appliquer les migrations
echo -e "${YELLOW}Étape 2/4 : Application des migrations${NC}"
echo ""
echo "Les migrations vont créer :"
echo "  - Toutes les tables (profiles, courses, assignments, etc.)"
echo "  - Les fonctions PostgreSQL"
echo "  - Les triggers automatiques"
echo "  - Les policies Row Level Security"
echo ""
read -p "Appliquer toutes les migrations maintenant ? (O/n) : " apply_migrations

if [ "$apply_migrations" != "n" ] && [ "$apply_migrations" != "N" ]; then
    echo ""
    echo "Application des migrations..."
    supabase db push
    
    if [ $? -eq 0 ]; then
        echo ""
        echo -e "${GREEN}✓ Migrations appliquées avec succès${NC}"
        echo ""
    else
        echo ""
        echo -e "${RED}❌ Erreur lors de l'application des migrations${NC}"
        echo ""
        echo "Solutions possibles :"
        echo "  - Vérifier les fichiers de migration dans supabase/migrations/"
        echo "  - Consulter les logs d'erreur ci-dessus"
        echo "  - Appliquer manuellement via le SQL Editor"
        echo ""
        exit 1
    fi
else
    echo ""
    echo -e "${YELLOW}⚠ Migrations non appliquées${NC}"
    echo "Vous devrez les appliquer manuellement via :"
    echo "  - supabase db push"
    echo "  - Ou via le SQL Editor du Dashboard Supabase"
    echo ""
fi

# Configuration Resend
echo -e "${YELLOW}Étape 3/4 : Configuration de l'envoi d'emails${NC}"
echo ""
echo "Pour envoyer des emails de bienvenue, vous avez besoin de Resend :"
echo "  1. Créer un compte sur https://resend.com (gratuit)"
echo "  2. Obtenir une clé API (format : re_...)"
echo "  3. L'ajouter dans Supabase Dashboard :"
echo "     → Settings → Edge Functions → Secrets"
echo "     → Name: RESEND_API_KEY"
echo "     → Value: votre_clé"
echo ""
read -p "Avez-vous configuré Resend ? (o/N) : " resend_configured

if [ "$resend_configured" = "o" ] || [ "$resend_configured" = "O" ]; then
    echo ""
    echo -e "${GREEN}✓ Resend configuré${NC}"
    echo ""
    
    # Déployer l'edge function
    echo "Déploiement de l'Edge Function d'envoi d'emails..."
    supabase functions deploy send-enrollment-email
    
    if [ $? -eq 0 ]; then
        echo ""
        echo -e "${GREEN}✓ Edge Function déployée${NC}"
        echo ""
    else
        echo ""
        echo -e "${RED}⚠ Échec du déploiement de l'Edge Function${NC}"
        echo "Vous pourrez le faire plus tard avec :"
        echo "  supabase functions deploy send-enrollment-email"
        echo ""
    fi
else
    echo ""
    echo -e "${YELLOW}⚠ Resend non configuré${NC}"
    echo "Les emails ne seront pas envoyés pour l'instant."
    echo "Vous pourrez configurer Resend plus tard."
    echo ""
fi

# Créer .env.local
echo -e "${YELLOW}Étape 4/4 : Configuration des variables d'environnement${NC}"
echo ""

# Récupérer les infos du projet
echo "Récupération des informations du projet..."
project_url=$(supabase status 2>/dev/null | grep "API URL" | awk '{print $3}' || echo "")

if [ -z "$project_url" ]; then
    # Alternative : demander manuellement
    echo ""
    echo "Impossible de récupérer automatiquement l'URL du projet."
    echo ""
    echo "Où trouver ces informations :"
    echo "  1. Dashboard Supabase → Settings → API"
    echo "  2. Project URL (format : https://xxx.supabase.co)"
    echo "  3. anon public key (format : eyJ...)"
    echo ""
    read -p "Project URL : " project_url
    read -p "Anon Key : " anon_key
fi

if [ ! -f ".env.local" ]; then
    echo ""
    echo "Création du fichier .env.local..."
    cat > .env.local << EOF
# Configuration Supabase
VITE_SUPABASE_URL=$project_url
VITE_SUPABASE_ANON_KEY=$anon_key
EOF
    echo -e "${GREEN}✓ Fichier .env.local créé${NC}"
    echo ""
else
    echo ""
    echo -e "${YELLOW}⚠ Le fichier .env.local existe déjà${NC}"
    echo "Vérifiez qu'il contient les bonnes valeurs."
    echo ""
fi

# Résumé final
echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}   CONFIGURATION TERMINÉE${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "Prochaines étapes :"
echo ""
echo "1. Lancer l'application :"
echo -e "   ${BLUE}npm run dev${NC}"
echo ""
echo "2. Créer votre premier compte :"
echo "   → Aller sur http://localhost:5173/auth"
echo "   → Cliquer sur 'Sign Up'"
echo "   → Remplir le formulaire"
echo ""
echo "3. Promouvoir en administrateur (SQL Editor) :"
echo -e "   ${BLUE}INSERT INTO user_roles (user_id, role)${NC}"
echo -e "   ${BLUE}SELECT id, 'admin'${NC}"
echo -e "   ${BLUE}FROM auth.users${NC}"
echo -e "   ${BLUE}WHERE email = 'votre@email.com';${NC}"
echo ""
echo "4. Tester l'accès admin :"
echo "   → /dashboard → Bouton 'Dashboard Admin'"
echo ""
echo "Documentation complète : NOUVEAU_PROJET_SUPABASE.md"
echo ""
echo -e "${GREEN}========================================${NC}"
echo ""
