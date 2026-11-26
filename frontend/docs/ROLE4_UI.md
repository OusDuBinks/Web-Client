# Rôle 4 — Frontend UI/UX & Scoreboard

Ce document décrit ce qui a été réalisé pour les tickets UI-01 à UI-05 et ce que l'interface attend des autres rôles.

## Pages et routes (UI-01)

| Route | Vue | Rôle |
|---|---|---|
| `/` | `HomeView.vue` | Pseudo, couleur, créer un salon ou rejoindre avec un code |
| `/lobby/:roomId` | `LobbyView.vue` | Salon d'attente : lien d'invitation, bouton « Je suis prêt », activité du salon |
| `/game/:roomId` | `GameView.vue` | HUD + zone de jeu + fenêtre de fin de partie |
| `/scoreboard` | `ScoreboardView.vue` | Tableau des scores obligatoire (HTML/CSS/JS) |
| autre | `NotFoundView.vue` | Page 404 |

- On ne peut pas ouvrir `/game/...` directement : le routeur renvoie vers le salon tant que le joueur n'a pas cliqué « Je suis prêt ».
- Le code de salon est mis en majuscules dans l'URL : un lien `/lobby/k7qxm` devient `/lobby/K7QXM`.
- La charte graphique est dans `src/assets/main.css` (variables CSS `--accent`, `--surface`…). Les composants l'utilisent au lieu de couleurs codées en dur.

## Organisation du code

```text
src/
├── assets/main.css            # charte graphique globale
├── components/
│   ├── AppNav.vue             # barre de navigation + indicateur de connexion
│   ├── ProfileForm.vue        # champs pseudo + couleur (accueil et salon)
│   └── game/
│       ├── GameHud.vue        # chronomètre, joueurs en vie, bonus (UI-04)
│       ├── GameOverModal.vue  # Victoire / Game Over / Égalité (UI-04)
│       └── BoardPreview.vue   # PROVISOIRE : plateau en HTML, remplacé par GameCanvas (Rôle 3)
├── services/
│   ├── socket.js              # connexion Socket.IO unique
│   ├── api.js                 # appels REST du scoreboard
│   └── demoData.js            # données fictives si l'API ne répond pas
├── stores/session.js          # état partagé : profil, salon, gameState + écouteurs Socket.IO
├── utils/                     # logique pure, testée (format, scoreboard, hud, couleurs)
└── views/                     # une vue par route
```

Les écouteurs Socket.IO sont branchés une seule fois dans `stores/session.js`. Le passage du salon au jeu ne perd donc aucun `gameStateUpdate`.

## Événements Socket.IO utilisés (contrat avec le Rôle 1)

| Sens | Événement | Données | Utilisation |
|---|---|---|---|
| client → serveur | `joinRoom` | `{ roomId, pseudo, color }` | bouton « Je suis prêt » |
| client → serveur | `leaveRoom` | `{ roomId }` | bouton « Quitter » (le client se déconnecte aussi, ce que le serveur gère déjà) |
| client → serveur | `playerMove` | `'UP' \| 'DOWN' \| 'LEFT' \| 'RIGHT'` | clavier |
| client → serveur | `placeBomb` | — | barre d'espace |
| serveur → client | `roomUpdated` | `{ playerCount, message }` | compteur et journal du salon |
| serveur → client | `gameReady` | `{ message, gameState }` | passage automatique à la page de jeu |
| serveur → client | `gameStateUpdate` | `gameState` | HUD et plateau |
| serveur → client | `gameOver` | `{ message }` | fenêtre de fin de partie |

Champs du `gameState` lus par le HUD : `timer`, `status`, `players[id].{ id, pseudo, isAlive, maxBombs, bombPower, speed, color }`.

À ajouter côté serveur (Rôle 1) :

- enregistrer `color` dans `addPlayer` pour que chaque joueur garde sa couleur chez tous les clients ;
- gérer `leaveRoom` (aujourd'hui seule la déconnexion retire le joueur) ;
- ne plus lancer la partie dès 1 joueur (mode test actuel) mais quand tous les joueurs sont prêts.

La fin de partie est détectée côté client par l'événement `gameOver`, par `status === 'ENDED'`, ou quand il ne reste qu'un joueur en vie. Le serveur actuel n'émet `gameOver` qu'à la fin du chronomètre.

## API REST attendue (contrat avec le Rôle 2, ticket DB-04)

Adresse de base : `VITE_BACKEND_URL` (fichier `frontend/.env`, par défaut `http://localhost:3000`).

### `GET /api/scores/top?limit=100`

```json
[
  { "_id": "…", "pseudo": "Bombix", "stats": { "wins": 14, "gamesPlayed": 22, "kills": 31, "bombsPlaced": 412 } }
]
```

Les statistiques peuvent être à la racine ou dans `stats`. Une réponse enveloppée (`{ "data": [...] }`) est aussi acceptée. Le classement est recalculé côté client : victoires, puis % de victoires, puis éliminations.

### `GET /api/scores/history?limit=30`

```json
[
  { "_id": "…", "date": "2026-11-17T14:20:00Z", "duration": 134, "players": ["Bombix", "Pixel"], "winner": "Bombix" }
]
```

`players` peut contenir des chaînes ou des objets `{ pseudo }`. `winner` vaut `null` en cas d'égalité.

Tant que ces routes n'existent pas, la page affiche une erreur avec un bouton « Afficher des données de démonstration ».

## Scoreboard (UI-03)

- Page Web classique : vrai `<table>` HTML, en-têtes `<th scope>`, CSS dédié, aucun canvas.
- Tri en cliquant sur les en-têtes de colonne (`aria-sort` mis à jour pour les lecteurs d'écran).
- Recherche par pseudo, sans tenir compte des majuscules ni des accents.
- Podium des 3 premiers, onglet « Historique » des dernières parties.
- Actualisation automatique toutes les 30 s (en pause si l'onglet est caché) et bouton « Actualiser ».

## HUD (UI-04)

- Chronomètre au format `m:ss`, qui clignote en rouge sous 30 s.
- Une carte par joueur : couleur, pseudo, « vous », ❤️ / 💀, et 💣 bombes, 🔥 portée, ⚡ vitesse. Les valeurs au-dessus du départ (bonus ramassé) sont en jaune.
- Bandeau « mode spectateur » quand on est éliminé et bandeau d'erreur si la connexion est perdue.
- Fenêtre de fin : titre adapté (Victoire, Game Over, Égalité, Temps écoulé), classement de la partie, boutons Nouvelle partie / Voir les scores / Accueil.

## Responsive et accessibilité (UI-05)

- Mises en page en grille qui passent sur une colonne sous 820 px / 760 px.
- Sous 680 px, les lignes du scoreboard deviennent des cartes (étiquettes issues de `data-label`).
- Cibles tactiles d'au moins 44 px, focus clavier visible, lien « Aller au contenu ».
- Libellés de formulaire, `aria-live` pour le journal du salon, `role="dialog"` pour la fin de partie.
- Animations désactivées si l'utilisateur a choisi `prefers-reduced-motion`.

## Intégration avec le Rôle 3

Dans `GameView.vue`, remplacer :

```vue
<BoardPreview v-if="state" :state="state" :my-id="session.myId" />
```

par le composant `GameCanvas.vue`, puis supprimer `BoardPreview.vue` et sa gestion du clavier, qui sera reprise par FRONT-04. Le HUD et les bandeaux sont déjà superposés à cette zone.

## Tests

```bash
cd frontend
npm run test:unit -- --run
```

Les tests couvrent le routeur, le tri, la recherche et le classement du scoreboard, la détection de fin de partie et le formatage.
