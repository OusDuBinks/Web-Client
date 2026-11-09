Voici le contenu complet du fichier **`README.md`** à placer à la racine de votre dépôt. Il répond scrupuleusement à l'ensemble des exigences du sujet (prérequis, installation, configuration, démarrage, architecture et rôles).

```markdown
# 💣 Bomberman Multijoueur — Master MIASHS

Projet réalisé dans le cadre du Master MIASHS. Il s'agit d'un jeu Bomberman multijoueur en temps réel fonctionnant dans le navigateur, basé sur une architecture client-serveur autoritaire.

---

## 🚀 Présentation du Projet

* **Multijoueur en temps réel :** Plusieurs joueurs s'affrontent depuis des machines distinctes via Internet/Réseau local (synchronisation via WebSockets).
* **Moteur Graphique Client :** Rendu fluide 2D sur `<canvas>` intégrant les animations des joueurs, bombes, blocs et bonus.
* **Scoreboard Intégré :** Page dédiée en HTML/CSS/JS natif exploitant les données enregistrées dans MongoDB.
* **Architecture :** Monorepo séparé en deux modules (`backend` / `frontend`).

---

## 🛠️ Stack Technique

* **Frontend :** Vue 3 (Composition API), Pixi.js (Moteur graphique Canvas), Vue Router, Socket.IO Client.
* **Backend :** Node.js, Express.js, Socket.IO (Serveur autoritaire 60 FPS).
* **Base de données :** MongoDB (avec l'ODM Mongoose).

---

## 📋 Prérequis

Avant de lancer le projet, assurez-vous d'avoir installé sur votre machine :

1. **Node.js** (v18.0.0 ou supérieure) — [Télécharger Node.js](https://nodejs.org/)
2. **npm** (inclus automatiquement avec Node.js)
3. **MongoDB** :
   * Soit une instance **MongoDB Community Server** installée en local (port par défaut : `27017`).
   * Soit un cluster cloud **MongoDB Atlas** (fournir le lien de connexion dans le `.env`).

---

## ⚙️ Configuration des Variables d'Environnement

Le projet utilise des fichiers `.env` pour gérer la configuration locale.

### 1. Configuration du Backend (`backend/.env`)
Créez un fichier `.env` dans le dossier `backend/` avec les variables suivantes :

```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/bomberman
CLIENT_URL=http://localhost:5173

```

### 2. Configuration du Frontend (`frontend/.env`)

Créez un fichier `.env` dans le dossier `frontend/` avec la variable suivante :

```env
VITE_BACKEND_URL=http://localhost:3000

```

---

## 📦 Installation & Lancement Rapide

Suivez ces étapes pour installer les dépendances et démarrer l'application.

### Étape 1 : Cloner le dépôt

```bash
git clone <URL_DE_VOTRE_DEPOT_GIT>
cd bomberman-miashs

```

### Étape 2 : Installer et lancer le Backend

Dans un premier terminal :

```bash
# Entrer dans le dossier backend
cd backend

# Installer les dépendances
npm install

# Démarrer le serveur en mode développement (avec nodemon)
npm run dev
# (ou "node src/index.js" si nodemon n'est pas configuré)

```

> Le serveur backend s'exécutera sur `http://localhost:3000`.

### Étape 3 : Installer et lancer le Frontend

Dans un second terminal :

```bash
# Entrer dans le dossier frontend
cd frontend

# Installer les dépendances
npm install

# Démarrer le serveur de développement Vite
npm run dev

```

> L'interface web sera accessible sur `http://localhost:5173`.

---

## 🎮 Comment Tester en Multijoueur Local

1. Ouvrez **deux fenêtres ou onglets de navigateur distincts** (ou deux navigateurs différents pour éviter le partage de session) sur `http://localhost:5173`.
2. Saisissez un pseudonyme dans chaque fenêtre et rejoignez le même salon (Room).
3. Cliquez sur **Prêt** pour lancer la partie synchronisée.

---

## 📁 Architecture du Code

```text
bomberman-miashs/
├── backend/                   # Code Serveur & Base de données
│   ├── src/
│   │   ├── config/            # Connexion à MongoDB
│   │   ├── controllers/       # Logique des endpoints REST
│   │   ├── gameEngine/        # Moteur de jeu autoritaire (boucle de jeu 60FPS)
│   │   ├── models/            # Schémas Mongoose (Player, GameHistory)
│   │   ├── routes/            # Routes API (Scoreboard, Stats)
│   │   ├── sockets/           # Gestionnaires d'événements Socket.IO
│   │   └── index.js           # Point d'entrée HTTP & WebSockets
│   └── .env
│
├── frontend/                  # Code Client & Interface Web
│   ├── src/
│   │   ├── assets/            # Spritesheets, sons et images du jeu
│   │   ├── components/        # Composants Vue réutilisables (HUD, Chat, Nav)
│   │   ├── game/              # Gestionnaire de rendu Pixi.js / Canvas
│   │   ├── router/            # Configuration de Vue Router
│   │   ├── services/          # Services API REST et Socket.IO
│   │   ├── views/             # Pages (Home, Game, Scoreboard)
│   │   ├── App.vue
│   │   └── main.js
│   └── .env
│
└── README.md                  # Instructions de déploiement et d'utilisation

```

---

## 👥 Composition de l'Équipe et Répartition des Rôles

* **Membre 1 (Lead Backend & Realtime) :** Architecture serveur autoritaire, gestion des Sockets.IO, boucle de jeu backend, détection des collisions et synchronisation des paquets.
* **Membre 2 (Backend & Database) :** Modélisation MongoDB / Mongoose, création de l'API REST pour les scores, persistance automatique en fin de partie.
* **Membre 3 (Lead Frontend Canvas) :** Moteur graphique client (Pixi.js), gestion des spritesheets, capture des entrées clavier et interpolation de rendu.
* **Membre 4 (Frontend UI/UX & Scoreboard) :** Vues Vue.js (Home, Lobby), développement de la page Scoreboard HTML/CSS/JS natif, HUD de jeu et Responsive Design.
* **Membre 5 (Lead Integration & QA) :** Implémentation des règles de Bonus/Malus, tests d'intégration multi-clients, rédaction du README et préparation de la démo/vidéo de soutenance.
