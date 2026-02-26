# 🔧 Corrections Surveillance & Résultats - Février 2026

## 📋 Résumé des problèmes corrigés

### ✅ 1. Flux vidéo des étudiants dans LiveSupervision

**Problème :** Les enseignants ne voyaient pas les flux vidéo des étudiants pendant les examens.

**Solution implémentée :**

- ✅ Création de la table `proctoring_snapshots` pour stocker les captures périodiques
- ✅ Capture automatique d'image toutes les 30 secondes depuis la webcam de l'étudiant
- ✅ Affichage des captures dans LiveSupervision avec timestamp
- ✅ Preview de 16x16 pixels dans la carte de chaque étudiant actif
- ✅ Mise à jour automatique via realtime subscription

**Fichiers modifiés :**

- [supabase/migrations/20260225150000_add_proctoring_snapshots.sql](supabase/migrations/20260225150000_add_proctoring_snapshots.sql)
- [src/pages/ExamSession.tsx](src/pages/ExamSession.tsx) - Ajout capture périodique
- [src/components/teacher/LiveSupervision.tsx](src/components/teacher/LiveSupervision.tsx) - Affichage des captures

### ✅ 2. Étudiants ne peuvent pas voir leurs résultats

**Problème :** La page résultats ne s'affichait pas pour les étudiants après soumission.

**Solution implémentée :**

- ✅ Ajout d'un fallback client-side pour calculer les résultats automatiquement
- ✅ Vérification d'autorisation (seul l'étudiant peut voir ses résultats)
- ✅ Calcul automatique pour QCM et Vrai/Faux sans Edge Function
- ✅ Meilleure gestion d'erreur avec messages explicites

**Comportement :**

- Si Edge Function `grade-submission` déployée → Utilisation de la fonction
- Sinon → Calcul automatique côté client (QCM/Vrai-Faux notés, questions ouvertes en attente)

**Fichier modifié :**

- [src/pages/ExamResults.tsx](src/pages/ExamResults.tsx) - Ajout fallback client-side

### ✅ 3. Pas d'alerte quand l'étudiant quitte l'onglet

**Déjà corrigé dans CORRECTIONS_EXAMEN.md :**

- Toast de notification à chaque changement d'onglet
- Compteur visible (1/3, 2/3, 3/3)
- Soumission automatique après 3 tentatives
- Enregistrement des événements de proctoring

### ✅ 4. Pas d'alerte quand le visage n'est pas détecté

**Solution implémentée :**

- ✅ Toast rouge "⚠️ Visage non détecté" toutes les 10 secondes
- ✅ Message : "Veuillez rester face à la caméra. Cet incident a été enregistré."
- ✅ Enregistrement automatique dans `proctoring_events`
- ✅ Incrémentation du compteur `suspicious_count`

**Fichier modifié :**

- [src/pages/ExamSession.tsx](src/pages/ExamSession.tsx) - Ligne ~290-350

### ✅ 5. Pas d'alerte quand plusieurs personnes sont détectées

**Solution implémentée :**

- ✅ Modification de `useFaceApi` pour détecter TOUS les visages (pas seulement un)
- ✅ Nouveau retour : `faceCount` (nombre de visages)
- ✅ Boîtes rouges autour des visages multiples
- ✅ Toast rouge "🚨 Plusieurs visages détectés" avec le nombre
- ✅ Message : "{X} personnes détectées ! Un seul candidat autorisé."
- ✅ Enregistrement avec sévérité `critical`
- ✅ `suspicious_count` incrémenté de +2 (plus sévère)

**Fichiers modifiés :**

- [src/hooks/useFaceApi.ts](src/hooks/useFaceApi.ts) - Détection multiple
- [src/pages/ExamSession.tsx](src/pages/ExamSession.tsx) - Alertes

## 🎨 Améliorations visuelles

### LiveSupervision

**Avant :**

```
┌────────────────────┐
│ [Avatar] Nom       │
│ Examen - 14:30     │
│ ⚠️ 2 alertes       │
└────────────────────┘
```

**Après :**

```
┌────────────────────────────┐
│ [📷 Preview  ] Nom         │
│  Webcam      Examen        │
│  14:35       14:30 - 2⚠️   │
└────────────────────────────┘
```

### Détection de visages

- **1 visage** : Boîte verte ✅
- **Plusieurs visages** : Boîtes rouges avec numéros (1, 2, 3...)
- **Pas de visage** : Aucune boîte

### Alertes étudiants

| Événement               | Toast                     | Couleur      | Durée |
| ----------------------- | ------------------------- | ------------ | ----- |
| Visage non détecté      | ⚠️ Visage non détecté     | Rouge        | 5s    |
| Plusieurs personnes     | 🚨 X personnes détectées  | Rouge        | 6s    |
| Changement onglet (1-2) | ⚠️ Avertissement X/3      | Jaune/Orange | 5s    |
| Changement onglet (3)   | 🚫 Soumission automatique | Rouge        | 8s    |

## 📊 Nouvelles données collectées

### Table proctoring_snapshots

```sql
CREATE TABLE proctoring_snapshots (
  id UUID PRIMARY KEY,
  submission_id UUID REFERENCES submissions,
  snapshot_data TEXT,  -- base64 JPEG (compressed 60%)
  face_detected BOOLEAN,
  face_count INTEGER,  -- Nombre de visages détectés
  captured_at TIMESTAMPTZ
);
```

**Fréquence :** Capture toutes les 30 secondes pendant l'examen

**Stockage :**

- Format : Base64 encoded JPEG
- Compression : 60% qualité
- Taille estimée : ~50-100 Ko par capture
- Rétention : Automatique (à configurer avec policy)

### Événements de proctoring enrichis

**Nouveaux event_data :**

```json
// Visage non détecté
{
  "consecutive_count": 3
}

// Plusieurs visages
{
  "face_count": 2  // ou 3, 4, etc.
}

// Changement d'onglet
{
  "count": 1  // ou 2, 3
}
```

## 🗄️ Migrations appliquées

### Migration 1 : require_seb & tab_switch_count

✅ **20260225140000_add_require_seb_field.sql**

- Ajout `assignments.require_seb`
- Ajout `submissions.tab_switch_count`

### Migration 2 : proctoring_snapshots

✅ **20260225150000_add_proctoring_snapshots.sql**

- Table `proctoring_snapshots`
- Index sur `submission_id` et `captured_at`
- RLS policies (étudiants insert, profs select)

## 🚀 Actions requises

### 1. ⚠️ IMPORTANT - Déployer les Edge Functions

Les Edge Functions ne sont **toujours pas déployées**. Sans elles :

- ❌ Téléchargement .seb ne fonctionne pas
- ❌ Validation SEB ne fonctionne pas
- ⚠️ Résultats fonctionnent via fallback client-side (OK mais pas optimal)

```bash
# Déployer toutes les fonctions
./deploy-functions.sh

# OU manuellement
supabase functions deploy generate-seb-config
supabase functions deploy validate-seb
supabase functions deploy grade-submission
supabase functions deploy send-enrollment-email
supabase functions deploy send-exam-reminder
```

### 2. Régénérer les types TypeScript

Pour supprimer les `@ts-ignore` temporaires :

```bash
npx supabase gen types typescript --project-id bdrqutpewubnxwlkgzyx > src/integrations/supabase/types.ts
```

### 3. Configurer la rétention des snapshots (optionnel)

Pour éviter que la table devienne trop volumineuse :

```sql
-- Supprimer les snapshots de plus de 7 jours
CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.schedule(
  'delete-old-snapshots',
  '0 2 * * *',  -- Tous les jours à 2h du matin
  $$DELETE FROM proctoring_snapshots WHERE captured_at < NOW() - INTERVAL '7 days'$$
);
```

## 🧪 Tests à effectuer

### Test 1 : Alertes visage non détecté

1. Démarrer un examen avec webcam requise
2. Cacher votre visage ou quitter le champ de la caméra
3. **Attendu :** Toast rouge "⚠️ Visage non détecté" dans les 10 secondes
4. **Vérifier dans DB :**
   ```sql
   SELECT * FROM proctoring_events
   WHERE event_type = 'face_not_detected'
   ORDER BY created_at DESC LIMIT 1;
   ```

### Test 2 : Détection plusieurs personnes

1. Démarrer un examen
2. Avoir une 2ème personne dans le cadre
3. **Attendu :**
   - Boîtes rouges autour des 2 visages
   - Toast "🚨 2 personnes détectées !"
4. **Vérifier dans DB :**
   ```sql
   SELECT * FROM proctoring_events
   WHERE event_type = 'multiple_faces'
   ORDER BY created_at DESC LIMIT 1;
   ```
   Devrait avoir `event_data: {"face_count": 2}` et `severity: "critical"`

### Test 3 : Captures vidéo dans LiveSupervision

1. En tant qu'étudiant, démarrer un examen avec webcam
2. En tant que professeur, ouvrir LiveSupervision
3. **Attendu :**
   - Preview de la webcam de l'étudiant (rafraîchit toutes les 30s)
   - Timestamp de la dernière capture
4. **Vérifier dans DB :**
   ```sql
   SELECT COUNT(*), MIN(captured_at), MAX(captured_at)
   FROM proctoring_snapshots
   WHERE submission_id = 'votre-submission-id';
   ```

### Test 4 : Résultats accessibles

1. Soumettre un examen (QCM ou Vrai/Faux)
2. Cliquer sur "Voir résultats" depuis Dashboard
3. **Attendu :**
   - Page ExamResults s'affiche avec score
   - Réponses correctes/incorrectes marquées visuellement
   - Fonctionne même sans Edge Function déployée
4. **Console navigateur :**
   - Devrait voir "Edge Function not available, using client-side grading" (warning normal)

### Test 5 : Changement d'onglet (déjà testé)

1. Pendant un examen, changer d'onglet 3 fois
2. **Attendu :**
   - Toast à chaque fois
   - Soumission automatique après la 3ème

## 📈 Statistiques de proctoring

Nouvelles requêtes disponibles pour les professeurs :

### Événements suspects par étudiant

```sql
SELECT
  profiles.first_name || ' ' || profiles.last_name AS student,
  COUNT(*) FILTER (WHERE event_type = 'tab_switch') AS tab_switches,
  COUNT(*) FILTER (WHERE event_type = 'face_not_detected') AS no_face,
  COUNT(*) FILTER (WHERE event_type = 'multiple_faces') AS multiple_faces,
  submissions.suspicious_count AS total_suspicious
FROM proctoring_events
JOIN submissions ON submissions.id = proctoring_events.submission_id
JOIN profiles ON profiles.user_id = submissions.student_id
WHERE submissions.assignment_id = 'exam-id'
GROUP BY profiles.first_name, profiles.last_name, submissions.suspicious_count
ORDER BY total_suspicious DESC;
```

### Timeline d'un examen

```sql
SELECT
  created_at,
  event_type,
  severity,
  event_data
FROM proctoring_events
WHERE submission_id = 'submission-id'
ORDER BY created_at;
```

### Captures disponibles

```sql
SELECT
  captured_at,
  face_detected,
  face_count,
  LENGTH(snapshot_data) AS size_bytes
FROM proctoring_snapshots
WHERE submission_id = 'submission-id'
ORDER BY captured_at DESC;
```

## 🔒 Considérations de sécurité

### Données sensibles

- Les captures contiennent des visages → RGPD applicable
- Recommandation : Supprimer après X jours
- Chiffrement au repos via Supabase

### Permissions RLS

- ✅ Étudiants : Peuvent créer leurs propres snapshots
- ✅ Professeurs : Peuvent voir snapshots de leurs examens uniquement
- ✅ Admins : Accès complet via service_role key (backend uniquement)

### Optimisations futures

1. **Storage Supabase** : Déplacer les images de la DB vers Storage
2. **WebRTC** : Streaming vidéo en temps réel (complexe mais meilleur)
3. **Compression** : Réduire davantage la taille des captures
4. **Thumbnail** : Générer des miniatures séparées pour LiveSupervision

## 📝 Notes importantes

### Types TypeScript manquants

Les fichiers suivants ont des `@ts-ignore` temporaires :

- [src/components/teacher/LiveSupervision.tsx](src/components/teacher/LiveSupervision.tsx) (ligne 87)
- [src/components/admin/CreateUserDialog.tsx](src/components/admin/CreateUserDialog.tsx) (ligne 115)

**Raison :** La table `proctoring_snapshots` et la fonction RPC `admin_update_user_role` ne sont pas dans les types générés.

**Solution :** Exécuter `npx supabase gen types typescript` après avoir appliqué les migrations.

### Fallback client-side

Le calcul des résultats côté client est une solution de secours robuste mais :

- ⚠️ Les questions ouvertes ne seront pas notées (nécessitent correction manuelle)
- ⚠️ Moins sécurisé (code visible dans navigateur)
- ✅ Permet de débloquer les étudiants en cas de problème Edge Function
- ✅ Idéal pour développement/test

**Pour production :** Déployer `grade-submission` Edge Function.

## 🎯 Résumé des fonctionnalités

| Fonctionnalité              | État                       | Notes                      |
| --------------------------- | -------------------------- | -------------------------- |
| Alertes visage non détecté  | ✅ Implémenté              | Toast + DB logging         |
| Alertes plusieurs personnes | ✅ Implémenté              | Détection avec face-api.js |
| Captures périodiques        | ✅ Implémenté              | Toutes les 30s             |
| Affichage captures prof     | ✅ Implémenté              | LiveSupervision preview    |
| Résultats étudiants         | ✅ Implémenté              | Avec fallback client       |
| Changement onglet (3x)      | ✅ Implémenté              | Voir CORRECTIONS_EXAMEN.md |
| Téléchargement SEB          | ⚠️ Nécessite Edge Function | Voir deploy-functions.sh   |
| Validation SEB              | ⚠️ Nécessite Edge Function | Voir deploy-functions.sh   |

## 🔄 Prochaines étapes

1. **Immédiat :**
   - [ ] Déployer les Edge Functions (`./deploy-functions.sh`)
   - [ ] Tester les 5 scénarios ci-dessus
   - [ ] Régénérer les types TypeScript

2. **Court terme :**
   - [ ] Configurer la rétention des snapshots (7 jours)
   - [ ] Documenter procédure pour les enseignants
   - [ ] Créer un guide étudiant sur la surveillance

3. **Moyen terme :**
   - [ ] Migration des captures vers Supabase Storage
   - [ ] Implémentation WebRTC pour streaming live (optionnel)
   - [ ] Dashboard analytics pour les enseignants
   - [ ] Export PDF des résultats d'examen

---

**Date de création :** 25 février 2026  
**Version :** 2.0  
**Auteur :** GitHub Copilot Assistant

**Fichiers de référence :**

- [CORRECTIONS_EXAMEN.md](CORRECTIONS_EXAMEN.md) - Corrections précédentes (SEB, onglets)
- [ETAPE_2_COMPLETE.md](ETAPE_2_COMPLETE.md) - Documentation technique SEB
- [GUIDE_SEB_RAPIDE.md](GUIDE_SEB_RAPIDE.md) - Guide utilisateur SEB
