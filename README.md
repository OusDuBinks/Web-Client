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
