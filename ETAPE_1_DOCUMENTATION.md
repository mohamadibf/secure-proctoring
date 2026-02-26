# Étape 1 : Système de Gestion des Membres & Authentification

## 📋 Vue d'ensemble

Cette documentation décrit l'implémentation complète du système d'authentification avec RBAC (Role-Based Access Control) pour la plateforme Secure Proctoring Suite.

## 🎯 Fonctionnalités implémentées

### 1. Système RBAC (Role-Based Access Control)

Trois rôles principaux ont été configurés :

#### 👔 **Administrateur**

- ✅ Accès complet à la plateforme
- ✅ Gestion des utilisateurs (ajout, modification, suppression)
- ✅ Attribution et révocation des rôles
- ✅ Visualisation de toutes les statistiques
- ✅ Dashboard admin dédié avec interface de gestion

#### 👨‍🏫 **Enseignant (Professor)**

- ✅ Création et gestion de cours
- ✅ Génération automatique de codes d'invitation uniques (6 caractères alphanumériques)
- ✅ Création et gestion d'examens
- ✅ Surveillance en temps réel des examens
- ✅ Notation et analyse des résultats
- ✅ Visualisation des inscriptions à leurs cours

#### 👨‍🎓 **Étudiant**

- ✅ Inscription aux cours via code d'invitation
- ✅ Réception automatique d'emails de confirmation
- ✅ Configuration de la biométrie faciale
- ✅ Passage d'examens avec surveillance
- ✅ Consultation des résultats

---

## 🗄️ Architecture de la base de données

### Tables principales

#### **profiles**

```sql
- id: UUID (PK)
- user_id: UUID (FK → auth.users)
- email: TEXT
- first_name: TEXT
- last_name: TEXT
- face_descriptor: JSONB
- face_registered_at: TIMESTAMPTZ
- created_at, updated_at: TIMESTAMPTZ
```

#### **user_roles**

```sql
- id: UUID (PK)
- user_id: UUID (FK → auth.users)
- role: app_role (ENUM: admin, professor, student)
- created_at: TIMESTAMPTZ
- UNIQUE(user_id, role) - Un utilisateur peut avoir plusieurs rôles
```

#### **courses**

```sql
- id: UUID (PK)
- title: TEXT
- description: TEXT
- professor_id: UUID (FK → auth.users)
- access_code: TEXT (UNIQUE, auto-généré)
- created_at, updated_at: TIMESTAMPTZ
```

#### **course_enrollments**

```sql
- id: UUID (PK)
- course_id: UUID (FK → courses)
- student_id: UUID (FK → auth.users)
- enrolled_at: TIMESTAMPTZ
- UNIQUE(course_id, student_id)
```

#### **assignments** (examens)

```sql
- id: UUID (PK)
- title: TEXT
- course_id: UUID (FK → courses)
- professor_id: UUID (FK → auth.users)
- start_date_time, end_date_time: TIMESTAMPTZ
- duration_minutes: INT
- require_webcam, require_face_verification: BOOLEAN
- Et autres paramètres de configuration
```

#### **notifications**

```sql
- id: UUID (PK)
- user_id: UUID (FK → auth.users)
- title: TEXT
- message: TEXT
- type: TEXT (info, success, warning, error)
- is_read: BOOLEAN
- related_id: UUID (optionnel)
- created_at: TIMESTAMPTZ
```

---

## 🔐 Row Level Security (RLS) Policies

### Policies pour les admins

- ✅ Lecture de tous les profils
- ✅ Gestion complète des rôles (INSERT, UPDATE, DELETE)
- ✅ Modification des profils utilisateurs

### Policies pour les enseignants

- ✅ Création de cours (avec contrainte professor_id)
- ✅ Gestion de leurs propres cours
- ✅ Visualisation des inscriptions à leurs cours
- ✅ Création et gestion de leurs examens

### Policies pour les étudiants

- ✅ Lecture de leur propre profil
- ✅ Inscription aux cours (self-enrollment)
- ✅ Visualisation de leurs inscriptions
- ✅ Passage d'examens

---

## 🛠️ Fonctions PostgreSQL créées

### `has_role(user_id UUID, role app_role) → BOOLEAN`

Fonction de sécurité pour vérifier si un utilisateur possède un rôle spécifique.

### `get_all_users_for_admin() → TABLE`

Retourne tous les utilisateurs avec leurs statistiques (admin uniquement).

```sql
Retourne:
  - id, user_id, email, first_name, last_name
  - roles[] (array des rôles)
  - enrolled_courses_count
  - created_courses_count
  - submissions_count
```

### `admin_update_user_role(target_user_id UUID, new_role app_role, add_role BOOLEAN)`

Ajoute ou retire un rôle d'un utilisateur (admin uniquement).

### `admin_delete_user_account(target_user_id UUID)`

Supprime un compte utilisateur (admin uniquement).
⚠️ Protection : Impossible de supprimer le dernier admin.

### `handle_new_user()` - Trigger

Créé automatiquement lors de l'inscription :

- Un profil dans `profiles`
- Un rôle par défaut `student` dans `user_roles`

### `create_enrollment_notification()` - Trigger

Créé des notifications :

- Pour l'étudiant : confirmation d'inscription
- Pour l'enseignant : notification de nouvelle inscription

### `generate_access_code() → TEXT`

Génère un code d'accès unique de 6 caractères pour les cours.

---

## 📧 Système d'envoi d'emails

### Edge Function : `send-enrollment-email`

**Localisation :** `supabase/functions/send-enrollment-email/index.ts`

**Fonctionnalité :**

- Envoi automatique d'un email de bienvenue lors de l'inscription à un cours
- Email HTML responsive avec design moderne
- Informations incluses :
  - Titre et description du cours
  - Nom de l'enseignant
  - Liste des examens à venir (max 3)
  - Lien vers le dashboard
  - Rappel de configuration biométrique

**Service utilisé :** Resend API

**Configuration requise :**

```env
RESEND_API_KEY=your_resend_api_key
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

**Appel depuis le client :**

```typescript
await supabase.functions.invoke("send-enrollment-email", {
  body: {
    studentId: user.id,
    courseId: course.id,
  },
});
```

---

## 🎨 Composants React créés

### 1. `useAuth` Hook personnalisé

**Localisation :** `src/hooks/useAuth.ts`

**Fonctionnalités :**

```typescript
interface UseAuthReturn {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  roles: AppRole[];
  isLoading: boolean;
  isAuthenticated: boolean;
  hasRole: (role: AppRole) => boolean;
  isAdmin: boolean;
  isProfessor: boolean;
  isStudent: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}
```

**Utilisation :**

```typescript
import { useAuth } from "@/hooks/useAuth";

const MyComponent = () => {
  const { isAdmin, user, signOut } = useAuth();

  if (isAdmin) {
    // Afficher contenu admin
  }
};
```

### 2. `UserManagementTable` Component

**Localisation :** `src/components/admin/UserManagementTable.tsx`

**Fonctionnalités :**

- ✅ Liste complète des utilisateurs avec recherche
- ✅ Affichage des rôles avec badges colorés
- ✅ Ajout/retrait de rôles via menu dropdown
- ✅ Suppression d'utilisateurs avec confirmation
- ✅ Affichage des statistiques (cours, examens, biométrie)
- ✅ Filtrage en temps réel

### 3. `AdminDashboard` Page

**Localisation :** `src/pages/AdminDashboard.tsx`

**Sections :**

- 📊 Statistiques globales (utilisateurs, cours, examens, soumissions)
- 👥 Gestion des utilisateurs (via UserManagementTable)
- 🔐 Documentation des rôles et permissions
- 🔒 Protection par vérification du rôle admin

### 4. `JoinCourseDialog` Component (amélioré)

**Localisation :** `src/components/student/JoinCourseDialog.tsx`

**Améliorations :**

- ✅ Appel automatique de l'edge function d'envoi d'email
- ✅ Animation de confirmation d'inscription
- ✅ Validation du code d'accès
- ✅ Vérification des doublons

---

## 🚀 Routes ajoutées

```typescript
// App.tsx
<Route path="/admin" element={<AdminDashboard />} />
<Route path="/admin/roles" element={<AdminRoleManager />} />
```

**Accès :**

- `/admin` - Dashboard admin complet (nouveau)
- `/admin/roles` - Gestionnaire de rôles (existant, amélioré)
- `/dashboard` - Dashboard étudiant avec bouton admin si applicable

---

## 📝 Migration SQL

### Fichier : `20260225120000_enrollment_and_admin_system.sql`

**Contenu :**

1. Policies RLS pour les admins
2. Fonctions PostgreSQL pour la gestion des utilisateurs
3. Trigger de création de notifications d'inscription
4. Indexes pour optimiser les performances
5. Documentation des fonctions

**Application de la migration :**

```bash
# Avec l'outil Supabase CLI
supabase db push

# Ou depuis le dashboard Supabase
# SQL Editor → Exécuter le contenu de la migration
```

---

## 🔧 Configuration requise

### 1. Variables d'environnement Supabase

Dans le dashboard Supabase → Settings → API :

```env
# Pour les Edge Functions
RESEND_API_KEY=re_xxxxxxxxxxxxx
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJxxxxxxxxxxxxx
```

### 2. Configuration Resend

1. Créer un compte sur [resend.com](https://resend.com)
2. Obtenir une clé API
3. Vérifier un domaine (ou utiliser le domaine de test)
4. Ajouter la clé dans les variables d'environnement Supabase

### 3. Déploiement des Edge Functions

```bash
# Se connecter à Supabase
supabase login

# Déployer la fonction
supabase functions deploy send-enrollment-email
```

---

## 🧪 Tests recommandés

### Test 1 : Création d'admin

```sql
-- Dans SQL Editor
INSERT INTO user_roles (user_id, role)
VALUES ('YOUR_USER_ID', 'admin');
```

### Test 2 : Inscription à un cours

1. Créer un cours en tant qu'enseignant
2. Noter le code d'accès généré
3. Se connecter en tant qu'étudiant
4. Utiliser le code pour rejoindre le cours
5. Vérifier la réception de l'email

### Test 3 : Gestion des utilisateurs

1. Se connecter en tant qu'admin
2. Accéder à `/admin`
3. Rechercher un utilisateur
4. Ajouter/retirer des rôles
5. Vérifier les changements

---

## 📊 Flux d'inscription étudiant

```mermaid
graph TD
    A[Étudiant reçoit code d'accès] --> B[Entre le code dans JoinCourseDialog]
    B --> C{Code valide?}
    C -->|Non| D[Message d'erreur]
    C -->|Oui| E{Déjà inscrit?}
    E -->|Oui| F[Message: déjà inscrit]
    E -->|Non| G[Insertion dans course_enrollments]
    G --> H[Trigger: create_enrollment_notification]
    H --> I[Notification en base de données]
    G --> J[Appel Edge Function send-enrollment-email]
    J --> K[Email via Resend]
    K --> L[Confirmation à l'étudiant]
```

---

## 🎓 Flux de création de cours

```mermaid
graph TD
    A[Enseignant crée un cours] --> B[Génération auto du code d'accès]
    B --> C[Code unique de 6 caractères]
    C --> D[Affichage du code dans CourseAccessCode]
    D --> E[Enseignant partage le code]
    E --> F[Étudiants utilisent le code]
```

---

## 🛡️ Sécurité implémentée

### Au niveau base de données

- ✅ RLS activé sur toutes les tables
- ✅ Policies spécifiques par rôle
- ✅ Fonctions SECURITY DEFINER pour actions sensibles
- ✅ Triggers pour automatisation sécurisée

### Au niveau application

- ✅ Vérification des rôles côté client
- ✅ Protection des routes admin
- ✅ Validation des permissions avant actions
- ✅ Messages d'erreur informatifs

### Au niveau email

- ✅ Service Role Key stockée côté serveur uniquement
- ✅ Validation des IDs utilisateur et cours
- ✅ Gestion d'erreur sans bloquer l'inscription

---

## 📈 Statistiques disponibles (Dashboard Admin)

- 👥 **Nombre total d'utilisateurs**
- 📚 **Nombre de cours créés**
- 📝 **Nombre d'examens**
- 📊 **Nombre de soumissions**
- 🔢 **Répartition par rôle** (admins, enseignants, étudiants)

---

## 🔄 Prochaines étapes suggérées

1. **Régénérer les types TypeScript Supabase**

   ```bash
   supabase gen types typescript --local > src/integrations/supabase/types.ts
   ```

2. **Ajouter des tests unitaires**
   - Tests des fonctions RPC
   - Tests des composants React
   - Tests d'intégration des flux

3. **Améliorer l'UI**
   - Pagination pour la liste des utilisateurs
   - Filtres avancés (par rôle, date d'inscription)
   - Export des données en CSV

4. **Monitoring**
   - Logs des actions admin
   - Tracking des inscriptions
   - Alertes sur activités suspectes

5. **Notifications push**
   - Notifications temps réel lors de nouvelles inscriptions
   - Alertes pour les enseignants

---

## 🐛 Dépannage

### Les fonctions RPC ne sont pas reconnues

**Solution :** Appliquer la migration SQL et régénérer les types TypeScript.

### Les emails ne sont pas envoyés

**Solutions :**

1. Vérifier la clé API Resend
2. Vérifier les logs de l'Edge Function
3. S'assurer que la fonction est déployée

### Erreur "Access denied" pour un admin

**Solutions :**

1. Vérifier que le rôle est bien dans `user_roles`
2. Rafraîchir la session (`signOut` puis `signIn`)
3. Vérifier les policies RLS

### Problèmes de performance avec beaucoup d'utilisateurs

**Solutions :**

1. Ajouter des indexes supplémentaires
2. Implémenter la pagination
3. Utiliser le cache côté client

---

## 📞 Support

Pour toute question ou problème :

- Consulter la documentation Supabase
- Vérifier les logs dans le dashboard Supabase
- Examiner les erreurs dans la console navigateur

---

## ✅ Checklist de déploiement

- [ ] Migration SQL appliquée
- [ ] Variables d'environnement configurées
- [ ] Edge Function déployée
- [ ] Premier admin créé manuellement
- [ ] Premier cours de test créé
- [ ] Inscription de test effectuée
- [ ] Email de test reçu
- [ ] Dashboard admin accessible
- [ ] Types TypeScript régénérés

---

## 📄 Licence

Ce système fait partie du projet Secure Proctoring Suite.

---

**Date de création :** 25 février 2026  
**Version :** 1.0.0  
**Auteur :** Lead Développeur Fullstack
