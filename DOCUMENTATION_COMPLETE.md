# 🎓 Secure Proctoring Suite - Documentation Complète

## 📋 Table des Matières

1. [Vue d'ensemble](#vue-densemble)
2. [Fonctionnalités Complètes](#fonctionnalités-complètes)
3. [Architecture Technique](#architecture-technique)
4. [Guide d'Installation](#guide-dinstallation)
5. [Documentation par Étape](#documentation-par-étape)
6. [Guide Utilisateur](#guide-utilisateur)
7. [Dépannage](#dépannage)
8. [Évolutions Futures](#évolutions-futures)

---

## 🎯 Vue d'ensemble

**Secure Proctoring Suite** est une plateforme complète de surveillance d'examens en ligne qui utilise l'intelligence artificielle et des technologies de détection avancées pour garantir l'intégrité académique.

### Statistiques du Projet

- **Lignes de code** : ~15 000+ lignes
- **Fichiers créés** : 50+ fichiers
- **Technologies** : React, TypeScript, Supabase, Face-api.js, Web Audio API
- **Durée de développement** : Projet complet en 5 étapes

---

## ✨ Fonctionnalités Complètes

### 🔐 Authentification & Autorisation

- ✅ Système d'authentification sécurisé (Supabase Auth)
- ✅ Gestion de rôles (Admin, Enseignant, Étudiant)
- ✅ Inscription automatique avec email de bienvenue
- ✅ Row Level Security (RLS) sur toutes les tables

### 👨‍🏫 Interface Enseignant

- ✅ Création et gestion de cours
- ✅ Création d'examens avec questions multiples
- ✅ Support de 3 types de questions :
  - Choix multiples (QCM)
  - Vrai/Faux
  - Réponse courte
- ✅ Configuration SEB (Safe Exam Browser)
- ✅ Activation/désactivation de la surveillance biométrique
- ✅ Monitoring en temps réel des étudiants
- ✅ Dashboard analytics post-examen
- ✅ Export CSV des résultats

### 👨‍🎓 Interface Étudiant

- ✅ Inscription aux cours via code d'inscription
- ✅ Liste des examens disponibles
- ✅ Passage d'examen avec surveillance
- ✅ Vérification biométrique faciale
- ✅ Détection de fraude en temps réel
- ✅ Consultation des résultats

### 🛡️ Interface Administrateur

- ✅ Gestion des utilisateurs
- ✅ Attribution de rôles
- ✅ Statistiques globales de la plateforme
- ✅ Analytics de tous les examens
- ✅ Monitoring système

### 🤖 Détection de Fraude (IA & Événements)

#### Détection Faciale (Face-api.js)

- ✅ **Détection de visage** : Vérification continue de la présence
- ✅ **Comptage de visages** : Alerte si plusieurs personnes détectées
- ✅ **Tracking du regard** : Détection du regard détourné (5 directions)
  - Gauche / Droite (seuil : 15 pixels)
  - Haut / Bas (seuil : 15 pixels)
  - Centre / Away / Unknown

#### Détection Audio (Web Audio API)

- ✅ **Analyse en temps réel** : AnalyserNode avec FFT 2048
- ✅ **Détection de voix** : Seuil de volume à 30%
- ✅ **Analyse fréquentielle** : getByteFrequencyData()
- ✅ **Volume normalisé** : Échelle 0-100%

#### Événements de Navigation

- ✅ **Tab Switch** : Changement d'onglet (Sévérité : Critical)
- ✅ **Window Blur** : Perte de focus (Sévérité : Warning)
- ✅ **Fullscreen Exit** : Sortie du plein écran (Sévérité : Critical)
- ✅ **Visibilité** : Detection de page cachée

#### Snapshots Webcam

- ✅ Capture périodique toutes les 10 secondes
- ✅ Enregistrement en base64 dans Supabase
- ✅ Badge de détection faciale (Detected / Not Detected)
- ✅ Stockage avec metadata (timestamp, face_detected)

### 📊 Monitoring Temps Réel (Proctor Dashboard)

- ✅ **Supabase Realtime** : Abonnements postgres_changes
- ✅ **Vue en direct** : Liste de tous les étudiants actifs
- ✅ **Fil d'événements** : Stream instantané des incidents
- ✅ **Alertes sonores** : Bip pour événements critiques (Web Audio API)
- ✅ **Statistiques live** : Actifs, Terminés, Alertes critiques, Warnings
- ✅ **Monitoring individuel** : Composant StudentMonitor
- ✅ **Snapshots en direct** : Dernières captures webcam
- ✅ **Timeline d'événements** : Historique par étudiant

### 📈 Dashboards Analytics

#### Analytics Enseignant (par examen)

- ✅ Statistiques globales (Total, Terminés, Vérifiées, Suspectes)
- ✅ Score moyen de l'examen
- ✅ Statistiques par type d'événement (7 types)
- ✅ Tableau des résultats étudiants
- ✅ Évaluation des risques (Low / Medium / High)
- ✅ Export CSV des résultats
- ✅ Filtrage et tri des colonnes

#### Analytics Admin (plateforme complète)

- ✅ Total examens créés
- ✅ Étudiants actifs uniques
- ✅ Score moyen global pondéré
- ✅ Alertes critiques système
- ✅ Tableau récapitulatif par examen
- ✅ Navigation rapide vers monitoring/analytics

### 🔒 Sécurité & Intégrité

- ✅ **Safe Exam Browser (SEB)** : Configuration et validation
- ✅ **Browser Exam Key (BEK)** : Validation côté serveur
- ✅ **Config Key Hash** : Vérification de configuration
- ✅ **Row Level Security** : Isolation des données
- ✅ **Edge Functions** : Validation sécurisée

---

## 🏗️ Architecture Technique

### Stack Technologique

#### Frontend

```
React 18.3.1
TypeScript 5.6.2
Vite 5.4.2
TailwindCSS 3.4.1
Shadcn/ui
Framer Motion
React Router DOM 6.22.0
```

#### Backend

```
Supabase
- Auth : Gestion utilisateurs
- Database : PostgreSQL 15
- Realtime : WebSocket subscriptions
- Edge Functions : Deno runtime
- Storage : Bucket pour fichiers
```

#### IA & Détection

```
@vladmandic/face-api 1.7.12
- SsdMobilenetv1 (détection précise)
- FaceLandmarks68
- FaceRecognitionNet

Web Audio API
- AudioContext
- AnalyserNode
- ScriptProcessor
```

### Structure de Base de Données

#### Tables Principales

**profiles**

```sql
- id (uuid, PK)
- full_name (text)
- created_at (timestamp)
```

**user_roles**

```sql
- id (uuid, PK)
- user_id (uuid, FK → profiles)
- role (text) -- 'admin', 'professor', 'student'
```

**courses**

```sql
- id (uuid, PK)
- title (text)
- code (text)
- teacher_id (uuid, FK → profiles)
- enrollment_code (text, UNIQUE)
```

**enrollments**

```sql
- id (uuid, PK)
- course_id (uuid, FK → courses)
- student_id (uuid, FK → profiles)
- status (text) -- 'active', 'inactive'
```

**assignments**

```sql
- id (uuid, PK)
- course_id (uuid, FK → courses)
- title (text)
- description (text)
- start_date (timestamp)
- end_date (timestamp)
- duration_minutes (integer)
- require_biometric (boolean)
- require_seb (boolean)
- seb_config_key (text)
- seb_browser_exam_key (text)
```

**questions**

```sql
- id (uuid, PK)
- assignment_id (uuid, FK → assignments)
- question_text (text)
- question_type (text) -- 'multiple_choice', 'true_false', 'short_answer'
- options (jsonb) -- { "A": "...", "B": "...", ... }
- correct_answer (text)
- points (integer)
- order_number (integer)
```

**submissions**

```sql
- id (uuid, PK)
- assignment_id (uuid, FK → assignments)
- student_id (uuid, FK → profiles)
- status (text) -- 'in_progress', 'submitted', 'verified'
- score (numeric)
- started_at (timestamp)
- submitted_at (timestamp)
- face_verified (boolean)
- suspicious_count (integer)
- tab_switch_count (integer)
```

**answers**

```sql
- id (uuid, PK)
- submission_id (uuid, FK → submissions)
- question_id (uuid, FK → questions)
- answer_text (text)
- is_correct (boolean)
```

**proctoring_events**

```sql
- id (uuid, PK)
- submission_id (uuid, FK → submissions)
- event_type (text) -- 'tab_switch', 'window_blur', etc.
- severity (text) -- 'info', 'warning', 'critical'
- metadata (jsonb)
- created_at (timestamp)
```

**proctoring_snapshots**

```sql
- id (uuid, PK)
- submission_id (uuid, FK → submissions)
- image_data (text) -- base64
- face_detected (boolean)
- created_at (timestamp)
```

### Edge Functions

**validate-seb**

```typescript
// Validation du Safe Exam Browser
POST /functions/v1/validate-seb
Body: { assignmentId, browserExamKey }
Response: { valid: boolean, message: string }
```

**validate-bek**

```typescript
// Validation du Browser Exam Key
POST / functions / v1 / validate - bek;
Body: {
  (configKey, browserExamKey);
}
Response: {
  valid: boolean;
}
```

**generate-seb-config**

```typescript
// Génération de fichier .seb
POST /functions/v1/generate-seb-config
Body: { assignmentId, examUrl }
Response: { config: XML, configKey: string }
```

**send-enrollment-email**

```typescript
// Email de bienvenue après inscription
POST / functions / v1 / send - enrollment - email;
Body: {
  (studentEmail, courseName, enrollmentCode);
}
```

**send-exam-reminder**

```typescript
// Rappel d'examen à venir
POST / functions / v1 / send - exam - reminder;
Body: {
  (studentEmail, examTitle, startDate);
}
```

**grade-submission**

```typescript
// Correction automatique
POST /functions/v1/grade-submission
Body: { submissionId }
Response: { score: number, totalPoints: number }
```

---

## 🚀 Guide d'Installation

### Prérequis

```bash
Node.js >= 18.0.0
npm >= 9.0.0
Compte Supabase (gratuit)
```

### Installation Locale

```bash
# 1. Cloner le repository
git clone <repo-url>
cd secure-proctoring-suite

# 2. Installer les dépendances
npm install

# 3. Configurer les variables d'environnement
cp .env.example .env

# Éditer .env avec vos clés Supabase :
# VITE_SUPABASE_URL=https://your-project.supabase.co
# VITE_SUPABASE_ANON_KEY=your-anon-key

# 4. Lancer le serveur de développement
npm run dev

# 5. Ouvrir http://localhost:5173
```

### Configuration Supabase

```bash
# 1. Créer un nouveau projet sur supabase.com

# 2. Exécuter les migrations (dans l'ordre)
# SQL Editor → New query → Copier/coller chaque fichier :
supabase/migrations/20260121194849_*.sql
supabase/migrations/20260123094123_*.sql
supabase/migrations/20260124100124_*.sql
supabase/migrations/20260124100418_*.sql
supabase/migrations/20260125101012_*.sql
supabase/migrations/20260225120000_enrollment_and_admin_system.sql
supabase/migrations/20260225130000_add_true_false_question_type.sql
supabase/migrations/20260225130100_add_seb_config_fields.sql
supabase/migrations/20260225140000_add_require_seb_field.sql
supabase/migrations/20260225150000_add_proctoring_snapshots.sql

# 3. Activer Realtime sur les tables
# Database → Replication → Activer pour :
- submissions
- proctoring_events
- proctoring_snapshots

# 4. Déployer les Edge Functions
cd supabase/functions
supabase functions deploy validate-seb
supabase functions deploy validate-bek
supabase functions deploy generate-seb-config
supabase functions deploy send-enrollment-email
supabase functions deploy send-exam-reminder
supabase functions deploy grade-submission
```

### Création du Premier Admin

```sql
-- Dans SQL Editor de Supabase
-- Remplacer 'your-email@example.com' par votre email

-- 1. Créer le profil
INSERT INTO profiles (id, full_name)
SELECT id, 'Admin User'
FROM auth.users
WHERE email = 'your-email@example.com';

-- 2. Attribuer le rôle admin
INSERT INTO user_roles (user_id, role)
SELECT id, 'admin'
FROM auth.users
WHERE email = 'your-email@example.com';
```

---

## 📚 Documentation par Étape

### Étape 1 : Configuration Initiale

**Fichiers :**

- `ETAPE_1_COMPLETE.md` - Documentation complète
- `ETAPE_1_DOCUMENTATION.md` - Guide technique

**Contenu :**

- Configuration Supabase
- Migrations de base de données
- Authentification
- Système de rôles

### Étape 2 : Gestion des Cours et Examens

**Fichiers :**

- `ETAPE_2_COMPLETE.md` - Documentation complète

**Contenu :**

- Création de cours
- Système d'inscription
- Création d'examens
- Types de questions (QCM, Vrai/Faux, Courte)

### Étape 3 : Détection de Fraude

**Fichiers :**

- `ETAPE_3_COMPLETE.md` - Documentation complète
- `ETAPE_3_GUIDE_TECHNIQUE.md` - Guide technique
- `ETAPE_3_DEMARRAGE_RAPIDE.md` - Guide rapide
- `DEBUG_DETECTION.md` - Dépannage

**Contenu :**

- Détection faciale avec Face-api.js
- Détection audio avec Web Audio API
- Tracking du regard
- Événements de navigation
- Snapshots webcam

### Étape 4 : Monitoring Temps Réel

**Fichiers :**

- `ETAPE_4_5_COMPLETE.md` - Documentation complète

**Contenu :**

- Proctor Dashboard avec Supabase Realtime
- StudentMonitor component
- Alertes sonores
- Fil d'événements en direct

### Étape 5 : Dashboards Analytics

**Fichiers :**

- `ETAPE_4_5_COMPLETE.md` - Documentation complète
- `ETAPE_4_5_GUIDE_RAPIDE.md` - Guide de test

**Contenu :**

- Analytics enseignant par examen
- Analytics admin global
- Export CSV
- Évaluation des risques

### Guides Supplémentaires

- `GUIDE_DEMARRAGE_RAPIDE.md` - Démarrage rapide général
- `GUIDE_SEB_RAPIDE.md` - Configuration Safe Exam Browser
- `GUIDE_REINITIALISATION.md` - Réinitialisation de la base
- `NOUVEAU_PROJET_SUPABASE.md` - Nouveau projet Supabase

---

## 👤 Guide Utilisateur

### En tant qu'Étudiant

#### 1. Inscription à un cours

1. Se connecter
2. Dashboard → Section « Mes cours »
3. Cliquer sur « Rejoindre un cours »
4. Entrer le code d'inscription fourni par l'enseignant
5. Confirmer

#### 2. Démarrer un examen

1. Dashboard → Section « Mes examens »
2. Cliquer sur « Démarrer » sur l'examen souhaité
3. **Si SEB requis** :
   - Télécharger le fichier .seb
   - Ouvrir avec Safe Exam Browser
4. **Si biométrie requise** :
   - Autoriser la webcam
   - Capturer son visage
   - Attendre la vérification
5. Répondre aux questions
6. Cliquer sur « Soumettre l'examen »
7. Confirmer la soumission

#### 3. Consulter les résultats

1. Dashboard → Section « Mes examens »
2. Cliquer sur « Voir les résultats »
3. Consulter le score et les réponses

### En tant qu'Enseignant

#### 1. Créer un cours

1. Dashboard Enseignant
2. Cliquer sur « Créer un nouveau cours »
3. Remplir : Titre, Code, Description
4. **Note** : Le code d'inscription est généré automatiquement

#### 2. Créer un examen

1. Cliquer sur « Gérer » le cours
2. Cliquer sur « Créer un Examen »
3. Remplir :
   - Titre
   - Description
   - Date de début / fin
   - Durée en minutes
4. Activer/désactiver :
   - Surveillance biométrique
   - Safe Exam Browser (SEB)
5. Ajouter des questions :
   - Choix multiples (QCM)
   - Vrai/Faux
   - Réponse courte
6. Pour chaque question :
   - Texte de la question
   - Options (si QCM)
   - Bonne réponse
   - Points
7. Sauvegarder

#### 3. Surveiller un examen en direct

1. Gérer l'examen
2. Cliquer sur « Monitoring Live »
3. Observer :
   - Statistiques en direct
   - Liste des étudiants actifs
   - Fil d'événements
4. Cliquer sur un étudiant pour voir :
   - Snapshots webcam
   - Timeline d'événements

#### 4. Analyser les résultats

1. Gérer l'examen
2. Cliquer sur « Analytics »
3. Consulter :
   - Statistiques globales
   - Événements par type
   - Tableau des résultats
   - Niveaux de risque
4. Exporter en CSV si besoin

### En tant qu'Administrateur

#### 1. Gérer les utilisateurs

1. Dashboard Admin
2. Onglet « Gestion des utilisateurs »
3. Voir la liste complète
4. Modifier les rôles :
   - Student
   - Professor
   - Admin

#### 2. Consulter les analytics globales

1. Dashboard Admin
2. Cliquer sur « Analytics Globales »
3. Observer :
   - Total examens
   - Étudiants actifs
   - Score moyen global
   - Alertes critiques
4. Accéder au monitoring ou analytics d'un examen spécifique

---

## 🐛 Dépannage

### Problèmes Communs

#### La webcam ne fonctionne pas

**Symptômes :** Écran noir, pas de flux vidéo

**Solutions :**

1. Vérifier les permissions du navigateur (icône caméra dans la barre d'adresse)
2. Essayer un autre navigateur (Chrome recommandé)
3. Vérifier que la webcam n'est pas utilisée par une autre application
4. Redémarrer le navigateur

#### Face-api.js ne charge pas

**Symptômes :** `loadModels()` échoue, erreur de chargement

**Solutions :**

1. Vérifier que `/public/models/` contient les fichiers de modèles
2. Vérifier la connexion internet (modèles téléchargés depuis CDN)
3. Console : `localStorage.clear()` puis rafraîchir
4. Essayer en mode navigation privée

#### Les événements ne sont pas détectés

**Symptômes :** Aucun événement dans la base de données

**Solutions :**

1. Ouvrir la console (F12) et chercher `[AUDIO DEBUG]` ou `[FACE DEBUG]`
2. Vérifier que le debug panel s'affiche (coin bas-gauche)
3. Voir `DEBUG_DETECTION.md` pour le guide complet
4. Vérifier les permissions RLS sur `proctoring_events`

#### Supabase Realtime ne fonctionne pas

**Symptômes :** Pas de mises à jour en temps réel dans le dashboard

**Solutions :**

1. Vérifier que Realtime est activé dans Supabase (Database → Replication)
2. Vérifier la console : erreurs de subscription
3. Vérifier les permissions RLS (permettre SELECT pour broadcasts)
4. Redémarrer le serveur de développement

#### L'export CSV est vide

**Symptômes :** Fichier téléchargé mais sans données

**Solutions :**

1. Vérifier qu'il y a des soumissions terminées
2. Vérifier la console pour erreurs de requête
3. Rafraîchir la page et réessayer
4. Vérifier les permissions RLS

### Logs de Debug

#### Activer les logs détaillés

Dans `src/pages/ExamSession.tsx`, le debug panel affiche :

- État audio (Started / Stopped)
- Volume en pourcentage
- Nombre de visages détectés
- Direction du regard

#### Console Browser

```javascript
// Filtrer par type de log
[AUDIO DEBUG] - Logs de détection audio
[FACE DEBUG] - Logs de détection faciale
[GAZE DEBUG] - Logs de tracking du regard
[EVENT] - Logs d'événements enregistrés
```

### Réinitialisation Complète

Si tout est cassé, voir `GUIDE_REINITIALISATION.md` pour :

1. Réinitialiser la base de données
2. Supprimer les données locales
3. Recréer le projet Supabase

---

## 🚀 Évolutions Futures

### Priorité Haute

- [ ] **Tests automatisés** : Jest + React Testing Library
- [ ] **Graphiques visuels** : Chart.js ou Recharts pour analytics
- [ ] **Notifications push** : Service worker pour alertes hors application
- [ ] **Performance** : Optimisation des requêtes Supabase
- [ ] **Accessibilité** : Support WCAG 2.1 niveau AA

### Priorité Moyenne

- [ ] **Modes sombres** : Toggle light/dark mode
- [ ] **Internationalisation** : Support multi-langues (i18n)
- [ ] **Export PDF** : Génération de rapports PDF
- [ ] **Webhooks** : Notifications externes (Discord, Slack)
- [ ] **API REST** : Intégration avec d'autres systèmes

### Priorité Basse

- [ ] **Application mobile** : React Native ou Progressive Web App
- [ ] **Machine Learning** : Détection d'anomalies comportementales
- [ ] **Reconnaissance vocale** : Transcription de l'audio
- [ ] **Analyse émotionnelle** : Détection du stress via expressions faciales
- [ ] **Blockchain** : Certificats infalsifiables

---

## 📝 Licence & Crédits

### Technologies Utilisées

- **React** - MIT License
- **TypeScript** - Apache 2.0
- **Supabase** - Apache 2.0
- **Tailwind CSS** - MIT License
- **Shadcn/ui** - MIT License
- **Face-api.js** - MIT License
- **Framer Motion** - MIT License

### Auteurs

Développé dans le cadre d'un projet de **Veille Technologique** - INGC3 2025-2026

---

## 📞 Support

Pour toute question ou problème :

1. Consulter la documentation appropriée
2. Vérifier les fichiers de dépannage (`DEBUG_*.md`)
3. Rechercher dans les Issues GitHub
4. Ouvrir une nouvelle Issue avec :
   - Description du problème
   - Étapes pour reproduire
   - Logs de console
   - Screenshots si pertinents

---

## 🎯 Résumé

**Secure Proctoring Suite** est une plateforme complète et robuste offrant :

✅ Authentification sécurisée multi-rôles  
✅ Gestion complète de cours et examens  
✅ Détection de fraude par IA (visage + audio + regard)  
✅ Monitoring en temps réel avec Supabase Realtime  
✅ Analytics détaillées (enseignant + admin)  
✅ Safe Exam Browser integration  
✅ Export de données (CSV)  
✅ Documentation extensive

**Le projet est maintenant complet et prêt pour la production ! 🎉**

---

_Dernière mise à jour : Janvier 2026_
