# 🔄 Réinitialisation Rapide

## 🖥️ Environnement LOCAL

```bash
supabase db reset
```

**Terminé !** ✅

---

## 🌐 Environnement DISTANT (Supabase Cloud)

### Option 1 : Script automatique (Recommandé)

1. Ouvrir : https://app.supabase.com
2. Sélectionner votre projet
3. **SQL Editor** → **New query**
4. Copier-coller : `supabase/RESET_DATABASE.sql`
5. **Run** ▶️

### Option 2 : Commande manuelle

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
TRUNCATE TABLE public.proctoring_events, public.student_answers,
  public.submissions, public.answers, public.questions,
  public.assignments, public.notifications,
  public.course_enrollments, public.courses,
  public.user_roles, public.profiles CASCADE;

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

---

## 📋 Après réinitialisation

1. **Créer un compte** : Aller sur `/auth` → Sign Up
2. **Promouvoir en admin** :
   ```sql
   INSERT INTO user_roles (user_id, role)
   SELECT id, 'admin' FROM auth.users WHERE email = 'votre@email.com';
   ```
3. **Vérifier** : Se connecter → Dashboard → Bouton "Dashboard Admin"

---

## 📚 Documentation complète

Pour plus d'informations : **[GUIDE_REINITIALISATION.md](GUIDE_REINITIALISATION.md)**

---

⚠️ **ATTENTION** : La réinitialisation supprime TOUTES les données !
