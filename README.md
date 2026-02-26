# 🎓 Secure Proctoring Suite

Plateforme de surveillance d'examens en ligne sécurisée avec authentification biométrique faciale.

## 📖 Documentation

- **[🆕 Nouveau projet Supabase](NOUVEAU_PROJET_SUPABASE.md)** - Configuration complète d'un projet vierge ⭐
- **[Guide de démarrage rapide](GUIDE_DEMARRAGE_RAPIDE.md)** - Configuration initiale et premiers pas
- **[Guide SEB rapide](GUIDE_SEB_RAPIDE.md)** - Intégration Safe Exam Browser 🔒
- **[🔧 Corrections examen](CORRECTIONS_EXAMEN.md)** - Fixes détection fraude & téléchargement SEB 🚨
- **[Guide de réinitialisation](GUIDE_REINITIALISATION.md)** - Réinitialiser la base de données ⚠️
- **[Documentation Étape 1](ETAPE_1_DOCUMENTATION.md)** - Documentation technique RBAC & Auth
- **[Documentation Étape 2](ETAPE_2_COMPLETE.md)** - Moteur de quiz & SEB 📝
- **[État d'avancement](ETAPE_1_COMPLETE.md)** - Récapitulatif de l'implémentation

## ⚡ Démarrage rapide

### 1. Installation

```sh
# Cloner le repository
git clone <YOUR_GIT_URL>

# Naviguer dans le dossier
cd secure-proctoring-suite

# Installer les dépendances
npm install

# Lancer le serveur de développement
npm run dev
```

### 2. Configuration Supabase

```bash
# Se connecter à Supabase
supabase login

# Appliquer les migrations
supabase db push

# Déployer les Edge Functions
supabase functions deploy send-enrollment-email
```

### 3. Créer le premier administrateur

```sql
-- Dans le SQL Editor de Supabase
INSERT INTO user_roles (user_id, role)
SELECT id, 'admin'
FROM auth.users
WHERE email = 'votre@email.com';
```

## 🔄 Réinitialiser la base de données

### Environnement local

```bash
supabase db reset
```

### Environnement distant

Consultez le **[Guide de réinitialisation](GUIDE_REINITIALISATION.md)** complet ou utilisez le script :

```bash
# Via le SQL Editor de Supabase Dashboard
# Copier-coller le contenu de : supabase/RESET_DATABASE.sql
```

## 🎯 Fonctionnalités

### ✅ Étape 1 : Gestion des Membres & Authentification (Terminé)

- [x] Système RBAC (Admin, Enseignant, Étudiant)
- [x] Dashboard administrateur complet
- [x] Génération de codes d'invitation uniques
- [x] Inscription via code d'accès
- [x] Envoi automatique d'emails de bienvenue
- [x] Notifications in-app
- [x] Hook d'authentification personnalisé

## Project info

**URL**: https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)
