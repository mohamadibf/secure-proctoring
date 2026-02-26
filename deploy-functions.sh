#!/bin/bash

# Script de déploiement des Edge Functions pour Secure Proctoring Suite
# Ce script déploie toutes les fonctions Edge nécessaires au fonctionnement du système

set -e  # Arrêter le script en cas d'erreur

echo "🚀 Déploiement des Edge Functions pour Secure Proctoring Suite"
echo "=============================================================="
echo ""

# Vérifier que Supabase CLI est installé
if ! command -v supabase &> /dev/null; then
    echo "❌ Erreur: Supabase CLI n'est pas installé"
    echo "   Installez-le avec: npm install -g supabase"
    exit 1
fi

echo "✅ Supabase CLI détecté"
echo ""

# Vérifier la connexion au projet
echo "📡 Vérification de la connexion au projet Supabase..."
if ! supabase projects list &> /dev/null; then
    echo "❌ Erreur: Non connecté à Supabase"
    echo "   Connectez-vous avec: supabase login"
    exit 1
fi
echo "✅ Connecté à Supabase"
echo ""

# Liste des fonctions à déployer
FUNCTIONS=(
    "generate-seb-config"
    "validate-seb"
    "grade-submission"
    "send-enrollment-email"
    "send-exam-reminder"
)

echo "📋 Fonctions à déployer:"
for func in "${FUNCTIONS[@]}"; do
    echo "   - $func"
done
echo ""

# Demander confirmation
read -p "Voulez-vous continuer avec le déploiement? (o/N) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Oo]$ ]]; then
    echo "❌ Déploiement annulé"
    exit 0
fi

echo ""
echo "🔄 Déploiement en cours..."
echo ""

# Déployer chaque fonction
DEPLOYED=0
FAILED=0

for func in "${FUNCTIONS[@]}"; do
    echo "📦 Déploiement de $func..."
    
    if supabase functions deploy "$func" --no-verify-jwt; then
        echo "   ✅ $func déployé avec succès"
        ((DEPLOYED++))
    else
        echo "   ❌ Échec du déploiement de $func"
        ((FAILED++))
    fi
    echo ""
done

# Résumé
echo "=============================================================="
echo "📊 Résumé du déploiement:"
echo "   ✅ Réussies: $DEPLOYED"
echo "   ❌ Échouées: $FAILED"
echo "   📋 Total: ${#FUNCTIONS[@]}"
echo ""

if [ $FAILED -eq 0 ]; then
    echo "🎉 Tous les déploiements ont réussi!"
    echo ""
    echo "🧪 Prochaines étapes:"
    echo "   1. Tester le téléchargement du fichier .seb"
    echo "   2. Tester la validation SEB avec Safe Exam Browser"
    echo "   3. Tester la détection de changement d'onglet (3 fois)"
    echo "   4. Vérifier l'accès aux résultats après soumission"
    echo ""
    echo "📖 Consultez CORRECTIONS_EXAMEN.md pour le guide de test complet"
    exit 0
else
    echo "⚠️  Certains déploiements ont échoué"
    echo ""
    echo "🔍 Vérifiez:"
    echo "   - Que vous êtes bien connecté à Supabase (supabase login)"
    echo "   - Que le projet est bien lié (supabase link)"
    echo "   - Les logs d'erreur ci-dessus"
    echo ""
    echo "📖 Consultez la documentation: https://supabase.com/docs/guides/functions"
    exit 1
fi
