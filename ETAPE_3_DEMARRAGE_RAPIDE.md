# 🚀 Guide de Démarrage Rapide - Étape 3

## Tester les Nouvelles Fonctionnalités de Détection de Fraude

### ✅ Prérequis

- Webcam fonctionnelle
- Microphone fonctionnel
- Permissions accordées dans le navigateur
- Examen actif avec `require_webcam: true`

---

## 🎯 Tests à Effectuer

### 1️⃣ Test de Détection Audio (5 min)

#### Démarrer un Examen

```bash
# Terminal 1 - Démarrer le serveur
npm run dev
```

#### Dans le Navigateur

1. Se connecter en tant qu'étudiant
2. Démarrer un examen
3. Vérifier l'identité biométrique
4. **L'analyse audio démarre automatiquement**

#### Scénarios de Test

**A. Parler normalement**

- ✅ Résultat attendu : Toast "🎤 Voix détectée" après 9 secondes
- ✅ Event loggé : `voice_detected` avec volume

**B. Chuchoter**

- ⚠️ Si seuil = 30, ne devrait pas déclencher
- ℹ️ Ajuster le seuil à 20 pour tester

**C. Rester silencieux**

- ✅ Aucune alerte
- ✅ `voiceDetected` reste à `false`

**D. Parler puis se taire**

- ✅ Compteur décrémente progressivement
- ✅ Pas d'alerte si arrêt avant 3 détections

#### Vérifier dans Supabase

```sql
SELECT * FROM proctoring_events
WHERE event_type = 'voice_detected'
ORDER BY created_at DESC
LIMIT 5;
```

---

### 2️⃣ Test de Gaze Tracking (5 min)

#### Dans l'Examen Actif

**A. Regarder à gauche**

- 👁️ Tourner la tête légèrement à gauche
- ✅ Toast après ~10 secondes : "👀 Regard détourné - Direction : left"
- ✅ Event loggé avec `direction: "left"`

**B. Regarder à droite**

- 👁️ Tourner la tête légèrement à droite
- ✅ Toast : "Direction : right"

**C. Regarder en haut**

- 👁️ Lever les yeux vers le haut
- ✅ Toast : "Direction : up"

**D. Regarder en bas**

- 👁️ Baisser les yeux
- ✅ Toast : "Direction : down"

**E. Revenir au centre**

- 👁️ Regarder l'écran normalement
- ✅ Compteur se réinitialise
- ✅ Pas d'alerte

#### Vérifier dans Supabase

```sql
SELECT
  event_type,
  event_data->>'direction' as direction,
  event_data->>'consecutive_count' as count,
  created_at
FROM proctoring_events
WHERE event_type = 'gaze_away'
ORDER BY created_at DESC;
```

---

### 3️⃣ Test de Détection Blur (2 min)

**A. Cliquer en dehors de la fenêtre**

- 🖱️ Cliquer sur une autre application
- ✅ Toast : "⚠️ Perte de focus détectée"
- ✅ Event `window_blur` loggé

**B. Alt+Tab vers une autre fenêtre**

- ⌨️ Changer de fenêtre
- ✅ Toast affiché
- ✅ Event loggé

**C. Cliquer sur la barre de titre**

- ℹ️ Ne déclenche pas (focus reste)

---

### 4️⃣ Test de Changement d'Onglet (3 min)

#### Scénario Complet

1. **1er changement** :
   - Ctrl+T (nouvel onglet)
   - ✅ Toast : "Avertissement 1/3"
   - ✅ Event `tab_switch` severity "warning"

2. **2ème changement** :
   - Revenir à l'examen puis re-changer
   - ✅ Toast : "Avertissement 2/3"
   - ⚠️ Toast plus urgent

3. **3ème changement** :
   - Changer une dernière fois
   - ✅ Toast : "Avertissement 3/3"
   - 🚫 Toast : "Examen soumis automatiquement"
   - ✅ Event severity "critical"
   - ✅ Soumission automatique après 2 sec
   - ✅ Redirection vers résultats

#### Vérifier le Compteur

```sql
SELECT
  id,
  tab_switch_count,
  suspicious_count,
  status
FROM submissions
WHERE status = 'submitted'
ORDER BY created_at DESC;
```

---

### 5️⃣ Test de Visages Multiples (2 min)

**A. Deuxième personne apparaît**

- 👥 Quelqu'un entre dans le champ
- ✅ Toast immédiat : "🚨 Plusieurs visages détectés"
- ✅ Rectangles rouges sur les deux visages
- ✅ Event `multiple_faces` severity "critical"
- ✅ `suspicious_count` +2

**B. Personne quitte le champ**

- 👤 Une personne s'en va
- ✅ Rectangle redevient vert
- ✅ Alertes s'arrêtent

---

## 🔧 Configuration Rapide

### Ajuster la Sensibilité Audio

**Fichier** : `src/pages/ExamSession.tsx`

```typescript
const { ... } = useAudioDetection({
  threshold: 30,  // ← MODIFIER ICI
  // 20 = Très sensible
  // 30 = Normal (recommandé)
  // 40 = Peu sensible
});
```

### Ajuster les Seuils de Regard

**Fichier** : `src/hooks/useFaceApi.ts`

```typescript
const calculateGazeDirection = (landmarks) => {
  const horizontalThreshold = 15;  // ← MODIFIER ICI
  const verticalThreshold = 15;    // ← MODIFIER ICI

  // 10-12 = Webcam proche (30-40cm)
  // 15    = Normal (40-60cm)
  // 20    = Webcam loin (60-80cm)
```

### Ajuster les Délais d'Alerte

**Gaze** : `src/pages/ExamSession.tsx`

```typescript
// Ligne ~530
if (consecutiveLookingAway >= 5) {  // ← 5 × 2sec = 10 sec
  if (now - lastGazeAlert > 20000) {  // ← 20 secondes cooldown
```

**Audio** : `src/pages/ExamSession.tsx`

```typescript
// Ligne ~590
if (voiceDetectionCount >= 3) {  // ← 3 × 3sec = 9 sec
  if (now - lastVoiceAlert > 25000) {  // ← 25 secondes cooldown
```

---

## 🐛 Problèmes Courants

### Webcam/Micro ne démarrent pas

**Symptôme** : Erreur "Permission denied"

**Solution** :

1. Vérifier les permissions du navigateur (🔒 dans la barre d'adresse)
2. Recharger la page
3. Tester sur Chrome/Edge (meilleur support)

### Pas d'analyse audio

**Symptôme** : `voiceDetected` reste `false`

**Solutions** :

1. Vérifier que HTTPS est activé (obligatoire sauf localhost)
2. Tester le micro dans les paramètres système
3. Baisser le seuil à 20 pour tester
4. Regarder la console pour les erreurs

### Gaze tracking inexact

**Symptôme** : Alertes quand je regarde l'écran

**Solutions** :

1. Augmenter les seuils (20-25 pixels)
2. Vérifier la distance webcam (optimal : 50-60cm)
3. Améliorer l'éclairage
4. Se positionner face à la caméra

### Trop d'alertes

**Symptôme** : Notifications constantes

**Solutions** :

1. Augmenter les cooldowns (30-40 secondes)
2. Augmenter les seuils de détection
3. Augmenter le nombre de détections requises avant alerte

---

## 📊 Monitoring en Temps Réel

### Console Browser

```typescript
// Ajouter temporairement dans ExamSession.tsx
console.log({
  voiceDetected,
  currentVolume,
  gazeDirection,
  isLookingAway,
  faceCount,
});
```

### Supabase Dashboard

#### Voir tous les événements

```sql
SELECT
  event_type,
  severity,
  event_data,
  created_at
FROM proctoring_events
WHERE submission_id = 'YOUR_SUBMISSION_ID'
ORDER BY created_at DESC;
```

#### Statistiques par type

```sql
SELECT
  event_type,
  COUNT(*) as count,
  AVG((event_data->>'volume')::int) as avg_volume
FROM proctoring_events
WHERE submission_id = 'YOUR_SUBMISSION_ID'
GROUP BY event_type;
```

---

## ✅ Checklist de Validation

### Fonctionnalités

- [ ] Audio : Détection de voix fonctionnelle
- [ ] Gaze : Détection de regard fonctionnelle (5 directions)
- [ ] Blur : Détection de perte de focus
- [ ] Tab change : Compteur et auto-submit
- [ ] Visages multiples : Alerte immédiate

### Events Logged

- [ ] `voice_detected` avec volume
- [ ] `gaze_away` avec direction
- [ ] `window_blur` avec timestamp
- [ ] `tab_switch` avec count
- [ ] `multiple_faces` avec face_count

### UI/UX

- [ ] Toasts affichés correctement
- [ ] Cooldowns respectés
- [ ] Pas de lag/freeze
- [ ] Aperçu webcam visible
- [ ] Indicateurs de statut clairs

### Performance

- [ ] CPU < 30%
- [ ] Mémoire stable
- [ ] Pas de memory leaks
- [ ] 30 FPS minimum

---

## 🎓 Prochaines Étapes

### Améliorations Suggérées

1. **Dashboard enseignant** : Visualisation temps réel des événements
2. **Graphiques de volume** : Courbe audio dans l'interface
3. **Heatmap de regard** : Visualiser où l'étudiant regarde
4. **Score de confiance** : Calcul automatique basé sur les events

### Tests Avancés

1. Test de charge (10+ examens simultanés)
2. Test de réseau faible
3. Test de performances sur machines basses
4. Test multi-navigateurs (Chrome, Firefox, Safari, Edge)

---

## 📞 Support

### Logs utiles à fournir

```javascript
// Dans la console
navigator.mediaDevices
  .enumerateDevices()
  .then((devices) => console.log(devices));

// Permissions
navigator.permissions
  .query({ name: "camera" })
  .then((p) => console.log("Camera:", p.state));

navigator.permissions
  .query({ name: "microphone" })
  .then((p) => console.log("Microphone:", p.state));
```

---

_Guide de démarrage rapide - Étape 3_
_Dernière mise à jour : 25 février 2026_
