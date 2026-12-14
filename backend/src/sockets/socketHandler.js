const { randomUUID } = require('crypto');
const Game = require('../gameEngine/game');
const startGameLoop = require('../gameEngine/gameLoop');

const MAX_ROOM_MEMBERS = 4;
const activeGames = new Map();
const gamesByGeneration = new Map();

function normalizeRoomId(value) {
  if (typeof value !== 'string') return null;
  const roomId = value.trim().toUpperCase();
  return /^[A-Z0-9-]{4,12}$/.test(roomId) ? roomId : null;
}

function getSocketRoomId(game) {
  return `room:${game.roomId}:${game.generationId}`;
}

function ensureRoomMembers(game) {
  if (!game.lobbyMembers) game.lobbyMembers = {};
  return game.lobbyMembers;
}

function getRoomMembersSummary(game) {
  return Object.values(ensureRoomMembers(game)).map((member) => ({
    id: member.id,
    pseudo: member.pseudo,
    color: member.color,
    ready: Boolean(member.ready),
  }));
}

function getReadyCount(game) {
  return getRoomMembersSummary(game).filter((member) => member.ready).length;
}

function createGame(roomId, hostId = null) {
  const game = new Game(roomId);
  game.generationId = randomUUID();
  game.socketRoomId = getSocketRoomId(game);
  game.hostId = hostId;
  game.lobbyMembers = {};
  game.pendingReplay = false;
  return game;
}

function registerGame(game) {
  activeGames.set(game.roomId, game);
  gamesByGeneration.set(game.generationId, game);
}

function getRoomState(game, message = null) {
  const players = getRoomMembersSummary(game);
  return {
    roomId: game.roomId,
    generationId: game.generationId,
    playerCount: getReadyCount(game),
    memberCount: players.length,
    hostId: game.hostId,
    players,
    ...(message ? { message } : {}),
  };
}

function broadcastRoomState(io, game, message = null) {
  io.to(game.socketRoomId).emit('roomUpdated', getRoomState(game, message));
}

function sendRoomError(socket, message, context = {}) {
  socket.emit('roomError', { message, ...context });
}

function acknowledge(ack, result) {
  if (typeof ack === 'function') ack(result);
}

function getRoomForRequest(data, socket, requireActive = true) {
  const roomId = normalizeRoomId(data?.roomId || socket.data.roomId);
  if (!roomId) return null;

  const generationId = data?.generationId || socket.data.generationId;
  const game = generationId
    ? gamesByGeneration.get(generationId)
    : activeGames.get(roomId);

  if (!game || game.roomId !== roomId) return null;
  if (requireActive && activeGames.get(roomId) !== game) return null;
  return game;
}

function capacityError(game, socket) {
  const members = ensureRoomMembers(game);
  const isMember = Object.prototype.hasOwnProperty.call(members, socket.id);

  if (game.pendingReplay && game.hostId !== socket.id) {
    return 'Le nouvel hôte doit rejoindre le salon avant les autres joueurs.';
  }
  if (!isMember && Object.keys(members).length >= MAX_ROOM_MEMBERS) {
    return 'Ce salon est complet (4 joueurs maximum).';
  }
  return null;
}

function detachFromPreviousGeneration(io, socket, targetGame) {
  const previousGenerationId = socket.data.generationId;
  if (!previousGenerationId || previousGenerationId === targetGame.generationId) return;

  const previousGame = gamesByGeneration.get(previousGenerationId);
  if (previousGame) removePlayerFromRoom(io, socket, previousGame);
}

function admitSocket(io, socket, game, { pseudo, color, ready }) {
  const members = ensureRoomMembers(game);
  const existing = members[socket.id];
  const admissionError = capacityError(game, socket);
  if (admissionError) return admissionError;

  const pendingReplayId = socket.data.pendingReplayGenerationId;
  if (pendingReplayId && pendingReplayId !== game.generationId) {
    const pendingGame = gamesByGeneration.get(pendingReplayId);
    if (pendingGame?.pendingReplay) {
      if (pendingGame.replayCreatorId !== socket.id) {
        return 'Impossible de quitter pendant la création de la nouvelle partie.';
      }
      cancelPendingReplay(io, pendingGame);
      if (activeGames.get(pendingGame.roomId) === pendingGame) {
        return 'Impossible d’annuler la nouvelle génération.';
      }
    }
    delete socket.data.pendingReplayGenerationId;
  }

  detachFromPreviousGeneration(io, socket, game);

  const member = members[socket.id] || {
    id: socket.id,
    pseudo: pseudo || socket.data.pseudo || 'Joueur',
    color: color || 'white',
    ready: false,
  };
  member.pseudo = pseudo || member.pseudo || 'Joueur';
  member.color = color || member.color || 'white';
  member.ready = Boolean(member.ready || ready);
  members[socket.id] = member;

  socket.join(game.socketRoomId);
  socket.data.pseudo = member.pseudo;
  socket.data.roomId = game.roomId;
  socket.data.generationId = game.generationId;
  if (socket.data.pendingReplayGenerationId === game.generationId) {
    delete socket.data.pendingReplayGenerationId;
  }
  return null;
}

function cancelPendingReplay(io, pendingGame) {
  if (!pendingGame?.pendingReplay || Object.keys(ensureRoomMembers(pendingGame)).length > 0) return;

  const sourceGame =
    gamesByGeneration.get(pendingGame.replayFromGenerationId) || pendingGame.replaySourceGame;
  const sourceSocketCount = sourceGame
    ? io.sockets.adapter.rooms.get(sourceGame.socketRoomId)?.size || 0
    : 0;
  const sourceHasMembers =
    sourceGame && (Object.keys(ensureRoomMembers(sourceGame)).length > 0 || sourceSocketCount > 0);

  if (activeGames.get(pendingGame.roomId) === pendingGame) {
    if (sourceHasMembers) {
      activeGames.set(pendingGame.roomId, sourceGame);
      gamesByGeneration.set(sourceGame.generationId, sourceGame);
    } else {
      activeGames.delete(pendingGame.roomId);
    }
  }

  gamesByGeneration.delete(pendingGame.generationId);
  if (sourceGame) {
    sourceGame.replayGenerationId = null;
    if (!sourceHasMembers) gamesByGeneration.delete(sourceGame.generationId);
    io.to(sourceGame.socketRoomId).emit('roomReplayCancelled', {
      roomId: sourceGame.roomId,
      generationId: sourceGame.generationId,
      message: 'La nouvelle partie a été annulée car son hôte s’est déconnecté.',
    });
  }
}

function finalizePendingReplay(io, game, socket) {
  if (!game.pendingReplay || game.hostId !== socket.id) return;

  game.pendingReplay = false;
  const sourceGame =
    gamesByGeneration.get(game.replayFromGenerationId) || game.replaySourceGame;
  if (!sourceGame) return;

  io.to(sourceGame.socketRoomId).emit('roomGenerationCreated', {
    roomId: game.roomId,
    previousGenerationId: sourceGame.generationId,
    generationId: game.generationId,
  });
}

function removePlayerFromRoom(io, socket, game) {
  if (!game) return;
  const members = ensureRoomMembers(game);
  const member = members[socket.id];
  if (!member) return;

  const pseudo = member.pseudo || socket.data.pseudo || 'Un joueur';
  const player = game.state.players[socket.id];

  if (player && game.state.status === 'WAITING') {
    delete game.state.players[socket.id];
  } else if (player && game.state.status === 'PLAYING' && player.isAlive) {
    player.isAlive = false;
    game.events.push(`${pseudo} a quitté la partie`);
  }

  delete members[socket.id];
  socket.leave(game.socketRoomId);

  if (socket.data.generationId === game.generationId) {
    socket.data.roomId = null;
    socket.data.generationId = null;
  }

  if (game.hostId === socket.id) {
    const remainingMembers = getRoomMembersSummary(game);
    game.hostId =
      remainingMembers.find((remaining) => remaining.ready)?.id ||
      remainingMembers[0]?.id ||
      null;
  }

  broadcastRoomState(io, game, `${pseudo} a quitté le salon.`);

  const connectedSocketsCount = io.sockets.adapter.rooms.get(game.socketRoomId)?.size || 0;
  if (connectedSocketsCount === 0) {
    if (activeGames.get(game.roomId) === game) activeGames.delete(game.roomId);
    gamesByGeneration.delete(game.generationId);
  }
}

module.exports = function setupSockets(io, gameLoop = startGameLoop) {
  io.on('connection', (socket) => {
    console.log(`Joueur connecté : ${socket.id}`);

    socket.on('createRoom', (data = {}, ack) => {
      const roomId = normalizeRoomId(data?.roomId);
      if (!roomId) {
        const message = 'Code de salon invalide.';
        const context = { roomId: data?.roomId, operation: 'createRoom', requestId: data?.requestId };
        sendRoomError(socket, message, context);
        acknowledge(ack, { ok: false, message, ...context });
        return;
      }

      const existing = activeGames.get(roomId);
      if (existing) {
        const isCreatorRetry =
          existing.state.status === 'WAITING' &&
          existing.hostId === socket.id &&
          existing.lobbyMembers[socket.id] &&
          socket.data.generationId === existing.generationId;
        if (isCreatorRetry) {
          acknowledge(ack, {
            ok: true,
            roomId,
            generationId: existing.generationId,
            roomState: getRoomState(existing),
          });
          return;
        }

        const message = 'Ce code de salon est déjà utilisé.';
        const context = { roomId, operation: 'createRoom', requestId: data?.requestId };
        sendRoomError(socket, message, context);
        acknowledge(ack, { ok: false, message, ...context });
        return;
      }

      const game = createGame(roomId, socket.id);
      registerGame(game);
      const message = admitSocket(io, socket, game, {
        pseudo: data?.pseudo || 'Hôte',
        color: data?.color || 'white',
        ready: false,
      });

      if (message) {
        activeGames.delete(roomId);
        gamesByGeneration.delete(game.generationId);
        const context = { roomId, operation: 'createRoom', requestId: data?.requestId };
        sendRoomError(socket, message, context);
        acknowledge(ack, { ok: false, message, ...context });
        return;
      }

      console.log(`Salon ${roomId} créé par ${socket.data.pseudo} (hôte)`);
      broadcastRoomState(io, game);
      acknowledge(ack, {
        ok: true,
        roomId,
        generationId: game.generationId,
        roomState: getRoomState(game),
      });
    });

    socket.on('enterRoom', (data = {}, ack) => {
      const roomId = normalizeRoomId(data?.roomId);
      const context = {
        roomId: roomId || data?.roomId,
        generationId: data?.generationId,
        operation: 'enterRoom',
        requestId: data?.requestId,
      };
      const game = roomId
        ? data?.generationId
          ? gamesByGeneration.get(data.generationId)
          : activeGames.get(roomId)
        : null;

      if (!game || game.roomId !== roomId || activeGames.get(roomId) !== game) {
        const message = 'Ce salon est introuvable.';
        sendRoomError(socket, message, context);
        acknowledge(ack, { ok: false, message, ...context });
        return;
      }
      if (game.state.status !== 'WAITING') {
        const message = 'Une partie est déjà en cours dans ce salon.';
        sendRoomError(socket, message, context);
        acknowledge(ack, { ok: false, message, ...context });
        return;
      }

      const message = admitSocket(io, socket, game, {
        pseudo: data?.pseudo,
        color: data?.color,
        ready: false,
      });
      if (message) {
        sendRoomError(socket, message, context);
        acknowledge(ack, { ok: false, message, ...context });
        return;
      }

      broadcastRoomState(io, game);

      finalizePendingReplay(io, game, socket);

      acknowledge(ack, {
        ok: true,
        roomId,
        generationId: game.generationId,
        roomState: getRoomState(game),
        requestId: data?.requestId,
      });
    });

    socket.on('joinRoom', (data = {}, ack) => {
      const roomId = normalizeRoomId(data?.roomId || socket.data.roomId);
      const context = {
        roomId: roomId || data?.roomId,
        generationId: data?.generationId || socket.data.generationId,
        operation: 'joinRoom',
      };
      const game = roomId
        ? data?.generationId
          ? gamesByGeneration.get(data.generationId)
          : socket.data.generationId
            ? gamesByGeneration.get(socket.data.generationId)
            : activeGames.get(roomId)
        : null;

      if (!game || game.roomId !== roomId || activeGames.get(roomId) !== game) {
        const message = 'Ce salon est introuvable.';
        sendRoomError(socket, message, context);
        acknowledge(ack, { ok: false, message, ...context });
        return;
      }
      if (game.state.status !== 'WAITING') {
        const message = 'Impossible de rejoindre : la partie est déjà lancée.';
        sendRoomError(socket, message, context);
        acknowledge(ack, { ok: false, message, ...context });
        return;
      }

      const members = ensureRoomMembers(game);
      const alreadyReady = Boolean(members[socket.id]?.ready && game.state.players[socket.id]);
      if (alreadyReady) {
        finalizePendingReplay(io, game, socket);
        acknowledge(ack, { ok: true, roomId, generationId: game.generationId });
        return;
      }

      const pseudo = data?.pseudo || socket.data.pseudo || 'Joueur';
      const color = data?.color || 'white';
      const message = admitSocket(io, socket, game, { pseudo, color, ready: true });
      if (message) {
        sendRoomError(socket, message, context);
        acknowledge(ack, { ok: false, message, ...context });
        return;
      }

      if (!game.state.players[socket.id]) {
        game.addPlayer(socket.id, pseudo, color);
      }

      const readyCount = getReadyCount(game);
      console.log(`${pseudo} (${color}) est prêt dans la room ${roomId} (${readyCount}/4)`);
      broadcastRoomState(io, game, `${pseudo} est prêt !`);
      finalizePendingReplay(io, game, socket);
      acknowledge(ack, { ok: true, roomId, generationId: game.generationId });
    });

    socket.on('replayRoom', (data = {}, ack) => {
      const roomId = normalizeRoomId(data?.roomId);
      const generationId = data?.generationId;
      const sourceGame = generationId ? gamesByGeneration.get(generationId) : null;

      if (
        !roomId ||
        !sourceGame ||
        sourceGame.roomId !== roomId ||
        socket.data.roomId !== roomId ||
        socket.data.generationId !== generationId ||
        !sourceGame.lobbyMembers[socket.id] ||
        sourceGame.hostId !== socket.id ||
        sourceGame.state.status !== 'ENDED'
      ) {
        acknowledge(ack, { ok: false, message: 'Seul l’hôte du salon terminé peut relancer une partie.' });
        return;
      }

      if (sourceGame.replayGenerationId) {
        const existingGeneration = gamesByGeneration.get(sourceGame.replayGenerationId);
        if (existingGeneration && existingGeneration.replayCreatorId === socket.id) {
          acknowledge(ack, {
            ok: true,
            roomId,
            previousGenerationId: generationId,
            generationId: existingGeneration.generationId,
          });
          return;
        }
      }

      if (activeGames.get(roomId) !== sourceGame) {
        acknowledge(ack, { ok: false, message: 'Une nouvelle génération existe déjà pour ce salon.' });
        return;
      }

      const nextGame = createGame(roomId, socket.id);
      nextGame.pendingReplay = true;
      nextGame.replayFromGenerationId = sourceGame.generationId;
      nextGame.replaySourceGame = sourceGame;
      nextGame.replayCreatorId = socket.id;
      sourceGame.replayGenerationId = nextGame.generationId;
      registerGame(nextGame);
      socket.data.pendingReplayGenerationId = nextGame.generationId;

      acknowledge(ack, {
        ok: true,
        roomId,
        previousGenerationId: generationId,
        generationId: nextGame.generationId,
      });
    });

    socket.on('startGame', (data = {}) => {
      const roomId = normalizeRoomId(data?.roomId || socket.data.roomId);
      const generationId = data?.generationId || socket.data.generationId;
      const game = generationId ? gamesByGeneration.get(generationId) : null;
      if (
        !game ||
        game.roomId !== roomId ||
        activeGames.get(roomId) !== game ||
        socket.data.roomId !== roomId ||
        socket.data.generationId !== game.generationId ||
        !socket.rooms.has(game.socketRoomId) ||
        !game.lobbyMembers[socket.id] ||
        game.state.status !== 'WAITING' ||
        game.hostId !== socket.id ||
        getReadyCount(game) < 2
      ) {
        return;
      }

      io.to(game.socketRoomId).emit('gameReady', {
        message: 'La partie commence !',
        generationId: game.generationId,
        gameState: game.state,
      });
      gameLoop(io, game);
    });

    socket.on('leaveRoom', (data = {}) => {
      const game = getRoomForRequest(data, socket, false);
      if (game && socket.data.generationId === game.generationId) {
        removePlayerFromRoom(io, socket, game);
      }
    });

    socket.on('playerMove', (direction) => {
      const game = getRoomForRequest({}, socket, false);
      if (!game || game.state.status !== 'PLAYING') return;
      game.processMove(socket.id, direction);
    });

    socket.on('placeBomb', () => {
      const game = getRoomForRequest({}, socket, false);
      if (!game || game.state.status !== 'PLAYING') return;
      game.placeBomb(socket.id);
    });

    socket.on('disconnect', () => {
      console.log(`Joueur déconnecté : ${socket.id}`);

      const pendingGeneration = socket.data.pendingReplayGenerationId
        ? gamesByGeneration.get(socket.data.pendingReplayGenerationId)
        : null;
      if (pendingGeneration) cancelPendingReplay(io, pendingGeneration);

      const game = getRoomForRequest({}, socket, false);
      if (game) removePlayerFromRoom(io, socket, game);
    });
  });
};
