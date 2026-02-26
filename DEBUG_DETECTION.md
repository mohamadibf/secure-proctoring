# 🔧 Guide de Debug - Détection Audio et Visages Multiples

## 🎯 Corrections Appliquées

### Problème Identifié

Les alertes pour l'audio et la détection de plusieurs personnes ne fonctionnaient pas car :

1. La condition `webcamActive` bloquait les useEffect avant que la webcam soit complètement initialisée
2. Manque de logs pour identifier les problèmes
3. Pas de feedback visuel en temps réel

### Solutions Implémentées

✅ **Suppression de la condition `webcamActive`** dans les useEffect de surveillance
✅ **Ajout de logs console détaillés** pour chaque détection
✅ **Panneau de debug visuel** affiché en bas à gauche pendant l'examen
✅ **Logs dans useAudioDetection** pour tracer le démarrage et l'analyse

---

## 🧪 Comment Tester

### 1. Ouvrir la Console du Navigateur

```
F12 (Chrome/Edge/Firefox)
ou
Cmd+Option+I (Mac)
ou
Ctrl+Shift+I (Windows/Linux)
```

### 2. Démarrer un Examen

1. **Se connecter** en tant qu'étudiant
2. **Démarrer un examen** avec `require_webcam: true`
3. **Vérifier l'identité** biométrique
4. **Observer les logs** dans la console

### 3. Logs à Surveiller

#### Au Démarrage

```
[PROCTORING] Starting camera and audio...
[PROCTORING] Camera started
[useAudioDetection] Starting...
[useAudioDetection] Microphone access granted
[useAudioDetection] Audio context and analyser created
[PROCTORING] Audio detection started
[useAudioDetection] Starting analysis loop with threshold: 30
[AUDIO DEBUG] Monitoring started: { voiceDetected: false, currentVolume: 0 }
[FACE DEBUG] Monitoring started: { faceDetected: false, faceCount: 0 }
```

#### Pendant l'Examen (Audio)

```
[useAudioDetection] Volume: 5.23 Voice: false
[AUDIO DEBUG] Check: { voiceDetected: false, currentVolume: 5.23, count: 0 }
```

**Quand vous parlez :**

```
[useAudioDetection] Volume: 45.67 Voice: true
[AUDIO DEBUG] Check: { voiceDetected: true, currentVolume: 45.67, count: 1 }
[AUDIO DEBUG] Voice detected! Count: 1
[AUDIO DEBUG] Voice detected! Count: 2
[AUDIO DEBUG] Voice detected! Count: 3
```

**Toast après 3 détections :**

```
🎤 Voix détectée
Volume: 46%. Communication verbale non autorisée. Incident enregistré.
```

#### Pendant l'Examen (Visages Multiples)

```
[FACE DEBUG] Check: { faceDetected: true, faceCount: 1, consecutiveMultipleFaces: 0 }
```

**Quand 2+ personnes apparaissent :**

```
[FACE DEBUG] Check: { faceDetected: true, faceCount: 2, consecutiveMultipleFaces: 1 }
[FACE DEBUG] Multiple faces detected! { faceCount: 2, consecutiveMultipleFaces: 1 }
[FACE DEBUG] Showing alert for multiple faces
```

**Toast immédiat :**

```
🚨 Plusieurs visages détectés
2 personnes détectées ! Un seul candidat autorisé. Incident enregistré.
```

---

## 📊 Panneau de Debug Visuel

Un panneau s'affiche en **bas à gauche** de l'écran pendant l'examen :

```
🔬 DEBUG
Audio:      🎤 DETECTÉ  ou  ✓ Silencieux
Volume:     45%
[========-----] (barre de progression)
Visages:    ✓ 1  ou  🚨 2  ou  ⚠️ Aucun
Regard:     ✓ Centre  ou  👁️ left
```

### Légende des Couleurs

- 🟢 **Vert** : Normal, pas de problème
- 🟡 **Jaune** : Avertissement (pas de visage, regard détourné)
- 🔴 **Rouge** : Alerte (voix détectée, plusieurs visages)

### Barre de Volume

- **Verte** : Volume < 30% (silencieux)
- **Rouge** : Volume ≥ 30% (voix détectée)

---

## 🔍 Tests Spécifiques

### Test 1 : Détection Audio

**Objectif** : Vérifier que le microphone capte et analyse le son

#### Étapes

1. Démarrer l'examen
2. **Regarder le panneau de debug** → Volume devrait être à 0-10%
3. **Parler normalement** → Volume devrait monter à 30-60%
4. **Continuer à parler pendant 9 secondes** (3 × 3 sec)
5. **Observer le toast** "🎤 Voix détectée"

#### Vérifications

- [ ] Volume change quand je parle
- [ ] `voiceDetected` passe à `true` quand volume > 30%
- [ ] Compteur dans les logs augmente (1, 2, 3)
- [ ] Toast s'affiche après 3 détections
- [ ] Event `voice_detected` dans Supabase

#### Si ça ne marche pas

- Vérifier les permissions microphone (icône 🎤 dans la barre d'adresse)
- Regarder les logs pour voir si l'audio démarre
- Tester votre micro dans les paramètres système
- Essayer de **crier** pour voir si le volume monte

### Test 2 : Détection de Visages Multiples

**Objectif** : Vérifier que la caméra détecte plusieurs personnes

#### Étapes

1. Démarrer l'examen
2. **Regarder le panneau de debug** → Visages: ✓ 1
3. **Afficher une photo/vidéo d'une personne** sur un téléphone/écran à côté
4. **Observer le panneau** → Visages: 🚨 2
5. **Observer le toast** dans les 2 secondes

#### Vérifications

- [ ] `faceCount` augmente à 2 dans le panneau
- [ ] Rectangles rouges autour des deux visages (dans l'aperçu webcam)
- [ ] Logs montrent "Multiple faces detected!"
- [ ] Toast s'affiche rapidement
- [ ] Event `multiple_faces` dans Supabase

#### Si ça ne marche pas

- Vérifier que la webcam fonctionne (aperçu visible)
- Vérifier l'éclairage (assez de lumière)
- Essayer avec une vraie personne
- Vérifier les logs `[FACE DEBUG]` dans la console

### Test 3 : Vérification des Events dans Supabase

```sql
-- Tous les événements pour votre soumission
SELECT
  event_type,
  severity,
  event_data,
  created_at
FROM proctoring_events
WHERE submission_id = 'VOTRE_SUBMISSION_ID'
ORDER BY created_at DESC;

-- Compter par type
SELECT
  event_type,
  COUNT(*) as count
FROM proctoring_events
WHERE submission_id = 'VOTRE_SUBMISSION_ID'
GROUP BY event_type;
```

---

## 🐛 Problèmes Courants

### Problème : "Pas de logs dans la console"

**Cause** : L'examen n'a pas démarré correctement

**Solution** :

1. Vérifier que `require_webcam: true` dans l'assignment
2. Vérifier que la vérification faciale a réussi
3. Rafraîchir la page et réessayer

---

### Problème : "Audio ne démarre pas"

**Logs attendus** :

```
[useAudioDetection] Starting...
[useAudioDetection] Microphone access granted
```

**Si vous voyez** :

```
[useAudioDetection] Error: NotAllowedError
```

**Solution** :

1. Cliquer sur l'icône 🔒 dans la barre d'adresse
2. Autoriser le microphone
3. Recharger la page

**Si vous voyez** :

```
[PROCTORING] Audio start error: ...
```

**Solution** :

- Vérifier que vous êtes en HTTPS (ou localhost)
- Tester sur Chrome/Edge (meilleur support)
- Vérifier qu'aucune autre app n'utilise le micro

---

### Problème : "Volume reste à 0%"

**Vérifications** :

1. Micro fonctionne dans les paramètres système ?
2. Micro sélectionné dans les paramètres du navigateur ?
3. Essayer de **crier** ou de **taper dans les mains**

**Test rapide** :

```javascript
// Dans la console
navigator.mediaDevices
  .getUserMedia({ audio: true })
  .then((stream) => {
    console.log("✓ Micro OK", stream.getAudioTracks()[0].label);
    stream.getTracks().forEach((t) => t.stop());
  })
  .catch((err) => console.error("✗ Erreur:", err));
```

---

### Problème : "Visages pas détectés"

**Vérifications** :

1. Webcam fonctionne ? (aperçu visible ?)
2. Assez de lumière ? (visage bien éclairé)
3. Face à la caméra ? (pas de profil)
4. Distance correcte ? (40-60 cm optimal)

**Logs attendus** :

```
[FACE DEBUG] Check: { faceDetected: true, faceCount: 1 }
```

**Si faceCount = 0** :

- Améliorer l'éclairage
- Se rapprocher de la caméra
- Regarder directement la caméra
- Essayer avec quelqu'un d'autre

---

## 📈 Ajustements Possibles

### Sensibilité Audio

**Fichier** : `src/pages/ExamSession.tsx` ligne ~110

```typescript
const { ... } = useAudioDetection({
  threshold: 30,  // ← CHANGER ICI
});
```

**Valeurs recommandées** :

- `20` : Très sensible (détecte les chuchotements)
- `30` : Normal (recommandé) ⭐
- `40` : Peu sensible (seulement voix forte)

### Délai Avant Alerte Audio

**Fichier** : `src/pages/ExamSession.tsx` ligne ~690

```typescript
if (voiceDetectionCount >= 3 && ...) {  // ← CHANGER LE 3
```

Avec `3` → 3 × 3 sec = 9 secondes avant alerte

### Délai Avant Alerte Visages Multiples

**Fichier** : `src/pages/ExamSession.tsx` ligne ~440

```typescript
if (consecutiveMultipleFaces >= 2) {  // ← CHANGER LE 2
```

Avec `2` → 2 × 2 sec = 4 secondes avant log

---

## 🎓 Pour Désactiver les Logs de Debug

Une fois les tests terminés, vous pouvez supprimer les `console.log()` :

### Rechercher et Supprimer

```bash
# Dans VSCode : Ctrl+Shift+F
# Rechercher : console.log\('\[.*DEBUG.*
```

Ou commentez-les :

```typescript
// console.log('[AUDIO DEBUG] ...');
```

---

## ✅ Checklist de Validation

### Détection Audio

- [ ] Logs de démarrage visibles
- [ ] Volume change quand je parle (panneau debug)
- [ ] `voiceDetected` devient `true`
- [ ] Toast après ~9 secondes de parole
- [ ] Event dans Supabase

### Détection Visages Multiples

- [ ] `faceCount` visible (panneau debug)
- [ ] Détecte 2+ personnes
- [ ] Rectangles rouges sur les visages
- [ ] Toast immédiat
- [ ] Event dans Supabase

### Performance

- [ ] Pas de lag
- [ ] CPU < 40%
- [ ] Logs fluides

---

## 📞 Support

Si les problèmes persistent après avoir suivi ce guide :

1. **Copier tous les logs de la console** (Ctrl+A dans l'onglet Console)
2. **Screenshot du panneau de debug**
3. **Vérifier la version du navigateur** (`chrome://version`)
4. **Tester sur un autre navigateur**

---

_Guide de debug créé le 25 février 2026_
_Dernière mise à jour : 25 février 2026_
