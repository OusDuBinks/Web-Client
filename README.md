# Bomberman Multijoueur

Jeu d'action multijoueur en temps reel (2 a 4 joueurs), developpe dans le cadre du **Master MIASHS** (Developpement Client Web 2).

Le jeu est egalement accessible en ligne a l'adresse suivante : **[https://bomberman.ol-portfolio.com](https://bomberman.ol-portfolio.com)**.

---

## Architecture Technique

Le projet repose sur une architecture **client-serveur autoritaire** separee en deux applications au sein d'un meme depot :

- **Frontend (`frontend/`) :** Vue.js 3 (Composition API), Vue Router, rendu graphique 2D sur `<canvas>` (60 FPS avec interpolation *Lerp*), effets sonores synthetises via Web Audio API, et tableau des scores en HTML/CSS/JS.
- **Backend (`backend/`) :** Node.js, Express, Socket IO (boucle de simulation serveur a 30 ticks/seconde) et MongoDB Atlas via Mongoose pour la persistance des classements et de l'historique des parties.

```text
Web-Client/
├── backend/
│   └── src/
│       ├── config/db.js               # Connexion MongoDB Atlas
│       ├── controllers/               # Logique metier de l'API REST
│       ├── gameEngine/                # Moteur autoritaire (Game.js) et boucle 30 FPS (gameLoop.js)
│       ├── models/                    # Schemas Mongoose (Player, GameHistory)
│       ├── routes/                    # Endpoints Express (/api/scores/...)
│       ├── sockets/socketHandler.js   # Gestion des salons, role d'hote et evenements temps reel
│       └── server.js                  # Point d'entree serveur HTTP + Socket.IO
└── frontend/
    └── src/
        ├── assets/main.css            # Charte graphique globale et accessibilite
        ├── components/                # Navigation, formulaire profil, HUD, Modale fin, GameCanvas
        ├── composables/               # Gestion clavier fluide (ZQSD / Fleches / Espace)
        ├── router/index.js            # Routes et gardes de navigation
        ├── services/                  # Client Socket.IO et appels REST (fetch)
        ├── stores/session.js          # Etat reactif global et ecouteurs Socket.IO
        ├── utils/                     # Logique pure (couleurs, formatage, audio Web Audio API, classement)
        └── views/                     # Accueil, Salon d'attente, Arene de jeu, Scoreboard, 404

```

---

## Fonctionnalites principales

* **Salons et role d'hote :** Creation de salon avec code partageable, affichage des joueurs presents et prets en temps reel, lancement de la partie reserve a l'hote (a partir de 2 joueurs prets), et blocage des nouvelles entrees lorsqu'une partie est deja en cours.
* **Moteur de jeu autoritaire :** Grille 11x11 avec murs fixes, caisses destructibles, bombes a retardement, explosions en croix et reactions en chaine, flammes actives pendant toute leur duree et bonus de vitesse, nombre de bombes et portee de flamme.
* **Audio Web Audio API :** Effets sonores synthetises sans fichier externe (selection de couleur, statut pret, lancement de partie, pose de bombe, explosion, ramassage de bonus, alerte sous 10 secondes et victoire).
* **Classement et historique :** Enregistrement automatique des resultats dans MongoDB en fin de partie, avec classement triable, recherche par pseudo et historique des matchs.

---

## Repartition des roles

* **Role 1 — Backend Temps Reel & Sockets :** Serveur Node.js/Socket.IO, gestion des salons multi-parties, role d'hote, deplacements et pose de bombes.
* **Role 2 — Base de donnees & API REST :** Modeles Mongoose (`Player`, `GameHistory`), persistance automatique en fin de partie, endpoints `/api/scores/top` et `/api/scores/history`.
* **Role 3 — Moteur de rendu & Controles :** Rendu Canvas 2D (theme Dota 2 Techies), interpolation des mouvements (*Lerp*) et gestion clavier anti-repetition.
* **Role 4 — Frontend UI/UX & Scoreboard :** Routage Vue Router, salon d'attente, HUD en jeu, modale de fin de partie, tableau des scores triable et responsive.
* **Role 5 — Integration, Game Logic & QA :** Algorithme d'explosion en croix, reaction en chaine, generation aleatoire des bonus, conditions de victoire.

---

## Installation et Lancement

### 1. Prerequis

* **Node.js** (v18 ou superieur)
* Une URI de connexion **MongoDB Atlas**

### 2. Configuration des variables d'environnement

Creez un fichier `backend/.env` :

```env
PORT=3000
MONGODB_URI=mongodb+srv://<utilisateur>:<mot_de_passe>@<cluster>.mongodb.net/bomberman?retryWrites=true&w=majority

```

*(Optionnel)* Creez un fichier `frontend/.env` si le backend tourne sur une autre machine :

```env
VITE_BACKEND_URL=http://localhost:3000

```

### 3. Demarrer le Backend et le Frontend

Ouvrez deux terminaux :

```bash
# Terminal 1 : Backend (port 3000)
cd backend
npm install
npm run dev

```

```bash
# Terminal 2 : Frontend (port 5173)
cd frontend
npm install
npm run dev

```

Ouvrez ensuite **`http://localhost:5173`** dans 2 a 4 onglets (ou fenetres privees) pour lancer une partie.

---

## Demonstration Multi-PC (Reseau Local)

Pour jouer depuis plusieurs ordinateurs connectes au meme reseau Wi-Fi :

1. Recuperez l'adresse IPv4 locale du PC hebergeant le serveur (ex. `192.168.1.42` via `ipconfig` ou `ifconfig`).
2. Renseignez `VITE_BACKEND_URL=http://192.168.1.42:3000` dans `frontend/.env`.
3. Lancez le frontend avec l'option `--host` :

```bash
cd frontend
npm run dev -- --host

```
