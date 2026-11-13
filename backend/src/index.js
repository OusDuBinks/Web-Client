const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
require('dotenv').config();


// Import et exécution de la connexion BDD
const connectDB = require('./config/db');
connectDB();


// Initialisation de l'application
const app = express();
app.use(cors()); // Autorise le frontend Vue à communiquer avec l'API
app.use(express.json()); // Permet de lire le JSON dans le body des requêtes API

const server = http.createServer(app);


// Route de test par défaut
app.get('/', (req, res) => {
  res.send('💣 Serveur Bomberman API & WebSockets en ligne !');
});

// Initialisation de Socket.IO avec gestion du CORS pour le frontend
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET", "POST"]
  }
});

// Importation du gestionnaire de sockets
const setupSockets = require('./sockets/socketHandler');
setupSockets(io);

// Lancement du serveur
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Serveur Bomberman démarré sur http://localhost:${PORT}`);
});