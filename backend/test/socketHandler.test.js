const test = require('node:test');
const assert = require('node:assert/strict');
const Game = require('../src/gameEngine/game');
const socketHandlerPath = require.resolve('../src/sockets/socketHandler');

class FakeSocket {
  constructor(io, id) {
    this.io = io;
    this.id = id;
    this.data = {};
    this.rooms = new Set([id]);
    this.handlers = new Map();
    this.received = [];
  }

  on(event, handler) {
    this.handlers.set(event, handler);
  }

  emit(event, ...args) {
    this.received.push({ event, args });
  }

  clientEmit(event, ...args) {
    const handler = this.handlers.get(event);
    assert.ok(handler, `No server handler registered for ${event}`);
    return handler(...args);
  }

  join(roomId) {
    this.rooms.add(roomId);
    let members = this.io.sockets.adapter.rooms.get(roomId);
    if (!members) {
      members = new Set();
      this.io.sockets.adapter.rooms.set(roomId, members);
    }
    members.add(this.id);
  }

  leave(roomId) {
    this.rooms.delete(roomId);
    const members = this.io.sockets.adapter.rooms.get(roomId);
    if (!members) return;
    members.delete(this.id);
    if (members.size === 0) this.io.sockets.adapter.rooms.delete(roomId);
  }

  lastReceived(event) {
    return this.received.filter((item) => item.event === event).at(-1);
  }
}

class FakeIO {
  constructor() {
    this.handlers = new Map();
    this.sockets = {
      adapter: { rooms: new Map() },
      sockets: new Map(),
    };
  }

  on(event, handler) {
    this.handlers.set(event, handler);
  }

  to(roomId) {
    return {
      emit: (event, ...args) => {
        const members = this.sockets.adapter.rooms.get(roomId) || [];
        for (const id of members) {
          this.sockets.sockets.get(id)?.emit(event, ...args);
        }
      },
    };
  }

  connect(id) {
    const socket = new FakeSocket(this, id);
    this.sockets.sockets.set(id, socket);
    this.handlers.get('connection')(socket);
    return socket;
  }
}

function createHarness() {
  const io = new FakeIO();
  const startedGames = [];
  delete require.cache[socketHandlerPath];
  const setupSockets = require(socketHandlerPath);
  setupSockets(io, (_io, game) => {
    startedGames.push(game);
    game.state.status = 'PLAYING';
  });
  return { io, startedGames };
}

function createRoom(socket, roomId = 'ABCD') {
  let response;
  socket.clientEmit('createRoom', { roomId, pseudo: socket.id }, (result) => {
    response = result;
  });
  return response;
}

function enterRoom(socket, roomId = 'ABCD', extra = {}) {
  socket.clientEmit('enterRoom', {
    roomId,
    pseudo: socket.id,
    ...extra,
  });
}

function joinRoom(socket, roomId = 'ABCD', extra = {}) {
  socket.clientEmit('joinRoom', {
    roomId,
    pseudo: socket.id,
    ...extra,
  });
}

function startGame(socket, roomId = 'ABCD', generationId = socket.data.generationId) {
  socket.clientEmit('startGame', { roomId, generationId });
}

test('creates a room for the first creator and rejects a code collision', () => {
  const { io } = createHarness();
  const creator = io.connect('creator');
  const contender = io.connect('contender');

  const result = createRoom(creator);
  const generationId = result.generationId;
  const contenderResult = createRoom(contender);

  assert.equal(result.ok, true);
  assert.equal(creator.data.roomId, 'ABCD');
  assert.equal(creator.data.generationId, generationId);
  assert.equal(creator.lastReceived('roomUpdated').args[0].hostId, creator.id);
  assert.equal(contenderResult.ok, false);
  assert.equal(contender.data.roomId, undefined);
  assert.equal(contender.rooms.has(`room:ABCD:${generationId}`), false);
  assert.equal(creator.lastReceived('roomUpdated').args[0].hostId, creator.id);
});

test('creator retries are idempotent and preserve room membership and readiness', () => {
  const { io } = createHarness();
  const creator = io.connect('creator');

  const first = createRoom(creator);
  joinRoom(creator);
  const retry = createRoom(creator);
  const update = creator.lastReceived('roomUpdated').args[0];

  assert.equal(retry.ok, true);
  assert.equal(retry.generationId, first.generationId);
  assert.equal(update.memberCount, 1);
  assert.equal(update.playerCount, 1);
  assert.equal(update.players[0].ready, true);
});

test('repeated enterRoom preserves readiness and does not increase occupancy', () => {
  const { io } = createHarness();
  const creator = io.connect('creator');

  createRoom(creator);
  joinRoom(creator);
  enterRoom(creator);

  const update = creator.lastReceived('roomUpdated').args[0];
  assert.equal(update.memberCount, 1);
  assert.equal(update.playerCount, 1);
  assert.equal(update.players[0].ready, true);
});

test('asCreator cannot grant host status through enterRoom or joinRoom', () => {
  const { io } = createHarness();
  const creator = io.connect('creator');
  const other = io.connect('other');

  createRoom(creator);
  enterRoom(other, 'ABCD', { asCreator: true });
  joinRoom(other, 'ABCD', { asCreator: true });

  assert.equal(other.lastReceived('roomUpdated').args[0].hostId, creator.id);
  assert.equal(creator.lastReceived('roomUpdated').args[0].hostId, creator.id);
});

test('enterRoom and joinRoom do not create an unknown room', () => {
  const { io } = createHarness();
  const visitor = io.connect('visitor');
  const laterCreator = io.connect('laterCreator');

  enterRoom(visitor, 'EFGH');
  joinRoom(visitor, 'EFGH');

  assert.equal(visitor.data.roomId, undefined);
  assert.equal(visitor.rooms.has('room:EFGH'), false);
  assert.equal(visitor.lastReceived('roomError').args[0].message, 'Ce salon est introuvable.');
  assert.equal(createRoom(laterCreator, 'EFGH').ok, true);
});

test('four unready lobby members consume capacity and a fifth is rejected before joining', () => {
  const { io } = createHarness();
  const sockets = Array.from({ length: 5 }, (_, index) => io.connect(`player-${index}`));

  createRoom(sockets[0]);
  for (const socket of sockets.slice(1, 4)) enterRoom(socket);
  enterRoom(sockets[4]);

  const update = sockets[0].lastReceived('roomUpdated').args[0];
  const channel = `room:ABCD:${sockets[0].data.generationId}`;
  assert.equal(update.memberCount, 4);
  assert.equal(update.playerCount, 0);
  assert.equal(sockets[4].data.roomId, undefined);
  assert.equal(sockets[4].rooms.has(channel), false);
  assert.match(sockets[4].lastReceived('roomError').args[0].message, /complet/);
});

test('an admitted member can become ready when the room is full', () => {
  const { io } = createHarness();
  const sockets = Array.from({ length: 4 }, (_, index) => io.connect(`player-${index}`));

  createRoom(sockets[0]);
  for (const socket of sockets.slice(1)) enterRoom(socket);
  joinRoom(sockets[3]);

  const update = sockets[0].lastReceived('roomUpdated').args[0];
  assert.equal(update.memberCount, 4);
  assert.equal(update.playerCount, 1);
  assert.equal(update.players.find((player) => player.id === sockets[3].id).ready, true);
});

test('repeated joinRoom does not re-add or reset an existing player', () => {
  const { io } = createHarness();
  const creator = io.connect('creator');
  const second = io.connect('second');
  const originalAddPlayer = Game.prototype.addPlayer;
  let trackedGame;
  let addCount = 0;

  Game.prototype.addPlayer = function (...args) {
    trackedGame = this;
    addCount += 1;
    return originalAddPlayer.apply(this, args);
  };

  try {
    createRoom(creator);
    enterRoom(second);
    joinRoom(creator);
    joinRoom(second);

    const player = trackedGame.state.players[second.id];
    player.x = 6;
    player.kills = 3;
    joinRoom(second);
    const retry = createRoom(creator);

    assert.equal(retry.ok, true);
    assert.equal(addCount, 2);
    assert.equal(trackedGame.state.players[second.id], player);
    assert.equal(trackedGame.state.players[second.id].x, 6);
    assert.equal(trackedGame.state.players[second.id].kills, 3);
  } finally {
    Game.prototype.addPlayer = originalAddPlayer;
  }
});

test('only the registered host member can start a room', () => {
  const { io, startedGames } = createHarness();
  const creator = io.connect('creator');
  const other = io.connect('other');

  createRoom(creator);
  enterRoom(other);
  joinRoom(creator);
  joinRoom(other);

  startGame(other);
  assert.equal(startedGames.length, 0);
  assert.equal(other.lastReceived('gameReady'), undefined);

  startGame(creator);
  assert.equal(startedGames.length, 1);
  assert.ok(creator.lastReceived('gameReady'));
});

test('a host cannot start a room it does not belong to', () => {
  const { io, startedGames } = createHarness();
  const creator = io.connect('creator');
  const guest = io.connect('guest');

  createRoom(creator, 'ABCD');
  createRoom(guest, 'EFGH');
  enterRoom(creator, 'EFGH');
  joinRoom(creator, 'EFGH');
  joinRoom(guest, 'EFGH');

  startGame(creator, 'ABCD', creator.data.generationId);
  assert.equal(startedGames.length, 0);
});

test('host departure transfers ownership only to a registered lobby member', () => {
  const { io } = createHarness();
  const creator = io.connect('creator');
  const guest = io.connect('guest');
  const spectator = io.connect('spectator');

  createRoom(creator);
  enterRoom(guest);
  spectator.join(`room:ABCD:${creator.data.generationId}`);
  creator.clientEmit('leaveRoom', {
    roomId: 'ABCD',
    generationId: creator.data.generationId,
  });

  assert.equal(guest.lastReceived('roomUpdated').args[0].hostId, guest.id);
  assert.equal(creator.data.roomId, null);
});

test('host-controlled replay creates an isolated generation without migrating old members', () => {
  const { io, startedGames } = createHarness();
  const creator = io.connect('creator');
  const guest = io.connect('guest');
  const contender = io.connect('contender');

  const created = createRoom(creator);
  enterRoom(guest);
  joinRoom(creator);
  joinRoom(guest);
  startGame(creator);
  const oldGame = startedGames[0];
  oldGame.state.status = 'ENDED';
  const collision = createRoom(contender);
  assert.equal(collision.ok, false);
  assert.equal(contender.data.roomId, undefined);
  assert.equal(creator.data.generationId, created.generationId);

  let unauthorizedReplay;
  guest.clientEmit('replayRoom', {
    roomId: 'ABCD',
    generationId: created.generationId,
  }, (result) => {
    unauthorizedReplay = result;
  });
  assert.equal(unauthorizedReplay.ok, false);

  let replay;
  creator.clientEmit('replayRoom', {
    roomId: 'ABCD',
    generationId: created.generationId,
  }, (result) => {
    replay = result;
  });
  assert.equal(replay.ok, true);
  assert.notEqual(replay.generationId, created.generationId);
  assert.equal(creator.data.generationId, created.generationId);
  assert.equal(guest.data.generationId, created.generationId);

  const oldPosition = oldGame.state.players[guest.id].x;
  guest.clientEmit('playerMove', 'RIGHT');
  guest.clientEmit('placeBomb');
  assert.equal(oldGame.state.players[guest.id].x, oldPosition);
  assert.equal(oldGame.state.bombs.length, 0);

  creator.clientEmit('leaveRoom', {
    roomId: 'ABCD',
    generationId: created.generationId,
  });
  enterRoom(creator, 'ABCD', { generationId: replay.generationId });

  assert.equal(creator.data.generationId, replay.generationId);
  assert.equal(guest.data.generationId, created.generationId);
  assert.equal(guest.rooms.has(`room:ABCD:${replay.generationId}`), false);
  assert.equal(guest.lastReceived('roomGenerationCreated').args[0].generationId, replay.generationId);
});

test('joining a pending replay with joinRoom finalizes it and notifies old members once', () => {
  const { io, startedGames } = createHarness();
  const creator = io.connect('creator');
  const guest = io.connect('guest');

  const source = createRoom(creator);
  enterRoom(guest);
  joinRoom(creator);
  joinRoom(guest);
  startGame(creator);
  startedGames[0].state.status = 'ENDED';

  let replay;
  creator.clientEmit('replayRoom', {
    roomId: 'ABCD',
    generationId: source.generationId,
  }, (result) => {
    replay = result;
  });

  creator.clientEmit('joinRoom', {
    roomId: 'ABCD',
    generationId: replay.generationId,
    pseudo: creator.id,
  });
  creator.clientEmit('joinRoom', {
    roomId: 'ABCD',
    generationId: replay.generationId,
    pseudo: creator.id,
  });

  const createdEvents = guest.received.filter((item) => item.event === 'roomGenerationCreated');
  assert.equal(creator.data.generationId, replay.generationId);
  assert.equal(creator.data.pendingReplayGenerationId, undefined);
  assert.equal(createdEvents.length, 1);
  assert.equal(createdEvents[0].args[0].generationId, replay.generationId);

  enterRoom(guest, 'ABCD', { generationId: replay.generationId });
  assert.equal(guest.data.generationId, replay.generationId);
});

test('disconnecting before joining a replay generation cancels it and preserves old-room host transfer', () => {
  const { io, startedGames } = createHarness();
  const creator = io.connect('creator');
  const guest = io.connect('guest');

  const created = createRoom(creator);
  enterRoom(guest);
  joinRoom(creator);
  joinRoom(guest);
  startGame(creator);
  startedGames[0].state.status = 'ENDED';

  let replay;
  creator.clientEmit('replayRoom', {
    roomId: 'ABCD',
    generationId: created.generationId,
  }, (result) => {
    replay = result;
  });
  creator.clientEmit('disconnect');

  assert.equal(guest.lastReceived('roomReplayCancelled').args[0].generationId, created.generationId);
  assert.equal(guest.lastReceived('roomUpdated').args[0].hostId, guest.id);

  let nextReplay;
  guest.clientEmit('replayRoom', {
    roomId: 'ABCD',
    generationId: created.generationId,
  }, (result) => {
    nextReplay = result;
  });
  assert.equal(nextReplay.ok, true);
  assert.notEqual(nextReplay.generationId, replay.generationId);
});

test('cancelling replay after the last old member left releases the room code', () => {
  const { io, startedGames } = createHarness();
  const creator = io.connect('creator');
  const guest = io.connect('guest');

  const created = createRoom(creator);
  enterRoom(guest);
  joinRoom(creator);
  joinRoom(guest);
  startGame(creator);
  startedGames[0].state.status = 'ENDED';

  creator.clientEmit('replayRoom', {
    roomId: 'ABCD',
    generationId: created.generationId,
  }, (result) => {
    assert.equal(result.ok, true);
  });
  creator.clientEmit('leaveRoom', {
    roomId: 'ABCD',
    generationId: created.generationId,
  });
  guest.clientEmit('leaveRoom', {
    roomId: 'ABCD',
    generationId: created.generationId,
  });
  creator.clientEmit('disconnect');

  const replacement = io.connect('replacement');
  assert.equal(createRoom(replacement, 'ABCD').ok, true);
});

test('admitting the replay host elsewhere cancels its pending generation and preserves old members', () => {
  const { io, startedGames } = createHarness();
  const creator = io.connect('creator');
  const guest = io.connect('guest');
  const destinationHost = io.connect('destinationHost');

  const source = createRoom(creator);
  enterRoom(guest);
  joinRoom(creator);
  joinRoom(guest);
  startGame(creator);
  startedGames[0].state.status = 'ENDED';
  const destination = createRoom(destinationHost, 'WXYZ');

  let replay;
  creator.clientEmit('replayRoom', {
    roomId: 'ABCD',
    generationId: source.generationId,
  }, (result) => {
    replay = result;
  });

  enterRoom(creator, 'WXYZ', { generationId: destination.generationId });

  assert.equal(creator.data.roomId, 'WXYZ');
  assert.equal(creator.data.pendingReplayGenerationId, undefined);
  assert.equal(guest.data.roomId, 'ABCD');
  assert.equal(guest.data.generationId, source.generationId);
  assert.equal(guest.lastReceived('roomReplayCancelled').args[0].generationId, source.generationId);
  assert.equal(guest.lastReceived('roomUpdated').args[0].hostId, guest.id);

  guest.clientEmit('leaveRoom', {
    roomId: 'ABCD',
    generationId: source.generationId,
  });
  creator.clientEmit('disconnect');

  const replacement = io.connect('replacement');
  assert.equal(createRoom(replacement, 'ABCD').ok, true);
  assert.notEqual(replay.generationId, replacement.data.generationId);
});

test('a failed room switch preserves the old socket membership and returns correlated admission details', () => {
  const { io } = createHarness();
  const switchingSocket = io.connect('switchingSocket');
  const destinationHost = io.connect('destinationHost');
  const destinationMembers = [
    io.connect('destinationMember1'),
    io.connect('destinationMember2'),
    io.connect('destinationMember3'),
  ];

  const source = createRoom(switchingSocket, 'AAAA');
  const destination = createRoom(destinationHost, 'BBBB');
  for (const member of destinationMembers) enterRoom(member, 'BBBB');

  let response;
  switchingSocket.clientEmit('enterRoom', {
    roomId: 'BBBB',
    generationId: destination.generationId,
    requestId: 42,
  }, (result) => {
    response = result;
  });

  assert.equal(response.ok, false);
  assert.equal(response.requestId, 42);
  assert.equal(response.operation, 'enterRoom');
  assert.equal(switchingSocket.data.roomId, 'AAAA');
  assert.equal(switchingSocket.data.generationId, source.generationId);
  assert.equal(switchingSocket.rooms.has(`room:AAAA:${source.generationId}`), true);
  assert.equal(switchingSocket.rooms.has(`room:BBBB:${destination.generationId}`), false);
  assert.equal(switchingSocket.lastReceived('roomError').args[0].roomId, 'BBBB');
});
