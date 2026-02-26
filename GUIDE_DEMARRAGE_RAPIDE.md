# 🚀 Guide de démarrage rapide - Étape 1

## ⚠️ Réinitialiser la base de données (Recommencer à zéro)

### Option 1 : Environnement local (recommandé pour développement)

```bash
# Réinitialiser complètement la base de données locale
supabase db reset

# Cette commande va :
# - Supprimer toutes les données
# - Réappliquer toutes les migrations depuis le début
# - Recréer les tables, fonctions, triggers, etc.
```

### Option 2 : Environnement distant/production (Supabase Cloud)

⚠️ **DANGER : Cette opération est IRRÉVERSIBLE et supprimera toutes les données !**

#### Méthode complète via SQL Editor :

```sql
-- 1. Désactiver temporairement RLS pour pouvoir tout supprimer
ALTER TABLE IF EXISTS public.proctoring_events DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.student_answers DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.submissions DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.answers DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.questions DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.assignments DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.notifications DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.course_enrollments DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.courses DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.user_roles DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.profiles DISABLE ROW LEVEL SECURITY;

-- 2. Supprimer toutes les données des tables (dans l'ordre des dépendances)
TRUNCATE TABLE public.proctoring_events CASCADE;
TRUNCATE TABLE public.student_answers CASCADE;
TRUNCATE TABLE public.submissions CASCADE;
TRUNCATE TABLE public.answers CASCADE;
TRUNCATE TABLE public.questions CASCADE;
TRUNCATE TABLE public.assignments CASCADE;
TRUNCATE TABLE public.notifications CASCADE;
TRUNCATE TABLE public.course_enrollments CASCADE;
TRUNCATE TABLE public.courses CASCADE;
TRUNCATE TABLE public.user_roles CASCADE;
TRUNCATE TABLE public.profiles CASCADE;

-- 3. Supprimer les utilisateurs de auth.users
DELETE FROM auth.users;

-- 4. Réactiver RLS
ALTER TABLE public.proctoring_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 5. Réinitialiser les séquences (compteurs auto-increment)
-- Pas nécessaire car nous utilisons UUID

-- Message de confirmation
SELECT 'Base de données réinitialisée avec succès !' as status;
```

#### Méthode alternative : Supprimer et recréer le schéma public

```sql
-- ATTENTION : Cela supprime TOUT y compris les tables, fonctions, triggers !
DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
GRANT ALL ON SCHEMA public TO postgres;
GRANT ALL ON SCHEMA public TO public;

-- Ensuite, réappliquer TOUTES les migrations depuis le début
-- Via le Dashboard : SQL Editor → Exécuter chaque fichier de migration dans l'ordre
```

### Option 3 : Réinitialiser uniquement les données (garder la structure)

```sql
-- Vider toutes les tables mais garder la structure
TRUNCATE TABLE
  public.proctoring_events,
  public.student_answers,
  public.submissions,
  public.answers,
  public.questions,
  public.assignments,
  public.notifications,
  public.course_enrollments,
  public.courses,
  public.user_roles,
  public.profiles
CASCADE;

-- Supprimer les utilisateurs auth
DELETE FROM auth.users;

SELECT 'Toutes les données ont été supprimées. Structure conservée.' as status;
```

### Après la réinitialisation

1. **Créer un nouveau compte utilisateur** via l'interface `/auth`
2. **Le promouvoir en admin** :
   ```sql
   INSERT INTO user_roles (user_id, role)
   SELECT id, 'admin'
   FROM auth.users
   WHERE email = 'votre@email.com';
   ```
3. **Tester l'accès** au dashboard admin

---

## Configuration initiale

### 1. Appliquer la migration de base de données

```bash
# Option 1 : Via Supabase CLI (recommandé)
cd supabase
supabase db push

# Option 2 : Via le Dashboard Supabase
# 1. Ouvrir https://app.supabase.com
# 2. Sélectionner votre projet
# 3. Aller dans "SQL Editor"
# 4. Copier-coller le contenu de supabase/migrations/20260225120000_enrollment_and_admin_system.sql
# 5. Exécuter
```

### 2. Configurer les variables d'environnement pour les Edge Functions

Dans le Dashboard Supabase :

1. Aller dans **Settings** → **Edge Functions**
2. Ajouter ces secrets :

```
RESEND_API_KEY=re_your_resend_key_here
```

### 3. Déployer l'Edge Function d'envoi d'emails

```bash
# S'assurer d'être connecté à Supabase
supabase login

# Déployer la fonction
supabase functions deploy send-enrollment-email
```

### 4. Créer le premier administrateur

```sql
-- Dans SQL Editor du Dashboard Supabase
-- Remplacer 'YOUR_USER_UUID' par votre UUID utilisateur

-- Option 1 : Si vous connaissez votre UUID
INSERT INTO user_roles (user_id, role)
VALUES ('YOUR_USER_UUID', 'admin');

-- Option 2 : Si vous connaissez votre email
INSERT INTO user_roles (user_id, role)
SELECT id, 'admin'
FROM auth.users
WHERE email = 'votre.email@example.com';
```

**Pour trouver votre UUID :**

```sql
SELECT id, email FROM auth.users WHERE email = 'votre.email@example.com';
```

## 🧪 Tests du système

### Test 1 : Vérifier l'accès Admin

1. Connectez-vous avec le compte admin
2. Accédez à `/dashboard`
3. Vous devriez voir un bouton **"Dashboard Admin"** en haut à droite
4. Cliquez dessus pour accéder à `/admin`
5. Vérifiez que vous voyez :
   - Les statistiques globales
   - La liste des utilisateurs
   - Les options de gestion des rôles

### Test 2 : Créer un enseignant

**Via l'interface Admin :**

1. Aller sur `/admin`
2. Dans la liste des utilisateurs, trouver l'utilisateur à promouvoir
3. Cliquer sur les trois points (menu)
4. Sélectionner "Ajouter un rôle" → "Enseignant"

**Via SQL :**

```sql
INSERT INTO user_roles (user_id, role)
SELECT id, 'professor'
FROM auth.users
WHERE email = 'enseignant@example.com';
```

### Test 3 : Créer un cours (en tant qu'enseignant)

1. Se connecter avec un compte enseignant
2. Aller sur `/teacher`
3. Cliquer sur "Créer un cours"
4. Remplir le formulaire
5. Après création, noter le **code d'accès** affiché (6 caractères)

### Test 4 : Inscription d'un étudiant

1. Se connecter avec un compte étudiant (ou créer un nouveau compte)
2. Aller sur `/dashboard`
3. Cliquer sur "Rejoindre un cours"
4. Entrer le code d'accès du cours
5. Vérifier :
   - Message de confirmation
   - Notification dans la cloche
   - Email de bienvenue reçu (vérifier spam si nécessaire)

### Test 5 : Vérifier les notifications

**Pour l'étudiant :**

1. Cliquer sur l'icône de cloche en haut à droite
2. Une notification "Inscription confirmée" devrait apparaître

**Pour l'enseignant :**

1. Se connecter avec le compte enseignant
2. Cliquer sur la cloche
3. Une notification "Nouvelle inscription" devrait apparaître

## 📧 Configuration de Resend (pour les emails)

### Étape 1 : Créer un compte Resend

1. Aller sur [resend.com](https://resend.com)
2. S'inscrire gratuitement
3. Obtenir une clé API

### Étape 2 : Configurer un domaine (optionnel mais recommandé)

1. Dans Resend, aller dans **Domains**
2. Ajouter votre domaine
3. Configurer les enregistrements DNS (SPF, DKIM, etc.)

**Pour les tests :** Resend fournit un domaine de test par défaut

### Étape 3 : Personnaliser l'expéditeur

Dans `supabase/functions/send-enrollment-email/index.ts`, ligne 177 :

```typescript
from: "Votre Plateforme <noreply@votredomaine.com>",
```

## 🔍 Vérifications importantes

### Vérifier que la migration a bien été appliquée

```sql
-- Vérifier l'existence des nouvelles fonctions
SELECT routine_name
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_name IN (
    'get_all_users_for_admin',
    'admin_update_user_role',
    'admin_delete_user_account'
  );

-- Devrait retourner 3 lignes
```

### Vérifier les policies RLS

```sql
-- Lister toutes les policies pour user_roles
SELECT * FROM pg_policies WHERE tablename = 'user_roles';

-- Devrait montrer des policies incluant "Admins can manage roles"
```

### Vérifier que l'Edge Function est déployée

```bash
supabase functions list
```

Devrait afficher `send-enrollment-email` dans la liste.

## 🛠️ Commandes utiles

### Régénérer les types TypeScript

```bash
# Depuis la racine du projet
supabase gen types typescript --project-id YOUR_PROJECT_ID > src/integrations/supabase/types.ts
```

### Voir les logs de l'Edge Function

```bash
# Logs en temps réel
supabase functions logs send-enrollment-email --tail

# Ou via le Dashboard
# Functions → send-enrollment-email → Logs
```

## 📊 Requêtes SQL utiles

### Voir tous les utilisateurs avec leurs rôles

```sql
SELECT
  p.email,
  p.first_name,
  p.last_name,
  ARRAY_AGG(ur.role) as roles
FROM profiles p
LEFT JOIN user_roles ur ON p.user_id = ur.user_id
GROUP BY p.id, p.email, p.first_name, p.last_name;
```

### Voir tous les cours avec leurs codes d'accès

```sql
SELECT
  c.title,
  c.access_code,
  p.first_name || ' ' || p.last_name as professor_name,
  COUNT(ce.id) as students_count
FROM courses c
JOIN profiles p ON c.professor_id = p.user_id
LEFT JOIN course_enrollments ce ON c.id = ce.course_id
GROUP BY c.id, c.title, c.access_code, p.first_name, p.last_name;
```

### Voir toutes les inscriptions récentes

```sql
SELECT
  p.email as student_email,
  c.title as course_title,
  ce.enrolled_at
FROM course_enrollments ce
JOIN profiles p ON ce.student_id = p.user_id
JOIN courses c ON ce.course_id = c.id
ORDER BY ce.enrolled_at DESC
LIMIT 10;
```

## 🐛 Problèmes courants et solutions

### "Access denied. Admin role required"

**Cause :** L'utilisateur n'a pas le rôle admin.

**Solution :**

```sql
INSERT INTO user_roles (user_id, role)
VALUES ('YOUR_USER_ID', 'admin');
```

### Les emails ne sont pas envoyés

**Causes possibles :**

1. Clé API Resend non configurée
2. Edge Function non déployée
3. Limite d'envoi Resend atteinte (plan gratuit)

**Solutions :**

```bash
# Vérifier les logs
supabase functions logs send-enrollment-email --tail

# Redéployer la fonction
supabase functions deploy send-enrollment-email

# Vérifier la configuration
supabase secrets list
```

### "Function not found: get_all_users_for_admin"

**Cause :** La migration n'a pas été appliquée correctement.

**Solution :**

```bash
# Réappliquer la migration
supabase db push

# Ou l'exécuter manuellement via SQL Editor
```

### Erreurs TypeScript avec les nouvelles fonctions RPC

**Cause :** Les types TypeScript ne sont pas à jour.

**Solution :**

```bash
# Régénérer les types
supabase gen types typescript --project-id YOUR_PROJECT_ID > src/integrations/supabase/types.ts
```

Note : En attendant, les `@ts-ignore` dans le code permettent de continuer à travailler.

### Le bouton "Dashboard Admin" ne s'affiche pas

**Causes possibles :**

1. L'utilisateur n'a pas le rôle admin
2. Le cache du navigateur
3. State React non mis à jour

**Solutions :**

1. Vérifier le rôle dans la base de données
2. Faire un hard refresh (Ctrl+Shift+R)
3. Se déconnecter et se reconnecter

## 📝 Checklist avant de passer à l'étape 2

- [ ] Migration appliquée avec succès
- [ ] Au moins un admin créé
- [ ] Au moins un enseignant créé
- [ ] Dashboard admin accessible à `/admin`
- [ ] Edge Function déployée
- [ ] Configuration Resend effectuée
- [ ] Test d'inscription à un cours réussi
- [ ] Email de confirmation reçu
- [ ] Notifications fonctionnelles
- [ ] Tous les rôles testés (admin, enseignant, étudiant)

## 🎯 Ressources supplémentaires

- [Documentation Supabase](https://supabase.com/docs)
- [Documentation Resend](https://resend.com/docs)
- [Documentation complète](./ETAPE_1_DOCUMENTATION.md)

---

**Besoin d'aide ?** Consultez les logs :

- Browser Console (F12) pour les erreurs frontend
- Supabase Dashboard → Logs pour les erreurs backend
- Edge Functions → Logs pour les erreurs d'envoi d'email
