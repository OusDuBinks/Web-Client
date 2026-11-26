const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
require('dotenv').config();

const connectDB = require('./config/db');
const setupSockets = require('./sockets/socketHandler');
const scoreRoutes = require('./routes/scoreRoutes');

const app = express();
const server = http.createServer(app);

// Connexion à la base MongoDB
connectDB();

// Configuration des middlewares Express
app.use(cors());
app.use(express.json());

// Routes de l'API REST
app.get('/', (req, res) => {
  res.json({ status: 'OK', message: 'API Bomberman opérationnelle' });
});
app.use('/api/scores', scoreRoutes);

// Initialisation de Socket.IO
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

setupSockets(io);

// Démarrage du serveur HTTP
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Serveur Bomberman démarré sur http://localhost:${PORT}`);
});