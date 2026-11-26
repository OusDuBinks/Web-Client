const Game = require('../gameEngine/game');
const startGameLoop = require('../gameEngine/gameLoop');

const activeGames = {};

function removePlayerFromRoom(io, socket, roomId) {
  if (!roomId || !activeGames[roomId]) return;

  const game = activeGames[roomId];
  const pseudo = socket.data.pseudo || 'Un joueur';
  const player = game.state.players[socket.id];

  if (player) {
    if (game.state.status === 'WAITING') {
      delete game.state.players[socket.id];
    } else if (game.state.status === 'PLAYING' && player.isAlive) {
      player.isAlive = false;
      game.events.push(`${pseudo} a quitté la partie`);
    }
  }

  socket.leave(roomId);
  socket.data.roomId = null;

  const connectedSocketsCount = io.sockets.adapter.rooms.get(roomId)?.size || 0;

  io.to(roomId).emit('roomUpdated', {
    roomId,
    playerCount: connectedSocketsCount,
    message: `${pseudo} a quitté la partie.`
  });

  if (connectedSocketsCount === 0) {
    game.state.status = 'ENDED';
    delete activeGames[roomId];
    console.log(`🗑️ Room ${roomId} vide, boucle arrêtée et partie supprimée.`);
  }
}

module.exports = function setupSockets(io) {
  io.on('connection', (socket) => {
    console.log(`🟢 Joueur connecté : ${socket.id}`);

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
        roomId,
        playerCount,
        message: `${pseudo} est prêt !`
      });

      // Démarre dès 2 joueurs prêts (mettre >= 1 uniquement pour tester en solo)
      if (playerCount >= 2 && activeGames[roomId].state.status === 'WAITING') {
        io.to(roomId).emit('gameReady', {
          message: 'La partie commence !',
          gameState: activeGames[roomId].state
        });

        startGameLoop(io, activeGames[roomId]);
      }
    });

    socket.on('leaveRoom', (data) => {
      const roomId = data?.roomId || socket.data.roomId;
      removePlayerFromRoom(io, socket, roomId);
    });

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

    socket.on('disconnect', () => {
      console.log(`🔴 Joueur déconnecté : ${socket.id}`);
      removePlayerFromRoom(io, socket, socket.data.roomId);
    });
  });
};