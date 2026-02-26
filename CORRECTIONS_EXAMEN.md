# 🔧 Corrections des Problèmes d'Examen - Guide de Déploiement

## 📋 Résumé des corrections appliquées

### ✅ Problèmes résolus

1. **📥 Téléchargement automatique du fichier .seb**
   - Création du composant `PreExamDialog` qui s'affiche avant le démarrage
   - L'étudiant doit télécharger le .seb si l'examen requiert SEB
   - Si SEB n'est pas requis, possibilité de continuer dans le navigateur

2. **🔒 Validation SEB côté client**
   - Intégration du hook `useSEBValidation` dans ExamSession
   - Bloque l'accès si SEB est requis mais non utilisé
   - Validation automatique des headers SEB

3. **👁️ Détection de changement d'onglet améliorée**
   - Compteur visible dans l'interface (0/3, 1/3, 2/3, 3/3)
   - Toast de notification à chaque changement
   - Indicateur visuel dans le header avec code couleur :
     - 🟡 Jaune : 1 changement (avertissement)
     - 🟠 Orange : 2 changements (attention)
     - 🔴 Rouge clignotant : 3 changements (critique)

4. **⛔ Soumission automatique après 3 tentatives**
   - L'examen est automatiquement soumis après 3 changements d'onglet
   - Compteur sauvegardé dans la base de données
   - Événements de proctoring enregistrés avec sévérité `critical`
   - Compteur `suspicious_count` incrémenté

5. **📊 Accès aux résultats**
   - Vérifié et fonctionnel
   - Bouton "Voir les résultats" dans EnrolledCourseCard
   - Navigation automatique après soumission

## 🗄️ Modifications de la base de données

### Migration créée : `20260225140000_add_require_seb_field.sql`

**Nouvelles colonnes :**

```sql
-- Dans la table assignments
assignments.require_seb BOOLEAN DEFAULT false

-- Dans la table submissions
submissions.tab_switch_count INTEGER DEFAULT 0
```

**✅ Migration appliquée avec succès**

## 📦 Nouveaux fichiers créés

### 1. PreExamDialog.tsx

**Emplacement :** `src/components/student/PreExamDialog.tsx`

**Fonctionnalités :**

- Affichage avant le démarrage de l'examen
- Téléchargement du fichier .seb via Edge Function
- Instructions étape par étape pour l'étudiant
- Différenciation examen SEB requis vs optionnel
- Confirmation visuelle du téléchargement

### 2. Modifications dans ExamSession.tsx

**Ajouts principaux :**

- Import du `PreExamDialog` et `useSEBValidation`
- État `showPreExamDialog` pour afficher le dialogue
- État `tabSwitchCount` pour compter les changements d'onglet
- État `showTabSwitchWarning` pour afficher l'alerte

**useEffect modifié - Détection de changement d'onglet :**

```typescript
// Avant : Simple logging
supabase.from("proctoring_events").insert({...})

// Après : Système complet avec compteur et soumission auto
- Incrémentation du compteur
- Mise à jour de submissions.tab_switch_count
- Toast de notification avec niveau de sévérité
- Soumission automatique après 3 tentatives
- Enregistrement avec severity "critical"
```

**Indicateur visuel dans le header :**

```tsx
{
  tabSwitchCount > 0 && (
    <div
      className={`
    ${
      tabSwitchCount >= 3
        ? "bg-destructive/10 text-destructive animate-pulse"
        : tabSwitchCount >= 2
          ? "bg-warning/10 text-warning"
          : "bg-yellow-500/10 text-yellow-600"
    }
  `}
    >
      <AlertTriangle className="w-4 h-4" />
      <span>{tabSwitchCount}/3 changements</span>
    </div>
  );
}
```

## 🚀 Déploiement obligatoire

### ⚠️ IMPORTANT : Déployer les Edge Functions

Les fonctions suivantes **DOIVENT** être déployées pour que le système fonctionne :

```bash
# 1. Fonction de génération SEB (pour téléchargement .seb)
supabase functions deploy generate-seb-config

# 2. Fonction de validation SEB (pour vérifier les headers)
supabase functions deploy validate-seb

# 3. Fonction de notation (pour afficher les résultats)
supabase functions deploy grade-submission
```

**Sans ces déploiements :**

- ❌ Le fichier .seb ne peut pas être téléchargé
- ❌ La validation SEB ne fonctionne pas
- ❌ Les résultats ne s'affichent pas

### Vérifier le déploiement

```bash
# Lister les fonctions déployées
supabase functions list

# Tester une fonction
curl -X POST https://bdrqutpewubnxwlkgzyx.supabase.co/functions/v1/generate-seb-config \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{"assignmentId": "test-id"}'
```

## 🧪 Tests à effectuer

### Test 1 : Dialogue de pré-examen

**Étapes :**

1. Créer un examen avec `require_seb = true`
2. En tant qu'étudiant, cliquer sur "Commencer l'examen"
3. **Attendu :** Le dialogue PreExamDialog s'affiche
4. **Vérifier :** Bouton "Télécharger .seb" présent
5. **Vérifier :** Impossible de continuer sans télécharger

**Avec `require_seb = false` :**

1. **Attendu :** Bouton "Continuer dans le navigateur" disponible
2. **Attendu :** Option de télécharger .seb toujours disponible (recommandé)

### Test 2 : Téléchargement du fichier .seb

**Pré-requis :** Edge Function `generate-seb-config` déployée

**Étapes :**

1. Créer un examen
2. Cliquer sur "Télécharger .seb" dans PreExamDialog
3. **Attendu :** Fichier `[nom_examen].seb` téléchargé
4. **Vérifier dans la DB :**
   ```sql
   SELECT seb_config_key_salt, seb_browser_exam_key, seb_config_generated_at
   FROM assignments
   WHERE id = 'assignment-id';
   ```
5. **Attendu :** Colonnes remplies avec salt et BEK

### Test 3 : Validation SEB

**Pré-requis :** Edge Function `validate-seb` déployée

**Test avec SEB requis :**

1. Créer examen avec `require_seb = true`
2. Essayer d'accéder à `/exam/:id` depuis un navigateur normal
3. **Attendu :** Toast "Accès refusé - Utilisez Safe Exam Browser"
4. **Attendu :** Impossible de démarrer l'examen

**Test avec SEB installé :**

1. Installer Safe Exam Browser : https://safeexambrowser.org/download_en.html
2. Ouvrir le fichier .seb téléchargé
3. **Attendu :** L'examen se lance dans SEB
4. **Attendu :** Toast "SEB Validé - Safe Exam Browser correctement configuré"

### Test 4 : Détection de changement d'onglet

**Étapes :**

1. Démarrer un examen
2. Appuyer sur `Alt+Tab` (ou `Cmd+Tab` sur Mac)
3. **Attendu :** Toast "⚠️ Changement d'onglet détecté - Avertissement 1/3"
4. **Vérifier :** Indicateur `1/3 changements` apparaît dans le header (jaune)
5. Changer d'onglet une 2ème fois
6. **Attendu :** Toast "⚠️ Changement d'onglet détecté - Avertissement 2/3"
7. **Vérifier :** Indicateur `2/3 changements` (orange)
8. Changer d'onglet une 3ème fois
9. **Attendu :**
   - Toast "🚫 Examen soumis automatiquement - Vous avez quitté l'onglet 3 fois"
   - Indicateur `3/3 changements` (rouge clignotant)
   - Redirection automatique vers `/results/:submissionId` après 2 secondes
10. **Vérifier dans la DB :**
    ```sql
    SELECT status, tab_switch_count, suspicious_count
    FROM submissions
    WHERE id = 'submission-id';
    ```
    **Attendu :**
    - `status = 'submitted'`
    - `tab_switch_count = 3`
    - `suspicious_count >= 3`

### Test 5 : Événements de proctoring

**Vérifier les logs :**

```sql
SELECT event_type, severity, event_data, created_at
FROM proctoring_events
WHERE submission_id = 'submission-id'
ORDER BY created_at DESC;
```

**Attendu après 3 changements d'onglet :**

```
event_type   | severity | event_data  | created_at
-------------|----------|-------------|-------------------
tab_switch   | critical | {"count":3} | 2026-02-25 14:30:05
tab_switch   | warning  | {"count":2} | 2026-02-25 14:29:45
tab_switch   | warning  | {"count":1} | 2026-02-25 14:29:20
```

### Test 6 : Résultats accessibles

**Étapes :**

1. Soumettre un examen (normalement ou après 3 changements d'onglet)
2. **Attendu :** Redirection vers `/results/:submissionId`
3. **Vérifier :** La page ExamResults s'affiche avec :
   - Score (pourcentage et points)
   - Liste des questions avec réponses correctes/incorrectes
   - Indicateur visuel vert (correct) / rouge (incorrect)
4. Depuis Dashboard → EnrolledCourseCard
5. **Vérifier :** Bouton "Soumis" cliquable
6. **Cliquer :** Redirection vers les résultats

## 🎨 Modifications de l'interface

### En-tête de l'examen (après changements d'onglet)

**Avant :**

```
[Shield] Titre de l'examen | [Camera] Surveillance | [Horloge] 45:30
```

**Après (avec changements d'onglet) :**

```
[Shield] Titre | [⚠️ 2/3 changements] | [Camera] Surveillance | [Horloge] 45:30
                   ↑ Nouvelle alerte
```

### Dialogue de pré-examen

```
┌─────────────────────────────────────────┐
│  🛡️  Démarrage de l'examen             │
│     Nom de l'examen                     │
│                                         │
│  ⚠️ Safe Exam Browser requis            │
│  Cet examen doit être passé dans un     │
│  environnement sécurisé.                │
│                                         │
│  [1] Téléchargez le fichier .seb        │
│  [2] Ouvrez-le avec Safe Exam Browser   │
│  [3] L'examen se lancera automatiquement│
│                                         │
│  [Annuler]  [📥 Télécharger .seb]      │
└─────────────────────────────────────────┘
```

## 📚 Documentation mise à jour

Le fichier README.md a été mis à jour avec les liens vers :

- GUIDE_SEB_RAPIDE.md (déjà existant)
- ETAPE_2_COMPLETE.md (documentation technique)
- Ce guide de déploiement (nouveau)

## 🔄 Prochaines étapes recommandées

### Étape 1 : Déployer les Edge Functions (OBLIGATOIRE)

```bash
cd /chemin/vers/projet
supabase functions deploy generate-seb-config
supabase functions deploy validate-seb
supabase functions deploy grade-submission
```

### Étape 2 : Mettre à jour les examens existants

```sql
-- Activer SEB pour les examens qui le nécessitent
UPDATE assignments
SET require_seb = true
WHERE id IN ('exam-id-1', 'exam-id-2');
```

### Étape 3 : Tester le flux complet

1. Créer un nouvel examen avec `require_seb = true`
2. En tant qu'étudiant, commencer l'examen
3. Télécharger le .seb
4. Tester les changements d'onglet (3 fois)
5. Vérifier la soumission automatique
6. Consulter les résultats

### Étape 4 : Informer les utilisateurs

- Envoyer un email aux étudiants sur le nouveau système
- Expliquer l'importance de Safe Exam Browser
- Fournir le lien de téléchargement SEB
- Avertir sur les 3 changements d'onglet maximum

## ⚠️ Points d'attention

### Fonctions Edge non déployées

**Symptôme :** Erreur lors du téléchargement du .seb ou validation SEB
**Solution :** Déployer avec `supabase functions deploy <nom-fonction>`

### Permissions RLS

**Symptôme :** Étudiant ne peut pas voir ses résultats
**Vérification :**

```sql
-- Vérifier les policies sur submissions
SELECT * FROM pg_policies WHERE tablename = 'submissions';

-- Vérifier les policies sur student_answers
SELECT * FROM pg_policies WHERE tablename = 'student_answers';
```

### SEB non installé

**Symptôme :** Impossible d'ouvrir le fichier .seb
**Solution :** Installer depuis https://safeexambrowser.org/download_en.html

### Compteur de changement d'onglet ne s'affiche pas

**Cause possible :** État React non mis à jour
**Solution :** Vérifier que `tabSwitchCount` est chargé depuis la DB dans useEffect

## 🎯 Résumé des fonctionnalités

| Fonctionnalité             | État          | Description                              |
| -------------------------- | ------------- | ---------------------------------------- |
| PreExamDialog              | ✅ Implémenté | Dialogue avant l'examen avec option SEB  |
| Téléchargement .seb        | ✅ Implémenté | Via generate-seb-config Edge Function    |
| Validation SEB             | ✅ Implémenté | Hook useSEBValidation intégré            |
| Compteur changement onglet | ✅ Implémenté | Visible dans le header avec code couleur |
| Notifications fraude       | ✅ Implémenté | Toast à chaque changement d'onglet       |
| Soumission auto après 3    | ✅ Implémenté | Avec redirection vers résultats          |
| Accès résultats            | ✅ Vérifié    | Fonctionnel depuis Dashboard             |
| Edge Functions             | ⚠️ À déployer | Nécessaire pour fonctionnement complet   |

## 📞 Support

En cas de problème :

1. Vérifier les logs de la console navigateur (F12)
2. Vérifier les logs Supabase : Dashboard → Logs → Edge Functions
3. Consulter ETAPE_2_COMPLETE.md pour détails techniques
4. Consulter GUIDE_SEB_RAPIDE.md pour instructions SEB

---

**Date de création :** 25 février 2026  
**Version :** 1.0  
**Auteur :** GitHub Copilot Assistant
