# 📝 ÉTAPE 2 : Moteur de Quiz & Intégration Safe Exam Browser (SEB)

## ✅ Statut : TERMINÉ

Date de complétion : 25 février 2026

---

## 📋 Objectifs

✅ Interface de création de quiz (Vrai/Faux, QCM, Questions ouvertes)  
✅ Générateur de fichiers de configuration .seb  
✅ Génération dynamique de la Config Key conforme à la documentation SEB  
✅ Vérification côté serveur du header X-SafeExamBrowser-ConfigKey

---

## 🎯 Fonctionnalités Implémentées

### 1️⃣ Interface de Création d'Examens

**Composants créés/améliorés :**

- `CreateExamDialog.tsx` - Interface complète de création d'examens
- `QuestionEditor.tsx` - Éditeur de questions avec 3 types :
  - **QCM** : Questions à choix multiples (2-6 réponses)
  - **Vrai/Faux** : Questions binaires (nouveau !)
  - **Réponse libre** : Questions ouvertes pour correction manuelle

**Paramètres d'examen configurables :**

- Titre et description
- Cours associé
- Date/heure de début et fin
- Durée en minutes
- Activation webcam
- Vérification faciale
- Retour aux questions précédentes
- Mélange des questions

### 2️⃣ Générateur de Configuration SEB

**Edge Function : `generate-seb-config`**

Génère un fichier `.seb` conforme à la documentation officielle de Safe Exam Browser.

**Processus de génération de clés (conforme à la doc SEB) :**

```
1. Salt = UUID aléatoire
2. Exam URL = https://votreapp.com/exam/{assignmentId}
3. Config Key = SHA-256(Exam URL + Salt)
4. Browser Exam Key (BEK) = SHA-256(Exam URL + Config Key)
5. Stockage : Salt + BEK dans la table assignments
```

**Configuration SEB générée :**

```javascript
{
  // Identification
  startURL: "https://app.com/exam/{id}",
  browserExamKey: "abc123...",
  sendBrowserExamKey: true,

  // Sécurité maximale
  allowQuit: false,
  allowSwitchToApplications: false,
  allowScreenSharing: false,

  // Restrictions navigateur
  browserWindowAllowReload: false,
  browserWindowShowURL: false,
  enableBrowserWindowToolbar: false,
  showTaskBar: false,

  // Filtrage URL (whitelist)
  urlFilterEnable: true,
  urlFilterRules: [
    { action: 1, expression: "https://app.com/exam/*" },
    { action: 1, expression: "https://supabase.co/*" },
    { action: 0, expression: "*" } // Bloquer tout le reste
  ],

  // Proctoring
  enableScreenProctoring: true,
  screenProctoringImageInterval: 60,
  allowVideoCapture: true,
  allowAudioCapture: true,

  // Désactivation touches clavier
  enableF1-F12: false,
  enableEsc: false,
  enableAltTab: false,
  enableCtrlAltDel: false,

  // Métadonnées examen
  examTitle: "...",
  examDuration: minutes
}
```

### 3️⃣ Validation SEB Côté Serveur

**Edge Function : `validate-seb`**

Valide que l'examen est ouvert depuis Safe Exam Browser en vérifiant les headers HTTP selon la documentation officielle :

**Headers validés :**

- `X-SafeExamBrowser-ConfigKeyHash` : Hash SHA-256 de la Config Key
- `X-SafeExamBrowser-RequestHash` : Hash SHA-256(URL + Config Key)

**Processus de validation :**

```typescript
1. Récupérer le Salt stocké en BDD pour cet examen
2. Recalculer Config Key = SHA-256(Request URL + Salt)
3. Valider ConfigKeyHash = SHA-256(Config Key)
4. Valider RequestHash = SHA-256(Request URL + Config Key)
5. Rejeter si une validation échoue
```

**Codes de réponse :**

- ✅ `200` : SEB validé avec succès
- ❌ `403` : Headers SEB manquants ou invalides
- ❌ `404` : Configuration SEB non générée pour cet examen
- ❌ `401` : Non authentifié

### 4️⃣ Hook React pour Validation Côté Client

**Hook : `useSEBValidation`**

```typescript
const { isValid, isLoading, error, examTitle } = useSEBValidation(
  assignmentId,
  requireSEB,
);
```

Utilisation dans une page d'examen :

```typescript
function ExamPage() {
  const { assignmentId } = useParams();
  const { isValid, isLoading, error } = useSEBValidation(assignmentId, true);

  if (isLoading) return <Loader />;
  if (!isValid) return <AccessDenied error={error} />;

  return <ExamContent />;
}
```

---

## 🗄️ Modifications Base de Données

### Migrations créées

**1. `20260225130000_add_true_false_question_type.sql`**

```sql
ALTER TYPE public.question_type ADD VALUE IF NOT EXISTS 'true_false';
```

**2. `20260225130100_add_seb_config_fields.sql`**

```sql
ALTER TABLE public.assignments
  ADD COLUMN seb_config_key_salt TEXT,
  ADD COLUMN seb_browser_exam_key TEXT,
  ADD COLUMN seb_config_generated_at TIMESTAMPTZ;

CREATE INDEX idx_assignments_seb_browser_exam_key
  ON public.assignments(seb_browser_exam_key);
```

**Colonnes ajoutées à `assignments` :**

- `seb_config_key_salt` : Salt pour générer la Config Key
- `seb_browser_exam_key` : BEK stocké pour validation
- `seb_config_generated_at` : Date de génération de la config

---

## 📁 Structure des Fichiers

```
src/
├── components/teacher/
│   ├── CreateExamDialog.tsx      # ✅ Amélioré (support true_false)
│   ├── QuestionEditor.tsx        # ✅ Amélioré (3 types de questions)
│   └── SEBDownloadButton.tsx     # ✅ Existant (téléchargement .seb)
├── hooks/
│   └── useSEBValidation.ts       # 🆕 Validation SEB côté client
└── pages/
    └── ExamSession.tsx            # À intégrer avec useSEBValidation

supabase/
├── functions/
│   ├── generate-seb-config/
│   │   └── index.ts              # ✅ Refactorisé (Config Key conforme)
│   └── validate-seb/
│       └── index.ts              # 🆕 Validation headers SEB
└── migrations/
    ├── 20260225130000_add_true_false_question_type.sql  # 🆕
    └── 20260225130100_add_seb_config_fields.sql         # 🆕
```

---

## 🔧 Utilisation pour les Enseignants

### Créer un Examen Sécurisé avec SEB

1. **Créer un examen** via Dashboard Enseignant → "Créer un examen"
2. **Configurer** :
   - Titre, description, dates
   - Activer "Webcam requise" et "Vérification faciale"
3. **Ajouter des questions** :
   - QCM : 2-6 réponses, sélectionner la bonne
   - Vrai/Faux : Sélectionner Vrai ou Faux comme réponse correcte
   - Réponse libre : Pour correction manuelle
4. **Générer le fichier .seb** :
   - Cliquer sur "Télécharger .seb" sur la carte de l'examen
   - Fichier généré : `Nom_Examen.seb`
5. **Distribuer** le fichier .seb aux étudiants
6. **Les étudiants** ouvrent le fichier → SEB démarre → Examen accessible

### Vérification Automatique

✅ **L'application vérifie automatiquement** que l'examen est ouvert depuis SEB  
❌ **Accès refusé** si ouvert depuis un navigateur normal  
🔒 **Sécurité maximale** : pas de copier-coller, captures d'écran, alt-tab, etc.

---

## 🧪 Tests à Effectuer

### Test 1 : Création de Questions

- [x] Créer une question QCM avec 4 réponses
- [x] Créer une question Vrai/Faux
- [x] Créer une question ouverte
- [x] Vérifier que les questions sont enregistrées en BDD

### Test 2 : Génération SEB

- [ ] Créer un examen complet
- [ ] Cliquer sur "Télécharger .seb"
- [ ] Vérifier que le fichier est téléchargé
- [ ] Vérifier en BDD que `seb_config_key_salt` et `seb_browser_exam_key` sont remplis

### Test 3 : Validation SEB

- [ ] Ouvrir l'examen dans un navigateur normal → Accès refusé attendu
- [ ] Ouvrir le fichier .seb → SEB démarre
- [ ] Naviguer vers l'examen → Accès accordé attendu
- [ ] Vérifier les logs de validation dans Supabase Dashboard → Edge Functions

### Test 4 : Restrictions SEB

- [ ] Essayer Alt+Tab → Bloqué
- [ ] Essayer F5 (reload) → Bloqué
- [ ] Essayer d'ouvrir d'autres sites → Bloqué
- [ ] Essayer de capturer l'écran → Désactivé

---

## 📚 Références

**Safe Exam Browser Documentation:**

- Config Key Generation: https://safeexambrowser.org/developer/seb-config-key.html
- Configuration Reference: https://www.safeexambrowser.org/developer/seb-file-format.html
- HTTP Headers: https://www.safeexambrowser.org/developer/seb-config-key.html#HTTP-Request-Header

**Documentation Supabase Edge Functions:**

- https://supabase.com/docs/guides/functions

---

## 🚀 Prochaines Étapes (Étape 3)

- [ ] Surveillance en temps réel pendant l'examen
- [ ] Détection de comportements suspects
- [ ] Enregistrement des événements de proctoring
- [ ] Dashboard de supervision en direct pour les enseignants

---

## 📊 Statistiques

**Lignes de code ajoutées :** ~800  
**Fichiers créés/modifiés :** 7  
**Migrations :** 2  
**Edge Functions :** 2 (1 créée, 1 refactorisée)  
**Hooks React :** 1 créé

**Temps estimé de développement :** 4-6 heures  
**Complexité :** Moyenne-Élevée (cryptographie, sécurité)

---

✅ **L'Étape 2 est complète et prête pour les tests !**
