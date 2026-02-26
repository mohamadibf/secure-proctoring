#!/bin/bash

# 🔄 Script de réinitialisation de la base de données
# Utilisation : ./reset-db.sh

set -e  # Arrêter en cas d'erreur

# Couleurs pour l'affichage
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo ""
echo -e "${RED}⚠️  ATTENTION : RÉINITIALISATION DE LA BASE DE DONNÉES${NC}"
echo ""
echo -e "Cette opération va ${RED}SUPPRIMER TOUTES LES DONNÉES${NC} :"
echo "  - Tous les utilisateurs"
echo "  - Tous les cours"
echo "  - Tous les examens"
echo "  - Toutes les soumissions"
echo "  - Toutes les notifications"
echo ""
echo -e "${YELLOW}Cette action est IRRÉVERSIBLE !${NC}"
echo ""

# Demander confirmation
read -p "Êtes-vous sûr de vouloir continuer ? (tapez 'OUI' en majuscules) : " confirmation

if [ "$confirmation" != "OUI" ]; then
    echo ""
    echo -e "${GREEN}✅ Opération annulée. Aucune modification effectuée.${NC}"
    echo ""
    exit 0
fi

echo ""
echo -e "${BLUE}🔄 Réinitialisation en cours...${NC}"
echo ""

# Vérifier si Supabase CLI est installé
if ! command -v supabase &> /dev/null; then
    echo -e "${RED}❌ Erreur : Supabase CLI n'est pas installé.${NC}"
    echo ""
    echo "Pour l'installer :"
    echo "  brew install supabase/tap/supabase     # macOS"
    echo "  scoop install supabase                 # Windows"
    echo ""
    exit 1
fi

# Exécuter la réinitialisation
supabase db reset

# Vérifier le résultat
if [ $? -eq 0 ]; then
    echo ""
    echo -e "${GREEN}========================================${NC}"
    echo -e "${GREEN}✅ RÉINITIALISATION TERMINÉE AVEC SUCCÈS${NC}"
    echo -e "${GREEN}========================================${NC}"
    echo ""
    echo "Prochaines étapes :"
    echo "  1. Lancer l'application : npm run dev"
    echo "  2. Créer un compte via /auth"
    echo "  3. Promouvoir en admin :"
    echo ""
    echo -e "${BLUE}     INSERT INTO user_roles (user_id, role)${NC}"
    echo -e "${BLUE}     SELECT id, 'admin'${NC}"
    echo -e "${BLUE}     FROM auth.users${NC}"
    echo -e "${BLUE}     WHERE email = 'votre@email.com';${NC}"
    echo ""
    echo "  4. Tester l'accès au dashboard admin"
    echo ""
    echo -e "${GREEN}========================================${NC}"
    echo ""
else
    echo ""
    echo -e "${RED}❌ ERREUR lors de la réinitialisation${NC}"
    echo ""
    echo "Causes possibles :"
    echo "  - Supabase n'est pas démarré (supabase start)"
    echo "  - Problème de connexion à la base de données"
    echo "  - Migrations corrompues"
    echo ""
    echo "Pour plus d'aide, consultez : GUIDE_REINITIALISATION.md"
    echo ""
    exit 1
fi
