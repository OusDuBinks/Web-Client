const Game = require('../gameEngine/game');
const startGameLoop = require('../gameEngine/gameLoop');

// Variable globale pour stocker les parties en cours
const activeGames = {}; 

function removePlayerFromRoom(io, socket, roomId) {
  if (!roomId || !activeGames[roomId]) return;

  const game = activeGames[roomId];
  const pseudo = socket.data.pseudo || 'Un joueur';

  if (game.state.players[socket.id]) {
    delete game.state.players[socket.id];
    console.log(`🧹 ${pseudo} retiré du GameState de la room ${roomId}`);
  }

  socket.leave(roomId);
  socket.data.roomId = null;

  const remainingPlayers = Object.keys(game.state.players).length;

  io.to(roomId).emit('roomUpdated', { 
    roomId: roomId,
    playerCount: remainingPlayers,
    message: `${pseudo} a quitté la partie.` 
  });

  // Si le salon est vide, on stoppe la boucle de jeu ET on nettoie la mémoire
  if (remainingPlayers === 0) {
    game.state.status = 'ENDED';
    delete activeGames[roomId];
    console.log(`🗑️ Room ${roomId} vide, boucle arrêtée et partie supprimée.`);
  }
}

module.exports = function setupSockets(io) {
  
  // Lorsqu'un joueur se connecte au site
  io.on('connection', (socket) => {
    console.log(`🟢 Joueur connecté : ${socket.id}`);

    // ==========================================
    // 1. REJOINDRE UN SALON (Bouton "Je suis prêt")
    // ==========================================
    socket.on('joinRoom', (data) => {
      const { roomId, pseudo, color } = data;
      
      socket.join(roomId);
      socket.data.pseudo = pseudo;
      socket.data.roomId = roomId;

      if (!activeGames[roomId]) {
        activeGames[roomId] = new Game(roomId);
        console.log(`🗺️ Nouvelle carte générée pour la room ${roomId}`);
      }

      activeGames[roomId].addPlayer(socket.id, pseudo, color);

      const playerCount = Object.keys(activeGames[roomId].state.players).length;
      console.log(`👤 ${pseudo} (${color || 'white'}) a rejoint la room ${roomId} (${playerCount}/4)`);

      io.to(roomId).emit('roomUpdated', { 
        roomId: roomId,
        playerCount: playerCount,
        message: `${pseudo} est prêt !` 
      });

      // Démarre dès que 2 joueurs sont prêts (mettre >= 1 uniquement pour tester seul)
      if (playerCount >= 2 && activeGames[roomId].state.status === 'WAITING') {
        io.to(roomId).emit('gameReady', { 
          message: "La partie commence !",
          gameState: activeGames[roomId].state 
        });
        
        startGameLoop(io, activeGames[roomId]);
      }
    });

    // ==========================================
    // 2. QUITTER LE SALON EXPLICITEMENT
    // ==========================================
    socket.on('leaveRoom', (data) => {
      const roomId = data?.roomId || socket.data.roomId;
      removePlayerFromRoom(io, socket, roomId);
    });

    // ==========================================
    // 3. RÉCEPTION DES INPUTS JOUEURS (EN JEU)
    // ==========================================
    socket.on('playerMove', (direction) => {
      const roomId = socket.data.roomId;
      if (!roomId || !activeGames[roomId]) return;

      activeGames[roomId].processMove(socket.id, direction);
    });

    socket.on('placeBomb', () => {
      const roomId = socket.data.roomId;
      if (!roomId || !activeGames[roomId]) return;

      activeGames[roomId].placeBomb(socket.id);
    });

    // ==========================================
    // 4. DÉCONNEXION (FERMETURE / F5)
    // ==========================================
    socket.on('disconnect', () => {
      console.log(`🔴 Joueur déconnecté : ${socket.id}`);
      removePlayerFromRoom(io, socket, socket.data.roomId);
    });
  });
};