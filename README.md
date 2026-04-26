# L'Âge des Ombres — RPG dark fantasy

App React + Vite + Supabase. Auth par email/mdp, 5 slots de sauvegarde par utilisateur.

## Démarrage rapide

### 1. Setup Supabase
Suis le guide complet dans `SUPABASE_SETUP.md` (déjà fait à l'étape 1 — pas besoin de refaire).

### 2. Installer les dépendances
```bash
npm install
```

### 3. Configurer les variables d'environnement
Crée `.env.local` à partir de `.env.local.example` et mets tes vraies valeurs Supabase.

### 4. Lancer en dev
```bash
npm run dev
```
Ouvre http://localhost:5173

## Architecture

```
src/
├── Game.jsx                       ← le RPG (~3500 lignes, persistance désormais prop-driven)
├── App.jsx                        ← routeur (auth → slots → jeu)
├── main.jsx                       ← entry point Vite
├── lib/
│   ├── supabase.js                ← client Supabase
│   └── api.js                     ← signUp, signIn, listSaves, saveGame, deleteSave...
├── components/
│   └── UI.jsx                     ← Panel, Button, Input, ScreenHeader (style fantasy)
└── screens/
    ├── AuthScreen.jsx             ← login/signup
    ├── SaveSlotsScreen.jsx        ← liste des 5 slots (créer/charger/supprimer)
    └── GameScreen.jsx             ← wrapper qui injecte la persistance Supabase à Game.jsx
```

## Comment fonctionne la persistance

Le composant `Game` accepte maintenant une prop `persistence` avec 3 méthodes :

```js
{
  load(): Promise<state | null>
  save(state): Promise<bool>
  remove(): Promise<bool>
}
```

`GameScreen.jsx` construit cet objet en pré-bindant le `userId` et le `slot` actifs, puis le passe à `Game`. Toutes les sauvegardes du jeu passent par cette interface.

Si `Game` est utilisé sans la prop `persistence`, il retombe sur un `fallbackPersistence` qui utilise `window.storage` (sandbox Claude) ou `localStorage` (navigateur classique). Le composant reste donc rétrocompatible.

## Roadmap

- [x] Étape 1 : Auth + slots de sauvegarde
- [x] Étape 2 : Intégration de Game.jsx
- [ ] Étape 3 : Déploiement Vercel
- [ ] Étape 4 : Récupération mdp, paramètres, etc.

## Test recommandé

1. Crée un compte → tu arrives sur les slots vides
2. Clique "Nouvelle partie" sur le slot 1 → menu du jeu, "Nouvelle partie" → crée des persos
3. Joue un combat, gagne, l'auto-save écrit la save dans Supabase (slot 1)
4. Bouton "Retour aux parties" en bas du menu → reviens à la liste
5. Le slot 1 affiche maintenant ton avancée (héros, niveau max, or, combats clearés)
6. Clique le slot 2 → "Nouvelle partie" → 2e save indépendante
7. Déconnecte-toi, reconnecte-toi → tes 2 saves sont là
8. Crée un 2e compte → tu as tes propres slots vides (RLS protège bien)
