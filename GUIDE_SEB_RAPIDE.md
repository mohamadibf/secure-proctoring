# 🚀 Guide de Démarrage Rapide - Étape 2 : SEB & Quiz

## 📦 Déploiement des Edge Functions

### 1. Déployer la fonction de génération SEB

```bash
supabase functions deploy generate-seb-config
```

### 2. Déployer la fonction de validation SEB

```bash
supabase functions deploy validate-seb
```

### 3. Vérifier les déploiements

```bash
supabase functions list
```

Vous devriez voir :

- ✅ `generate-seb-config`
- ✅ `validate-seb`
- ✅ `send-enrollment-email` (de l'étape 1)

---

## 🧪 Test Rapide

### Tester la Génération de Config SEB

```bash
# Obtenir votre access token
curl -X POST https://bdrqutpewubnxwlkgzyx.supabase.co/auth/v1/token \
  -H "apikey: VOTRE_ANON_KEY" \
  -d '{"email":"prof@test.com","password":"motdepasse"}'

# Générer une config SEB (remplacer TOKEN et ASSIGNMENT_ID)
curl -X POST https://bdrqutpewubnxwlkgzyx.supabase.co/functions/v1/generate-seb-config \
  -H "Authorization: Bearer VOTRE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"assignmentId":"VOTRE_ASSIGNMENT_ID"}'
```

### Tester la Validation SEB

```bash
# Simuler une validation (sans les headers SEB → devrait échouer)
curl -X POST https://bdrqutpewubnxwlkgzyx.supabase.co/functions/v1/validate-seb \
  -H "Authorization: Bearer VOTRE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"assignmentId":"VOTRE_ASSIGNMENT_ID","requestUrl":"https://app.com/exam/123"}'
```

Réponse attendue :

```json
{
  "error": "Missing SEB headers",
  "valid": false,
  "message": "Cet examen doit être ouvert avec Safe Exam Browser..."
}
```

---

## 👨‍🏫 Workflow Enseignant

### 1. Créer un Examen

1. **Dashboard Enseignant** → Onglet "Examens"
2. **Cliquer** sur "Créer un examen"
3. **Remplir** les informations :
   - Titre : "Examen Final JavaScript"
   - Description : "Examen de 60 minutes..."
   - Cours : Sélectionner un cours
   - Date de début : 2026-03-01 10:00
   - Date de fin : 2026-03-01 11:30
   - Durée : 60 minutes (calculée automatiquement)
   - ✅ Webcam requise
   - ✅ Vérification faciale
4. **Cliquer** "Suivant"

### 2. Ajouter des Questions

#### Question QCM

1. **Cliquer** "QCM"
2. **Entrer** la question : "Quelle est la sortie de `typeof null` ?"
3. **Ajouter** 4 réponses :
   - "undefined"
   - "null"
   - **"object"** ← Cocher comme correcte
   - "boolean"
4. **Points** : 2.5

#### Question Vrai/Faux

1. **Cliquer** "Vrai/Faux"
2. **Entrer** la question : "JavaScript est un langage typé statiquement"
3. **Sélectionner** "Faux" comme réponse correcte
4. **Points** : 1

#### Question Ouverte

1. **Cliquer** "Réponse libre"
2. **Entrer** la question : "Expliquez la différence entre `let` et `const`"
3. **Points** : 5

### 3. Générer le Fichier .seb

1. **Terminer** la création de l'examen
2. **Trouver** l'examen dans la liste
3. **Cliquer** sur le bouton "Télécharger .seb" (icône bouclier)
4. Le fichier `Examen_Final_JavaScript.seb` est téléchargé

### 4. Distribuer aux Étudiants

**Option A : Email**

- Joindre le fichier `.seb` dans un email
- Instructions : "Télécharger et ouvrir ce fichier pour accéder à l'examen"

**Option B : Plateforme**

- Upload sur Moodle, Teams, ou autre LMS
- Les étudiants téléchargent avant l'examen

**Option C : Clé USB**

- Copier le fichier sur des clés USB
- Distribuer en salle d'examen

---

## 🎓 Workflow Étudiant

### 1. Installer Safe Exam Browser

**Première fois seulement :**

- Télécharger depuis https://safeexambrowser.org/download_en.html
- Installer selon le système d'exploitation :
  - Windows : Installeur MSI
  - macOS : DMG
  - iOS/iPadOS : App Store

### 2. Ouvrir l'Examen

1. **Télécharger** le fichier `.seb` fourni par l'enseignant
2. **Double-cliquer** sur le fichier `.seb`
3. **Safe Exam Browser démarre** automatiquement
4. **Navigateur sécurisé** s'ouvre avec l'examen

### 3. Vérifications Automatiques

✅ Vérification de la configuration SEB  
✅ Vérification de l'identité (reconnaissance faciale si activée)  
✅ Accès à l'examen accordé

### 4. Pendant l'Examen

**Ce qui est BLOQUÉ :**

- ❌ Alt+Tab (changement d'application)
- ❌ Captures d'écran
- ❌ Copier-coller depuis l'extérieur
- ❌ Accès à d'autres sites web
- ❌ Touches F1-F12
- ❌ Fermeture de SEB

**Ce qui fonctionne :**

- ✅ Navigation entre questions
- ✅ Modification des réponses (si autorisé)
- ✅ Timer visible
- ✅ Bouton "Soumettre"

### 5. Fin de l'Examen

1. **Répondre** à toutes les questions
2. **Cliquer** sur "Soumettre l'examen"
3. **Confirmer** la soumission
4. **SEB** se ferme automatiquement (ou avec autorisation)

---

## 🔧 Configuration Avancée

### Personnaliser la Configuration SEB

Modifier dans `supabase/functions/generate-seb-config/index.ts` :

```typescript
// Autoriser le copier-coller interne
allowSpellCheck: true, // Activer le correcteur orthographique

 // Afficher l'URL de l'examen
browserWindowShowURL: true,

// Permettre le rechargement (attention)
browserWindowAllowReload: true,

// Intervalles de screenshots
screenProctoringImageInterval: 30, // Toutes les 30 secondes

// Whitelister d'autres domaines
urlFilterRules: [
  {
    action: 1,
    expression: "https://docs.google.com/*", // Autoriser Google Docs
    regex: false,
  },
  // ... autres règles
]
```

**Redéployer après modification :**

```bash
supabase functions deploy generate-seb-config
```

### Désactiver SEB pour un Examen

Si vous voulez un examen sans SEB :

1. **Ne pas générer** de fichier `.seb`
2. **Partager** uniquement le lien de l'examen
3. Les étudiants accèdent depuis n'importe quel navigateur

**Note :** La validation SEB sera désactivée automatiquement si `seb_config_key_salt` est NULL en BDD.

---

## 🐛 Résolution de Problèmes

### Problème : "SEB headers missing"

**Cause :** L'étudiant a ouvert l'examen depuis un navigateur normal

**Solution :**

1. Fermer le navigateur
2. Ouvrir le fichier `.seb`
3. Réessayer depuis SEB

### Problème : "Invalid SEB Config Key"

**Cause :** Le fichier `.seb` est obsolète (config régénérée)

**Solution :**

1. Télécharger la **dernière version** du `.seb`
2. Supprimer l'ancien fichier
3. Ouvrir le nouveau fichier

### Problème : "Assignment not found"

**Cause :** L'ID de l'examen est incorrect ou l'examen est supprimé

**Solution :**

1. Vérifier que l'examen existe dans le Dashboard
2. Régénérer le fichier `.seb`
3. Redistribuer aux étudiants

### Problème : SEB ne démarre pas

**Cause :** SEB n'est pas installé ou version trop ancienne

**Solution :**

1. Télécharger la dernière version depuis safeexambrowser.org
2. Désinstaller l'ancienne version
3. Installer la nouvelle version
4. Redémarrer l'ordinateur

---

## 📊 Monitoring & Logs

### Voir les Validations SEB

**Dashboard Supabase** → **Edge Functions** → **validate-seb** → **Logs**

Vous verrez :

- ✅ Validations réussies : Status 200
- ❌ Validations échouées : Status 403 avec raison

Exemple de log :

```
2026-02-25T14:30:15Z | 403 | Missing SEB headers | user_id=abc123
2026-02-25T14:31:00Z | 200 | SEB validation successful | user_id=abc123
```

### Voir les Générations de Config

**Dashboard Supabase** → **Edge Functions** → **generate-seb-config** → **Logs**

Log de succès :

```
2026-02-25T10:00:00Z | 200 | Config generated | assignment_id=xyz789
```

---

## 📈 Métriques Utiles

### Requêtes SQL pour Admin Dashboard

**Nombre de configs SEB générées :**

```sql
SELECT COUNT(*)
FROM assignments
WHERE seb_config_key_salt IS NOT NULL;
```

**Examens avec SEB activé par cours :**

```sql
SELECT
  c.title AS course,
  COUNT(a.id) AS exams_with_seb
FROM assignments a
JOIN courses c ON a.course_id = c.id
WHERE a.seb_config_key_salt IS NOT NULL
GROUP BY c.title;
```

**Dernières configs générées :**

```sql
SELECT
  a.title,
  a.seb_config_generated_at,
  p.first_name || ' ' || p.last_name AS professor
FROM assignments a
JOIN profiles p ON a.professor_id = p.user_id
WHERE a.seb_config_key_salt IS NOT NULL
ORDER BY a.seb_config_generated_at DESC
LIMIT 10;
```

---

## ✅ Checklist de Déploiement

Avant de mettre en production :

- [ ] Migrations appliquées (`supabase db push`)
- [ ] Edge Functions déployées (generate-seb-config, validate-seb)
- [ ] Tests de génération SEB réussis
- [ ] Tests de validation SEB réussis
- [ ] Documentation fournie aux enseignants
- [ ] Guide d'installation SEB fourni aux étudiants
- [ ] URL de l'application configurée (variable `APP_URL`)
- [ ] Monitoring activé sur les Edge Functions
- [ ] Tests avec vraie instance SEB effectués

---

## 🎉 Vous êtes prêts !

L'intégration SEB est complète. Les enseignants peuvent maintenant créer des examens sécurisés avec questions QCM, Vrai/Faux et ouvertes.

**Support :** Pour toute question, consulter [ETAPE_2_COMPLETE.md](ETAPE_2_COMPLETE.md)
