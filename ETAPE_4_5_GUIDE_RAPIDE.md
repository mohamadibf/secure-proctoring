# 🚀 Guide de Démarrage Rapide - Monitoring & Analytics

## 📋 Vue d'ensemble

Ce guide vous permet de tester rapidement les fonctionnalités de **monitoring en temps réel** et d'**analytics** des examens.

---

## ⚡ Démarrage Rapide (5 minutes)

### 1️⃣ Lancer l'application

```bash
# Terminal 1 - Frontend
npm run dev
```

### 2️⃣ Préparer deux navigateurs

**Option 1 : Deux fenêtres de navigateur**

- Fenêtre 1 : Navigateur normal (Enseignant)
- Fenêtre 2 : Mode incognito (Étudiant)

**Option 2 : Deux navigateurs différents**

- Chrome : Enseignant
- Firefox : Étudiant

---

## 👨‍🏫 Partie 1 : Monitoring en Temps Réel

### Navigation Enseignant

1. **Se connecter en tant qu'enseignant**
   - Email : votre compte enseignant
   - Mot de passe : votre mot de passe

2. **Créer ou sélectionner un examen**
   - Dashboard Enseignant → Gérer le cours
   - Créer un nouvel examen ou sélectionner un existant
   - Cliquer sur « Gérer l'examen »

3. **Accéder au Monitoring Live**
   - Cliquer sur le bouton **« Monitoring Live »** (icône MonitorPlay)
   - Le dashboard de surveillance s'ouvre

**Ce que vous verrez :**

- 📊 Statistiques en direct (Actifs, Terminés, Alertes)
- 👥 Liste des étudiants en cours
- 🔔 Fil d'événements vide (pour l'instant)

### Session Étudiant

1. **Ouvrir le mode incognito (ou autre navigateur)**

2. **Se connecter en tant qu'étudiant**
   - Email : compte étudiant
   - Mot de passe : mot de passe étudiant

3. **Démarrer l'examen**
   - Dashboard → Mes examens → Démarrer l'examen
   - Autoriser la webcam et le micro
   - Observer la vidéo en direct de votre visage

### Déclencher des Événements

**Pendant l'examen, testez chaque détection :**

✅ **Tab Switch (Changement d'onglet)**

- Appuyer sur `Ctrl+Tab` ou `Cmd+Tab`
- ➡️ Résultat : Événement "tab_switch" (Critical)

✅ **Window Blur (Perte de focus)**

- Cliquer en dehors de la fenêtre
- ➡️ Résultat : Événement "window_blur" (Warning)

✅ **Voice Detected (Voix détectée)**

- Parler à voix haute pendant 3 secondes
- ➡️ Résultat : Événement "voice_detected" (Warning)

✅ **Gaze Away (Regard détourné)**

- Tourner la tête à gauche ou à droite fortement
- Regarder en haut ou en bas
- ➡️ Résultat : Événement "gaze_away" (Warning)

✅ **Multiple Faces (Plusieurs visages)**

- Demander à quelqu'un de se mettre devant la caméra avec vous
- Ou afficher une photo de visage devant la webcam
- ➡️ Résultat : Événement "multiple_faces" (Critical)

✅ **Face Not Detected (Visage non détecté)**

- Cacher votre visage avec votre main
- S'éloigner de la webcam complètement
- ➡️ Résultat : Événement "face_not_detected" (Critical)

✅ **Fullscreen Exit (Sortie plein écran)**

- Appuyer sur `Échap` si en plein écran
- ➡️ Résultat : Événement "fullscreen_exit" (Critical)

### Observer le Dashboard Enseignant

**Retourner sur la fenêtre enseignant (Monitoring Live) :**

Vous devriez voir **en temps réel** :

1. **Fil d'événements (Event Feed)**
   - Chaque événement apparaît instantanément
   - Badges de couleur selon la sévérité :
     - 🔴 Rouge = Critical
     - 🟡 Jaune = Warning
     - 🔵 Bleu = Info

2. **Alertes sonores**
   - Un **BIP** retentit pour chaque événement critique
   - (Multiple faces, Face not detected, Tab switch)

3. **Statistiques actualisées**
   - Alertes critiques : Incrémente
   - Warnings : Incrémente

4. **Monitoring individuel**
   - Cliquer sur le nom de l'étudiant dans la liste
   - ➡️ Voir les snapshots webcam
   - ➡️ Voir la timeline des événements

---

## 📊 Partie 2 : Analytics Post-Examen

### Terminer l'examen

1. **En tant qu'étudiant :**
   - Répondre à quelques questions
   - Cliquer sur « Soumettre l'examen »
   - Confirmer la soumission

### Accéder aux Analytics

1. **En tant qu'enseignant :**
   - Retourner sur la page de gestion de l'examen
   - Cliquer sur **« Analytics »** (icône BarChart3)

**Ce que vous verrez :**

📈 **Statistiques globales :**

- Total soumissions
- Terminés
- Vérifiées
- Suspectes (avec suspicious_count > 0)
- Score moyen

📋 **Statistiques par type d'événement :**

- Changements d'onglet : X fois
- Fenêtre perdue : X fois
- Visage non détecté : X fois
- Plusieurs visages : X fois
- Regard détourné : X fois
- Voix détectée : X fois
- Sortie plein écran : X fois

👥 **Tableau des résultats :**

- Liste de tous les étudiants
- Scores individuels
- Statut (in_progress / submitted / verified)
- Nombre d'événements suspects
- Nombre de changements d'onglet
- Niveau de risque (Low / Medium / High)

### Exporter les Résultats

1. **Cliquer sur « Exporter CSV »**
2. **Téléchargement automatique** d'un fichier CSV
3. **Ouvrir dans Excel/LibreOffice** :
   - Colonnes : Étudiant, Email, Score, Statut, Événements suspects, Changements d'onglet

---

## 🛡️ Partie 3 : Analytics Globales Admin

### Accès Admin

1. **Se connecter en tant qu'admin**
   - Email : compte admin
   - Mot de passe : mot de passe admin

2. **Accéder au Dashboard Admin**
   - Icône Shield dans le header
   - Ou aller directement à `/admin`

3. **Cliquer sur « Analytics Globales »**

**Ce que vous verrez :**

🌐 **Statistiques plateforme :**

- Total examens créés
- Étudiants actifs (uniques)
- Score moyen global (pondéré)
- Alertes critiques système

📊 **Tableau récapitulatif :**

- Ligne par examen avec :
  - Titre de l'examen
  - Nombre de soumissions (total / complétées)
  - Score moyen de l'examen
  - Nombre d'incidents suspects
  - Répartition des alertes (critiques / warnings)

🔗 **Navigation rapide :**

- Bouton « Monitor » → Surveillance en direct
- Bouton « Détails » → Analytics détaillées

---

## 🧪 Checklist de Test Complet

### ✅ Monitoring Temps Réel

- [ ] Dashboard affiche les statistiques en temps réel
- [ ] Événements apparaissent dans le fil instantanément
- [ ] Alerte sonore retentit pour événements critiques
- [ ] Clic sur étudiant ouvre le monitoring individuel
- [ ] Snapshots s'affichent correctement
- [ ] Timeline d'événements fonctionne

### ✅ Analytics Enseignant

- [ ] Statistiques globales correctes
- [ ] Statistiques par type d'événement exactes
- [ ] Tableau des résultats affiche tous les étudiants
- [ ] Niveaux de risque calculés correctement
- [ ] Export CSV fonctionne et contient toutes les données

### ✅ Analytics Admin

- [ ] Statistiques plateforme correctes
- [ ] Tableau récapitulatif affiche tous les examens
- [ ] Navigation vers monitoring fonctionne
- [ ] Navigation vers analytics fonctionne
- [ ] Calculs pondérés corrects

---

## 🎯 Scénarios de Test Avancés

### Scénario 1 : Étudiant Suspect

**Objectif :** Tester la détection de comportement frauduleux

1. Changer d'onglet 3 fois
2. Parler pendant l'examen
3. Avoir quelqu'un d'autre devant la caméra

**Résultat attendu :**

- Niveau de risque : **High**
- Suspicious count : ≥ 5
- Événements critiques : ≥ 3

### Scénario 2 : Étudiant Normal

**Objectif :** Tester un comportement normal

1. Ne pas changer d'onglet
2. Rester silencieux
3. Regarder l'écran de face

**Résultat attendu :**

- Niveau de risque : **Low**
- Suspicious count : 0-1
- Événements critiques : 0

### Scénario 3 : Étudiant Moyen

**Objectif :** Tester un comportement intermédiaire

1. 1 changement d'onglet
2. Détourner le regard occasionnellement

**Résultat attendu :**

- Niveau de risque : **Medium**
- Suspicious count : 2-4
- Événements critiques : 1

---

## 🐛 Dépannage

### Les événements n'apparaissent pas en temps réel

**Solution :**

1. Vérifier que Supabase Realtime est activé dans le projet
2. Ouvrir la console navigateur (F12) et chercher des erreurs
3. Vérifier que les tables ont les RLS activées correctement

### L'alerte sonore ne fonctionne pas

**Solution :**

1. Vérifier que le navigateur autorise l'autoplay audio
2. Cliquer une fois sur la page avant de déclencher l'événement
3. Vérifier la console pour des erreurs AudioContext

### Les snapshots ne s'affichent pas

**Solution :**

1. Vérifier que la webcam est autorisée
2. Vérifier que `proctoring_snapshots` table existe
3. Vérifier les permissions RLS sur la table

### Les statistiques sont incorrectes

**Solution :**

1. Rafraîchir la page (F5)
2. Vérifier que les événements sont bien enregistrés en BDD
3. Vérifier les requêtes SQL dans la console réseau

---

## 📚 Documentation Complète

Pour plus de détails techniques :

- **Architecture** : Voir `ETAPE_4_5_COMPLETE.md`
- **Détection de fraude** : Voir `ETAPE_3_COMPLETE.md`
- **Debug** : Voir `DEBUG_DETECTION.md`

---

## 🎉 Résultat Attendu

Après avoir suivi ce guide, vous aurez :

✅ Testé le monitoring en temps réel  
✅ Déclenché tous les types d'événements  
✅ Observé les alertes sonores  
✅ Consulté les analytics détaillées  
✅ Exporté un rapport CSV  
✅ Vérifié les analytics globales admin

**Votre plateforme de surveillance d'examens est maintenant opérationnelle ! 🚀**
