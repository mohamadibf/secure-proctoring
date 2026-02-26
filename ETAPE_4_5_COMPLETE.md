# ✅ ÉTAPES 4 & 5 COMPLÈTES - Monitoring & Analytics

## 📋 Vue d'ensemble

Ce document récapitule les **Étape 4 (Monitoring Temps Réel)** et **Étape 5 (Dashboards Analytics)** qui permettent aux enseignants et administrateurs de surveiller les examens en direct et d'analyser les résultats post-examen.

---

## 🎯 Étape 4 : Monitoring Temps Réel (Proctor Dashboard)

### Fonctionnalités Implémentées

#### 1. **Dashboard de Surveillance en Direct** (`ProctorDashboard.tsx`)

Un tableau de bord en temps réel pour surveiller tous les étudiants pendant un examen.

**Caractéristiques :**

- ✅ **Statistiques en direct** : Nombre d'étudiants actifs, terminés, alertes critiques et warnings
- ✅ **Liste des étudiants** : Vue de tous les participants avec leur statut actuel
- ✅ **Fil d'événements** : Stream en temps réel de toutes les activités suspectes
- ✅ **Alertes sonores** : Bip sonore pour les événements critiques
- ✅ **Badges de sévérité** : Codage couleur (Rouge = Critical, Jaune = Warning, Bleu = Info)
- ✅ **Monitoring individuel** : Clic sur un étudiant pour voir son détail

**Technologies utilisées :**

```typescript
// Supabase Realtime pour les mises à jour en direct
const channel = supabase
  .channel(`exam_${assignmentId}`)
  .on(
    "postgres_changes",
    {
      event: "*",
      schema: "public",
      table: "submissions",
      filter: `assignment_id=eq.${assignmentId}`,
    },
    (payload) => {
      // Mise à jour en temps réel des soumissions
    },
  )
  .subscribe();
```

**Alerte sonore :**

```typescript
const playAlertSound = () => {
  const audioContext = new AudioContext();
  const oscillator = audioContext.createOscillator();
  oscillator.type = "sine";
  oscillator.frequency.value = 800; // 800 Hz
  oscillator.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + 0.2);
};
```

#### 2. **Monitoring Étudiant Individuel** (`StudentMonitor.tsx`)

Composant de surveillance détaillée pour un étudiant spécifique.

**Caractéristiques :**

- ✅ **Snapshot en direct** : Dernière capture webcam avec badge de détection faciale
- ✅ **Historique des snapshots** : Grille des 5 dernières captures
- ✅ **Timeline d'événements** : Liste des incidents avec timestamps et sévérité
- ✅ **Mise à jour automatique** : Rafraîchissement toutes les 10 secondes

**Abonnement Realtime :**

```typescript
const snapshotChannel = supabase
  .channel(`snapshots_${submission.id}`)
  .on(
    "postgres_changes",
    {
      event: "INSERT",
      schema: "public",
      table: "proctoring_snapshots",
      filter: `submission_id=eq.${submission.id}`,
    },
    (payload) => {
      const newSnapshot = payload.new as ProctoringSnapshot;
      setSnapshots((prev) => [newSnapshot, ...prev].slice(0, 5));
    },
  )
  .subscribe();
```

---

## 📊 Étape 5 : Dashboards Analytics

### Fonctionnalités Implémentées

#### 1. **Analytics Enseignant** (`ExamAnalytics.tsx`)

Dashboard d'analyse post-examen pour un examen spécifique.

**Statistiques affichées :**

- ✅ **Total soumissions** : Nombre total de participants
- ✅ **Terminés** : Soumissions avec statut "submitted"
- ✅ **Vérifiées** : Soumissions marquées comme verified
- ✅ **Suspectes** : Soumissions avec suspicious_count > 0
- ✅ **Score moyen** : Moyenne de tous les scores

**Statistiques par type d'événement :**

```typescript
const eventTypes = [
  { type: "tab_switch", label: "Changement d'onglet" },
  { type: "window_blur", label: "Fenêtre perdue" },
  { type: "face_not_detected", label: "Visage non détecté" },
  { type: "multiple_faces", label: "Plusieurs visages" },
  { type: "gaze_away", label: "Regard détourné" },
  { type: "voice_detected", label: "Voix détectée" },
  { type: "fullscreen_exit", label: "Sortie plein écran" },
  { type: "person_switch", label: "Substitution de personne" },
];
```

**Évaluation des risques :**

```typescript
const getRiskLevel = (suspiciousCount: number, tabSwitchCount: number) => {
  if (suspiciousCount >= 5 || tabSwitchCount >= 3) return "high";
  if (suspiciousCount >= 2 || tabSwitchCount >= 1) return "medium";
  return "low";
};
```

**Export CSV :**

```typescript
const exportCSV = () => {
  const csvContent = [
    [
      "Étudiant",
      "Email",
      "Score",
      "Statut",
      "Événements suspects",
      "Changements d'onglet",
    ],
    ...results.map((r) => [
      r.student_name,
      r.student_email,
      r.score?.toString() || "-",
      r.status,
      r.suspicious_count?.toString() || "0",
      r.tab_switch_count?.toString() || "0",
    ]),
  ]
    .map((row) => row.join(","))
    .join("\n");

  const blob = new Blob([csvContent], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `analytics_${assignmentId}_${Date.now()}.csv`;
  a.click();
};
```

#### 2. **Analytics Globales Administrateur** (`GlobalAnalytics.tsx`)

Vue d'ensemble de toute la plateforme pour les administrateurs.

**Statistiques globales :**

- ✅ **Total examens** : Nombre d'examens créés sur la plateforme
- ✅ **Étudiants actifs** : Nombre d'étudiants uniques ayant passé au moins un examen
- ✅ **Score moyen global** : Moyenne pondérée de tous les scores
- ✅ **Alertes critiques** : Total des événements de sévérité "critical"

**Tableau récapitulatif par examen :**

- Titre de l'examen
- Nombre de soumissions (total / complétées)
- Score moyen
- Nombre d'incidents suspects
- Répartition des alertes (critiques / warnings)
- Boutons d'accès au monitoring et aux analytics détaillées

**Calcul du score moyen global :**

```typescript
const totalAvgScore =
  stats.reduce((sum, s) => sum + s.avg_score * s.completed_submissions, 0) /
    stats.reduce((sum, s) => sum + s.completed_submissions, 0) || 0;
```

---

## 🗺️ Routes Ajoutées

```typescript
// App.tsx
<Route path="/teacher/monitor/:assignmentId" element={<ProctorDashboard />} />
<Route path="/teacher/analytics/:assignmentId" element={<ExamAnalytics />} />
<Route path="/admin/analytics" element={<GlobalAnalytics />} />
```

**Navigation depuis ExamManagement.tsx :**

```tsx
<Button onClick={() => navigate(`/teacher/monitor/${assignmentId}`)}>
  <MonitorPlay className="h-4 w-4 mr-2" />
  Monitoring Live
</Button>

<Button onClick={() => navigate(`/teacher/analytics/${assignmentId}`)}>
  <BarChart3 className="h-4 w-4 mr-2" />
  Analytics
</Button>
```

**Navigation depuis AdminDashboard.tsx :**

```tsx
<Button onClick={() => navigate("/admin/analytics")}>
  <BarChart3 className="h-4 w-4 mr-2" />
  Analytics Globales
</Button>
```

---

## 🧪 Comment tester

### Test du Monitoring en Temps Réel

1. **Démarrer l'application :**

   ```bash
   npm run dev
   ```

2. **En tant qu'enseignant :**
   - Se connecter avec un compte enseignant
   - Créer un examen ou sélectionner un examen existant
   - Cliquer sur « Monitoring Live »

3. **En tant qu'étudiant (dans un autre navigateur/onglet incognito) :**
   - Se connecter avec un compte étudiant
   - Démarrer l'examen
   - Déclencher des événements :
     - Changer d'onglet (Tab Switch)
     - Parler devant le micro (Voice Detected)
     - Détourner le regard (Gaze Away)
     - Mettre plusieurs personnes devant la webcam (Multiple Faces)

4. **Observer le Dashboard Enseignant :**
   - Les événements apparaissent en temps réel dans le fil d'événements
   - Les statistiques se mettent à jour automatiquement
   - Un bip sonore retentit pour les événements critiques
   - Les snapshots s'affichent dans le monitoring individuel

### Test des Analytics

1. **Après l'examen :**
   - Retourner sur la page de gestion de l'examen
   - Cliquer sur « Analytics »

2. **Vérifier les statistiques :**
   - Les statistiques globales (total, terminés, score moyen)
   - Les événements groupés par type
   - Les niveaux de risque (low/medium/high)

3. **Exporter les données :**
   - Cliquer sur « Exporter CSV »
   - Ouvrir le fichier téléchargé dans Excel/LibreOffice

4. **Test Admin Analytics :**
   - Se connecter en tant qu'admin
   - Accéder au Dashboard Admin
   - Cliquer sur « Analytics Globales »
   - Vérifier les statistiques de tous les examens
   - Naviguer vers le monitoring ou les analytics d'un examen spécifique

---

## 📂 Fichiers Créés/Modifiés

### Nouveaux fichiers créés :

1. **`src/pages/ProctorDashboard.tsx`** (580+ lignes)
   - Dashboard de surveillance en temps réel

2. **`src/components/teacher/StudentMonitor.tsx`** (280+ lignes)
   - Composant de monitoring individuel

3. **`src/pages/ExamAnalytics.tsx`** (500+ lignes)
   - Dashboard d'analytics enseignant

4. **`src/pages/GlobalAnalytics.tsx`** (350+ lignes)
   - Dashboard d'analytics global admin

### Fichiers modifiés :

1. **`src/App.tsx`**
   - Ajout de 3 nouvelles routes

2. **`src/pages/ExamManagement.tsx`**
   - Ajout de 2 boutons de navigation (Monitoring + Analytics)

3. **`src/pages/AdminDashboard.tsx`**
   - Ajout du bouton « Analytics Globales »

---

## 🎓 Concepts Techniques Clés

### Supabase Realtime

**Pattern d'abonnement :**

```typescript
const channel = supabase
  .channel("channel_name")
  .on(
    "postgres_changes",
    {
      /* config */
    },
    (payload) => {
      // Handle update
    },
  )
  .subscribe();

// Cleanup
return () => {
  supabase.removeChannel(channel);
};
```

**Événements supportés :**

- `INSERT` : Nouvelle ligne ajoutée
- `UPDATE` : Ligne modifiée
- `DELETE` : Ligne supprimée
- `*` : Tous les événements

### Web Audio API pour Alertes

```typescript
const audioContext = new AudioContext();
const oscillator = audioContext.createOscillator();
oscillator.type = "sine"; // Type d'onde
oscillator.frequency.value = 800; // Fréquence en Hz
oscillator.connect(audioContext.destination);
oscillator.start();
oscillator.stop(audioContext.currentTime + 0.2); // Durée
```

### Calcul de Statistiques

**Aggrégation SQL :**

```typescript
const { data: events } = await supabase
  .from("proctoring_events")
  .select("event_type, severity")
  .in("submission_id", submissionIds);

const eventStats = events.reduce((acc, event) => {
  acc[event.event_type] = (acc[event.event_type] || 0) + 1;
  return acc;
}, {});
```

---

## 🚀 Prochaines Améliorations Possibles

### Court terme :

- [ ] Filtres de recherche dans les tables
- [ ] Tri personnalisable des colonnes
- [ ] Graphiques et visualisations (Chart.js / Recharts)
- [ ] Notifications push pour alertes critiques

### Moyen terme :

- [ ] Export PDF des rapports
- [ ] Archivage des examens terminés
- [ ] Comparaison entre examens
- [ ] Détection d'anomalies par ML

### Long terme :

- [ ] Dashboard mobile responsive
- [ ] API REST pour intégrations tierces
- [ ] Webhooks pour notifications externes
- [ ] IA pour analyse comportementale avancée

---

## ✅ Résultat Final

Les **Étapes 4 & 5** sont maintenant **100% complètes** avec :

✅ Monitoring en temps réel avec Supabase Realtime  
✅ Alertes sonores pour événements critiques  
✅ Dashboard enseignant avec analytics détaillées  
✅ Dashboard admin avec vue globale  
✅ Export CSV des résultats  
✅ Évaluation automatique des risques  
✅ Monitoring individuel par étudiant  
✅ Timeline d'événements avec sévérité

**La plateforme est maintenant prête pour une surveillance et une analyse complètes des examens en ligne ! 🎉**
