# 🆕 Configuration d'un nouveau projet Supabase

## ✅ Votre situation

Vous avez créé un **nouveau projet Supabase** avec une base de données vierge.

---

## 🚀 Configuration en 5 étapes

### Étape 1️⃣ : Configurer les variables d'environnement locales

Créer un fichier `.env.local` à la racine du projet :

```bash
# Créer le fichier
touch .env.local
```

Ajouter ces lignes (remplacer par vos vraies valeurs) :

```env
VITE_SUPABASE_URL=https://votre-projet.supabase.co
VITE_SUPABASE_ANON_KEY=votre_anon_key_ici
```

**Où trouver ces valeurs ?**

1. Ouvrir https://app.supabase.com
2. Sélectionner votre projet
3. Aller dans **Settings** → **API**
4. Copier :
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon public** → `VITE_SUPABASE_ANON_KEY`

---

### Étape 2️⃣ : Appliquer TOUTES les migrations

Vous devez appliquer toutes les migrations dans l'ordre. Il y a 2 méthodes :

#### Méthode A : Via Supabase CLI (Recommandé)

```bash
# Lier votre projet local au projet Supabase
supabase link --project-ref votre-project-ref

# Appliquer toutes les migrations
supabase db push
```

**Où trouver le project-ref ?**

- Dans l'URL du dashboard : `https://app.supabase.com/project/VOTRE-PROJECT-REF`
- Ou dans **Settings** → **General** → **Reference ID**

#### Méthode B : Via le Dashboard Supabase (Manuel)

1. Ouvrir https://app.supabase.com
2. Sélectionner votre projet
3. Aller dans **SQL Editor**
4. Exécuter les migrations **dans cet ordre** :

##### Migration 1 : Structure de base

📁 `supabase/migrations/20260121194849_344eb12a-c8e8-49de-9604-589f0a8f2a7a.sql`

```bash
# Copier le contenu du fichier et l'exécuter dans SQL Editor
```

##### Migration 2 : Codes d'accès et inscriptions

📁 `supabase/migrations/20260123094123_f22ed144-30ef-4fed-85da-82f74ff39ceb.sql`

##### Migration 3 : Notifications

📁 `supabase/migrations/20260124100124_1914ceab-1daf-496f-81e3-fa4c7d535200.sql`

##### Migration 4 : Policies avancées

📁 `supabase/migrations/20260124100418_cc265d63-af0c-4843-9dad-9ee0b1440515.sql`

##### Migration 5 : Système admin et emails

📁 `supabase/migrations/20260125101012_5e52e96c-e383-4f2a-8c8a-9f936ac5dc29.sql`

##### Migration 6 : Gestion admin et notifications

📁 `supabase/migrations/20260225120000_enrollment_and_admin_system.sql`

---

### Étape 3️⃣ : Vérifier que les migrations sont bien appliquées

Dans le SQL Editor, exécuter :

```sql
-- Vérifier les tables créées
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

-- Devrait retourner :
-- answers
-- assignments
-- course_enrollments
-- courses
-- notifications
-- proctoring_events
-- profiles
-- questions
-- student_answers
-- submissions
-- user_roles

-- Vérifier les fonctions créées
SELECT routine_name
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_type = 'FUNCTION'
ORDER BY routine_name;

-- Devrait inclure :
-- admin_delete_user_account
-- admin_update_user_role
-- generate_access_code
-- get_all_users_for_admin
-- handle_new_user
-- has_role
-- etc.
```

---

### Étape 4️⃣ : Configurer Resend pour les emails

#### A. Créer un compte Resend

1. Aller sur https://resend.com
2. S'inscrire (plan gratuit : 3000 emails/mois)
3. Aller dans **API Keys**
4. Créer une nouvelle clé → Copier la clé (format : `re_...`)

#### B. Ajouter la clé dans Supabase

1. Dashboard Supabase → **Settings** → **Edge Functions**
2. Section **Secrets**
3. Ajouter :
   - Name: `RESEND_API_KEY`
   - Value: `re_votre_clé_ici`

---

### Étape 5️⃣ : Déployer l'Edge Function d'envoi d'emails

```bash
# S'assurer d'être authentifié
supabase login

# Déployer la fonction
supabase functions deploy send-enrollment-email
```

Si vous n'avez pas Supabase CLI, vous pouvez aussi :

1. Dashboard → **Edge Functions** → **Deploy New Function**
2. Uploader le dossier `supabase/functions/send-enrollment-email`

---

## 🎯 Première utilisation

### 1. Créer votre compte administrateur

```bash
# Lancer l'application
npm run dev
```

1. Ouvrir http://localhost:5173
2. Aller sur `/auth`
3. Cliquer sur **"Sign Up"**
4. Créer votre compte avec :
   - Email
   - Mot de passe (min 6 caractères)
   - Prénom
   - Nom

### 2. Promouvoir votre compte en administrateur

Dans le SQL Editor de Supabase :

```sql
-- Trouver votre UUID
SELECT id, email FROM auth.users WHERE email = 'votre@email.com';

-- Promouvoir en admin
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

### 3. Tester l'accès admin

1. Retourner sur l'application (actualiser la page)
2. Se connecter avec votre compte
3. Aller sur `/dashboard`
4. Vérifier la présence du bouton **"Dashboard Admin"** (rouge) en haut à droite
5. Cliquer dessus → Vous devriez voir `/admin` avec :
   - ✅ Statistiques globales
   - ✅ Liste des utilisateurs
   - ✅ Options de gestion des rôles

---

## ✅ Tests de validation

### Test 1 : Créer un enseignant

**Option A : Via l'interface admin**

1. `/admin`
2. Menu (3 points) sur votre utilisateur
3. "Ajouter un rôle" → "Enseignant"

**Option B : Via SQL**

```sql
INSERT INTO user_roles (user_id, role)
SELECT id, 'professor'
FROM auth.users
WHERE email = 'votre@email.com';
```

### Test 2 : Créer un cours

1. Se connecter en tant qu'enseignant
2. Aller sur `/teacher`
3. Cliquer sur **"Créer un cours"**
4. Remplir le formulaire
5. **Noter le code d'accès** (6 caractères) affiché

### Test 3 : Inscription d'un étudiant

1. Créer un nouveau compte (ou utiliser un autre navigateur)
2. Aller sur `/dashboard`
3. Cliquer sur **"Rejoindre un cours"**
4. Entrer le code d'accès du cours
5. Vérifier :
   - ✅ Message de confirmation
   - ✅ Notification dans la cloche
   - ✅ Email reçu (vérifier spam)

---

## 🎨 Personnalisation de l'email

Dans `supabase/functions/send-enrollment-email/index.ts`, ligne 177 :

```typescript
from: "Votre Plateforme <noreply@votredomaine.com>",
```

Remplacer par votre vrai domaine (après configuration DNS dans Resend).

---

## 🐛 Problèmes courants

### "Failed to deploy function"

**Solution :** Vérifier que vous êtes connecté :

```bash
supabase login
supabase projects list
```

### "Invalid API key" (Resend)

**Solution :** Vérifier que la clé commence par `re_` et est bien copiée dans les secrets Supabase.

### "Function not found: get_all_users_for_admin"

**Solution :** La dernière migration n'a pas été appliquée. Exécuter :

```sql
-- Dans SQL Editor, copier-coller le contenu de :
-- supabase/migrations/20260225120000_enrollment_and_admin_system.sql
```

### "permission denied for table auth.users"

**Normal** : Les policies RLS protègent les tables. Le système fonctionne correctement !

### Les emails ne sont pas envoyés

**Causes possibles :**

1. Edge Function non déployée
2. Clé API Resend invalide ou non configurée
3. Limite gratuite Resend atteinte

**Vérifier les logs :**

```bash
supabase functions logs send-enrollment-email --tail
```

---

## 📋 Checklist complète

- [ ] ✅ Projet Supabase créé
- [ ] ✅ Variables d'environnement configurées (`.env.local`)
- [ ] ✅ Toutes les migrations appliquées (6 migrations)
- [ ] ✅ Compte Resend créé
- [ ] ✅ Clé API Resend ajoutée dans Supabase
- [ ] ✅ Edge Function déployée
- [ ] ✅ Premier compte utilisateur créé
- [ ] ✅ Compte promu en admin
- [ ] ✅ Accès au dashboard admin vérifié
- [ ] ✅ Test création cours réussi
- [ ] ✅ Test inscription étudiant réussi
- [ ] ✅ Email de bienvenue reçu

---

## 🎓 Prochaines étapes

Une fois la configuration terminée et validée :

1. **Créer des cours de test**
2. **Créer des examens**
3. **Inviter des étudiants**
4. **Configurer la biométrie faciale**
5. **Passer à l'Étape 2** du développement

---

## 📚 Documentation utile

- **[GUIDE_DEMARRAGE_RAPIDE.md](GUIDE_DEMARRAGE_RAPIDE.md)** - Tests et utilisation
- **[ETAPE_1_DOCUMENTATION.md](ETAPE_1_DOCUMENTATION.md)** - Architecture technique
- **[GUIDE_REINITIALISATION.md](GUIDE_REINITIALISATION.md)** - Si besoin de recommencer

---

## 🆘 Besoin d'aide ?

1. **Vérifier les logs** :
   - Browser Console (F12)
   - Supabase Dashboard → Logs
   - Edge Functions → Logs

2. **Consulter la documentation Supabase** :
   - https://supabase.com/docs

3. **Vérifier les policies RLS** :
   ```sql
   SELECT * FROM pg_policies WHERE schemaname = 'public';
   ```

---

**Dernière mise à jour :** 25 février 2026  
**Statut :** ✅ Prêt pour la configuration

Bonne installation ! 🚀
