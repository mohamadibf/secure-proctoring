# 🔄 Guide de Réinitialisation de la Base de Données

## ⚠️ ATTENTION IMPORTANTE

**La réinitialisation supprimera TOUTES les données de votre base de données :**

- ❌ Tous les utilisateurs (comptes)
- ❌ Tous les cours
- ❌ Tous les examens
- ❌ Toutes les inscriptions
- ❌ Tous les résultats
- ❌ Toutes les notifications

**Cette opération est IRRÉVERSIBLE !**

---

## 🎯 Quand réinitialiser ?

Réinitialisez la base de données lorsque :

- ✅ Vous voulez repartir de zéro pour le développement
- ✅ Vous avez fait des erreurs dans les données de test
- ✅ Vous voulez tester le processus d'installation complet
- ✅ Vous avez corrompu des données en développement

❌ **NE JAMAIS réinitialiser en production** sans sauvegarde complète !

---

## 🚀 Méthode 1 : Environnement Local (Recommandé)

### Prérequis

- Supabase CLI installé
- Projet configuré localement

### Commande unique

```bash
# Depuis la racine du projet
supabase db reset
```

### Ce qui se passe

1. ✓ Toutes les données sont supprimées
2. ✓ Toutes les migrations sont réappliquées automatiquement
3. ✓ Les fonctions, triggers, et policies sont recréés
4. ✓ La base est prête à l'utilisation

### Avantages

- ⚡ Rapide (quelques secondes)
- 🔒 Sûr (environnement local)
- ♻️ Reproductible
- 🎯 Garantit la cohérence avec les migrations

---

## 🌐 Méthode 2 : Environnement Distant (Production/Staging)

### ⚠️ Précautions obligatoires

1. **Sauvegarder vos données** (si nécessaire)

   ```bash
   # Export via Supabase CLI
   supabase db dump -f backup_$(date +%Y%m%d_%H%M%S).sql
   ```

2. **Prévenir les utilisateurs** si le système est en production

3. **Double vérification** : Êtes-vous sur le bon projet ?

### Option A : Script SQL Automatique (Recommandé)

1. Ouvrir le Dashboard Supabase : https://app.supabase.com
2. Sélectionner votre projet
3. Aller dans **SQL Editor**
4. Cliquer sur **"New query"**
5. Copier-coller le contenu de `supabase/RESET_DATABASE.sql`
6. Cliquer sur **"Run"**
7. Vérifier les messages de confirmation

Le script affichera la progression :

```
✓ RLS désactivé temporairement
✓ Table proctoring_events vidée
✓ Table student_answers vidée
...
✓ RLS réactivé
========================================
   RÉINITIALISATION TERMINÉE AVEC SUCCÈS
========================================
```

### Option B : Commandes SQL Manuelles

Si vous préférez contrôler chaque étape :

#### Étape 1 : Vider les données

```sql
-- Désactiver RLS
ALTER TABLE public.proctoring_events DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_answers DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.answers DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_enrollments DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles DISABLE ROW LEVEL SECURITY;

-- Vider les tables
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

-- Supprimer les utilisateurs
DELETE FROM auth.users;

-- Réactiver RLS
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
```

#### Étape 2 : Vérifier

```sql
SELECT
  'auth.users' as table_name,
  COUNT(*) as count
FROM auth.users
UNION ALL
SELECT 'profiles', COUNT(*) FROM public.profiles
UNION ALL
SELECT 'user_roles', COUNT(*) FROM public.user_roles
UNION ALL
SELECT 'courses', COUNT(*) FROM public.courses
UNION ALL
SELECT 'course_enrollments', COUNT(*) FROM public.course_enrollments
UNION ALL
SELECT 'assignments', COUNT(*) FROM public.assignments;

-- Tous les compteurs doivent être à 0
```

---

## 🔧 Méthode 3 : Réinitialisation Partielle

### Garder la structure, supprimer uniquement les données

```sql
-- Vider seulement les données, garder tables/fonctions/triggers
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

DELETE FROM auth.users;
```

### Garder certains utilisateurs admin

```sql
-- Vider les données mais garder les admins
WITH admin_users AS (
  SELECT user_id FROM public.user_roles WHERE role = 'admin'
)
DELETE FROM auth.users
WHERE id NOT IN (SELECT user_id FROM admin_users);

-- Puis nettoyer les autres tables
TRUNCATE TABLE
  public.proctoring_events,
  public.student_answers,
  public.submissions,
  public.answers,
  public.questions,
  public.assignments,
  public.notifications,
  public.course_enrollments,
  public.courses
CASCADE;
```

---

## ✅ Après la réinitialisation

### 1. Vérifier que tout est à zéro

```sql
-- Cette requête doit retourner 0 partout
SELECT
  (SELECT COUNT(*) FROM auth.users) as users,
  (SELECT COUNT(*) FROM public.profiles) as profiles,
  (SELECT COUNT(*) FROM public.user_roles) as roles,
  (SELECT COUNT(*) FROM public.courses) as courses,
  (SELECT COUNT(*) FROM public.assignments) as assignments;
```

### 2. Créer votre premier utilisateur

1. Aller sur l'URL de votre application : `/auth`
2. Créer un nouveau compte avec **Sign Up**
3. Entrer vos informations :
   - Email
   - Mot de passe
   - Prénom
   - Nom

### 3. Promouvoir en administrateur

Dans le SQL Editor :

```sql
-- Remplacer par votre email
INSERT INTO user_roles (user_id, role)
SELECT id, 'admin'
FROM auth.users
WHERE email = 'votre@email.com';

-- Vérifier
SELECT
  u.email,
  ur.role
FROM auth.users u
JOIN user_roles ur ON u.id = ur.user_id
WHERE u.email = 'votre@email.com';
```

### 4. Tester l'accès admin

1. Se connecter avec le compte créé
2. Accéder à `/dashboard`
3. Vérifier la présence du bouton **"Dashboard Admin"**
4. Cliquer et accéder à `/admin`
5. Vérifier que tout fonctionne :
   - ✓ Statistiques visibles
   - ✓ Liste des utilisateurs (vous devez vous voir)
   - ✓ Possibilité d'ajouter/retirer des rôles

---

## 🐛 Résolution de problèmes

### Erreur : "permission denied for table auth.users"

**Solution :** Vous devez avoir les droits `service_role` ou exécuter via le Dashboard Supabase (qui a ces droits).

### Erreur : "table does not exist"

**Solution :** La migration n'a pas été appliquée. Exécutez d'abord :

```bash
supabase db push
```

### Les données ne sont pas supprimées

**Solution :** Vérifiez que RLS est bien désactivé avant la suppression :

```sql
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public' AND tablename LIKE '%';
```

### Trigger "on_auth_user_created" échoue

**Cause :** Le trigger essaie de créer un profil mais échoue.

**Solution :**

```sql
-- Désactiver temporairement le trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Créer vos utilisateurs

-- Réactiver le trigger
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

---

## 📝 Checklist de réinitialisation

Avant de réinitialiser :

- [ ] ⚠️ Décider : environnement local ou distant ?
- [ ] 💾 Sauvegarder les données si nécessaire
- [ ] 👥 Prévenir les utilisateurs (production uniquement)
- [ ] 🔍 Double vérifier le projet Supabase sélectionné

Après la réinitialisation :

- [ ] ✅ Vérifier que tous les compteurs sont à 0
- [ ] 👤 Créer un nouvel utilisateur via `/auth`
- [ ] 👨‍💼 Le promouvoir en admin via SQL
- [ ] 🧪 Tester l'accès au dashboard admin
- [ ] 📋 Recréer les données de test si nécessaire

---

## 🔗 Fichiers utiles

- **Script automatique :** `supabase/RESET_DATABASE.sql`
- **Guide complet :** `GUIDE_DEMARRAGE_RAPIDE.md`
- **Migrations originales :** `supabase/migrations/`

---

## 💡 Conseils

- 🚀 **En développement :** Utilisez `supabase db reset` sans hésitation
- 🎯 **En staging :** Utilisez le script SQL pour plus de contrôle
- 🔒 **En production :** Faites TOUJOURS une sauvegarde avant !
- 📅 **Planification :** Réinitialisez pendant les heures creuses
- 📊 **Documentation :** Notez pourquoi et quand vous réinitialisez

---

**Dernière mise à jour :** 25 février 2026
