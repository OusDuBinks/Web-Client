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

// Connexion à MongoDB Atlas (DB-01)
connectDB();

// Middlewares
app.use(cors());
app.use(express.json());

// Routes API REST (DB-04)
app.get('/', (req, res) => {
  res.json({ status: 'OK', message: 'API Bomberman opérationnelle' });
});
app.use('/api/scores', scoreRoutes);

// Configuration Socket.IO
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

setupSockets(io);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Serveur Bomberman démarré sur http://localhost:${PORT}`);
});