const Game = require('../gameEngine/game');
const startGameLoop = require('../gameEngine/gameLoop');

// Stocke les parties en cours en mémoire par code de salon
const activeGames = {};

// Initialise la structure des membres d'un salon (présents dans le lobby, prêts ou non)
function ensureRoomMembers(game) {
  if (!game.lobbyMembers) {
    game.lobbyMembers = {};
  }
  return game.lobbyMembers;
}

// Construit la liste des membres du salon pour l'affichage en temps réel dans le lobby
function getRoomMembersSummary(game) {
  const members = ensureRoomMembers(game);
  return Object.values(members).map((m) => ({
    id: m.id,
    pseudo: m.pseudo,
    color: m.color,
    ready: Boolean(m.ready),
  }));
}

// Compte uniquement les membres ayant cliqué sur "Je suis prêt"
function getReadyCount(game) {
  return getRoomMembersSummary(game).filter((m) => m.ready).length;
}

// Assure l'existence de l'instance de salon et renvoie l'objet associé
function getOrCreateRoom(roomId) {
  if (!activeGames[roomId] || activeGames[roomId].state.status === 'ENDED') {
    activeGames[roomId] = new Game(roomId);
    activeGames[roomId].hostId = null;
    activeGames[roomId].lobbyMembers = {};
  }
  return activeGames[roomId];
}

// Diffuse l'état courant du salon (membres, prêts, hôte) à tous les sockets de la room
function broadcastRoomState(io, roomId, message = null) {
  const game = activeGames[roomId];
  if (!game) return;

  const players = getRoomMembersSummary(game);
  const playerCount = getReadyCount(game);

  io.to(roomId).emit('roomUpdated', {
    roomId,
    playerCount,
    memberCount: players.length,
    hostId: game.hostId,
    players,
    ...(message ? { message } : {}),
  });
}

// Retire un joueur d'un salon, transfère le rôle d'hôte si l'hôte part et supprime la partie si vide
function removePlayerFromRoom(io, socket, roomId) {
  if (!roomId || !activeGames[roomId]) return;

  const game = activeGames[roomId];
  const members = ensureRoomMembers(game);
  const pseudo = members[socket.id]?.pseudo || socket.data.pseudo || 'Un joueur';
  const player = game.state.players[socket.id];

  if (player) {
    if (game.state.status === 'WAITING') {
      delete game.state.players[socket.id];
    } else if (game.state.status === 'PLAYING' && player.isAlive) {
      player.isAlive = false;
      game.events.push(`${pseudo} a quitté la partie`);
    }
  }

  delete members[socket.id];
  socket.leave(roomId);
  socket.data.roomId = null;

  const remainingMembers = getRoomMembersSummary(game);
  const connectedSocketsCount = io.sockets.adapter.rooms.get(roomId)?.size || 0;

  // Si l'hôte quitte le salon, transfère la main à un autre membre présent
  if (game.hostId === socket.id) {
    const nextHostId =
      remainingMembers.find((m) => m.ready)?.id ||
      remainingMembers[0]?.id ||
      Array.from(io.sockets.adapter.rooms.get(roomId) || [])[0] ||
      null;
    game.hostId = nextHostId;
  }

  broadcastRoomState(io, roomId, `${pseudo} a quitté le salon.`);

  if (connectedSocketsCount === 0) {
    game.state.status = 'ENDED';
    delete activeGames[roomId];
    console.log(`Room ${roomId} vide, boucle arrêtée et partie supprimée.`);
  }
}

module.exports = function setupSockets(io) {
  io.on('connection', (socket) => {
    console.log(`Joueur connecté : ${socket.id}`);

    // Enregistre l'arrivée d'un joueur dans le salon (pas encore prêt) et désigne l'hôte s'il crée le salon
    socket.on('enterRoom', (data = {}) => {
      const { roomId, pseudo, color, asCreator } = data;
      if (!roomId) return;

      const game = getOrCreateRoom(roomId);
      if (game.state.status !== 'WAITING') {
        socket.emit('roomError', {
          message: 'Une partie est déjà en cours dans ce salon.',
        });
        return;
      }

      socket.join(roomId);
      socket.data.pseudo = pseudo || socket.data.pseudo || 'Joueur';
      socket.data.roomId = roomId;

      if (asCreator || !game.hostId) {
        game.hostId = socket.id;
      }

      const members = ensureRoomMembers(game);
      const existing = members[socket.id];
      members[socket.id] = {
        id: socket.id,
        pseudo: pseudo || existing?.pseudo || 'Joueur',
        color: color || existing?.color || 'white',
        ready: Boolean(existing?.ready),
      };

      broadcastRoomState(io, roomId);
    });

    // Déclare le créateur du salon dès sa création
    socket.on('createRoom', (data = {}) => {
      const { roomId, pseudo, color } = data;
      if (!roomId) return;

      const game = getOrCreateRoom(roomId);
      if (game.state.status !== 'WAITING') {
        socket.emit('roomError', {
          message: 'Une partie est déjà en cours dans ce salon.',
        });
        return;
      }

      socket.join(roomId);
      socket.data.pseudo = pseudo || socket.data.pseudo || 'Hôte';
      socket.data.roomId = roomId;

      game.hostId = socket.id;

      const members = ensureRoomMembers(game);
      members[socket.id] = {
        id: socket.id,
        pseudo: pseudo || members[socket.id]?.pseudo || 'Hôte',
        color: color || members[socket.id]?.color || 'white',
        ready: Boolean(members[socket.id]?.ready),
      };

      console.log(`Salon ${roomId} créé par ${socket.data.pseudo} (hôte)`);
      broadcastRoomState(io, roomId);
    });

    // Marque le joueur comme prêt uniquement si le salon est en attente (WAITING)
    socket.on('joinRoom', (data = {}) => {
      const { roomId, pseudo, color, asCreator } = data;
      if (!roomId) return;

      const game = getOrCreateRoom(roomId);

      // Refuse l'entrée d'un nouveau joueur si la partie est déjà lancée
      if (game.state.status !== 'WAITING') {
        socket.emit('roomError', {
          message: 'Impossible de rejoindre : la partie est déjà en cours.',
        });
        return;
      }

      socket.join(roomId);
      socket.data.pseudo = pseudo;
      socket.data.roomId = roomId;

      if (asCreator || !game.hostId) {
        game.hostId = socket.id;
      }

      const members = ensureRoomMembers(game);
      members[socket.id] = {
        id: socket.id,
        pseudo,
        color: color || 'white',
        ready: true,
      };

      game.addPlayer(socket.id, pseudo, color);

      const readyCount = getReadyCount(game);
      console.log(`${pseudo} (${color || 'white'}) est prêt dans la room ${roomId} (${readyCount}/4)`);

      broadcastRoomState(io, roomId, `${pseudo} est prêt !`);
    });

    // Lance la partie uniquement si l'hôte en fait la demande avec au moins 2 joueurs prêts
    socket.on('startGame', (data) => {
      const roomId = data?.roomId || socket.data.roomId;
      const game = activeGames[roomId];
      if (!game || game.state.status !== 'WAITING') return;

      const readyCount = getReadyCount(game);
      if (game.hostId !== socket.id || readyCount < 2) return;

      io.to(roomId).emit('gameReady', {
        message: 'La partie commence !',
        gameState: game.state,
      });

      startGameLoop(io, game);
    });

    // Départ volontaire via le bouton Quitter
    socket.on('leaveRoom', (data) => {
      const roomId = data?.roomId || socket.data.roomId;
      removePlayerFromRoom(io, socket, roomId);
    });

    // Déplacement du joueur
    socket.on('playerMove', (direction) => {
      const roomId = socket.data.roomId;
      if (!roomId || !activeGames[roomId]) return;
      activeGames[roomId].processMove(socket.id, direction);
    });

    // Pose d'une bombe
    socket.on('placeBomb', () => {
      const roomId = socket.data.roomId;
      if (!roomId || !activeGames[roomId]) return;
      activeGames[roomId].placeBomb(socket.id);
    });

    // Fermeture de l'onglet ou rafraîchissement (F5)
    socket.on('disconnect', () => {
      console.log(`Joueur déconnecté : ${socket.id}`);
      removePlayerFromRoom(io, socket, socket.data.roomId);
    });
  });
};