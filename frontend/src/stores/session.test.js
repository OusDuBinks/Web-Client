import { beforeEach, describe, expect, it, vi } from 'vitest'

const socketState = vi.hoisted(() => {
  const handlers = new Map()
  const emitted = []
  const socket = {
    connected: true,
    id: 'local-socket',
    on(event, handler) {
      handlers.set(event, handler)
    },
    once(event, handler) {
      handlers.set(event, handler)
    },
    emit(event, ...args) {
      emitted.push({ event, args })
    },
    connect() {
      this.connected = true
    },
    disconnect() {
      this.connected = false
    },
  }
  return { socket, handlers, emitted }
})

vi.mock('@/services/socket', () => ({ socket: socketState.socket }))

import { enterRoom, requestReplay, session } from './session.js'

describe('session room admission', () => {
  beforeEach(() => {
    socketState.emitted.length = 0
    Object.assign(session, {
      roomId: 'AAAA',
      generationId: 'generation-a',
      pendingRoomId: null,
      pendingRoomGenerationId: null,
      pendingRoomRequestId: null,
      joined: true,
      hostId: 'local-socket',
      playerCount: 1,
      memberCount: 1,
      players: [{ id: 'local-socket', pseudo: 'Local', ready: true }],
      logs: [],
      gameState: { players: { 'local-socket': {} } },
      gameOverMessage: '',
      replayWaiting: false,
      pendingGenerationId: null,
      roomError: '',
    })
  })

  function lastEnterRequest() {
    return socketState.emitted.filter(({ event }) => event === 'enterRoom').at(-1)
  }

  function enterRoomRequest(roomId) {
    enterRoom(roomId)
    const [{ args }] = socketState.emitted.filter(({ event }) => event === 'enterRoom').slice(-1)
    return { data: args[0], acknowledge: args[1] }
  }

  function successfulAdmission(roomId, generationId, requestId, pseudo = 'Local') {
    return {
      ok: true,
      roomId,
      generationId,
      requestId,
      roomState: {
        roomId,
        generationId,
        players: [{ id: 'local-socket', pseudo, ready: false }],
        memberCount: 1,
        playerCount: 0,
        hostId: 'local-socket',
      },
    }
  }

  it('preserves the current session when destination admission fails', () => {
    enterRoom('BBBB')
    const [{ requestId }, acknowledge] = lastEnterRequest().args

    expect(session.roomId).toBe('AAAA')
    expect(session.generationId).toBe('generation-a')
    expect(session.joined).toBe(true)

    socketState.handlers.get('roomUpdated')({
      roomId: 'BBBB',
      generationId: 'generation-b',
      players: [{ id: 'other', pseudo: 'Other', ready: false }],
      memberCount: 1,
    })
    socketState.handlers.get('roomError')({
      roomId: 'BBBB',
      operation: 'enterRoom',
      requestId,
      message: 'Room is full.',
    })
    acknowledge({
      ok: false,
      roomId: 'BBBB',
      operation: 'enterRoom',
      requestId,
      message: 'Room is full.',
    })

    expect(session.roomId).toBe('AAAA')
    expect(session.generationId).toBe('generation-a')
    expect(session.joined).toBe(true)
    expect(session.players).toEqual([{ id: 'local-socket', pseudo: 'Local', ready: true }])
    expect(session.pendingRoomId).toBeNull()
    expect(session.roomError).toBe('Room is full.')
  })

  it('ignores room updates from another room or generation', () => {
    socketState.handlers.get('roomUpdated')({
      roomId: 'BBBB',
      generationId: 'generation-b',
      players: [{ id: 'other', pseudo: 'Other', ready: true }],
      memberCount: 1,
    })
    socketState.handlers.get('roomUpdated')({
      roomId: 'AAAA',
      generationId: 'stale-generation',
      players: [{ id: 'stale', pseudo: 'Stale', ready: true }],
      memberCount: 1,
    })

    expect(session.roomId).toBe('AAAA')
    expect(session.generationId).toBe('generation-a')
    expect(session.players).toEqual([{ id: 'local-socket', pseudo: 'Local', ready: true }])
  })

  it('commits the destination only after a successful admission acknowledgement', () => {
    enterRoom('BBBB')
    const [{ requestId }, acknowledge] = lastEnterRequest().args

    socketState.handlers.get('roomUpdated')({
      roomId: 'BBBB',
      generationId: 'generation-b',
      players: [{ id: 'other', pseudo: 'Other', ready: true }],
      memberCount: 1,
    })
    expect(session.roomId).toBe('AAAA')

    acknowledge({
      ok: true,
      roomId: 'BBBB',
      generationId: 'generation-b',
      requestId,
      roomState: {
        roomId: 'BBBB',
        generationId: 'generation-b',
        players: [{ id: 'local-socket', pseudo: 'Local', ready: false }],
        memberCount: 1,
        playerCount: 0,
        hostId: 'other',
      },
    })

    expect(session.roomId).toBe('BBBB')
    expect(session.generationId).toBe('generation-b')
    expect(session.joined).toBe(false)
    expect(session.players).toEqual([{ id: 'local-socket', pseudo: 'Local', ready: false }])
  })

  it('ignores an older successful acknowledgement after the latest room switch succeeds', () => {
    const requestB = enterRoomRequest('BBBB')
    const requestC = enterRoomRequest('CCCC')

    requestC.acknowledge(successfulAdmission('CCCC', 'generation-c', requestC.data.requestId))
    requestB.acknowledge(successfulAdmission('BBBB', 'generation-b', requestB.data.requestId))

    expect(session.roomId).toBe('CCCC')
    expect(session.generationId).toBe('generation-c')
    expect(session.pendingRoomRequestId).toBeNull()
  })

  it('ignores an older success after the latest room switch fails', () => {
    const requestB = enterRoomRequest('BBBB')
    const requestC = enterRoomRequest('CCCC')

    requestC.acknowledge({
      ok: false,
      requestId: requestC.data.requestId,
      message: 'Room C is full.',
    })
    requestB.acknowledge(successfulAdmission('BBBB', 'generation-b', requestB.data.requestId))

    expect(session.roomId).toBe('AAAA')
    expect(session.generationId).toBe('generation-a')
    expect(session.pendingRoomRequestId).toBeNull()
    expect(session.roomError).toBe('Room C is full.')
  })

  it('ignores an older room error after a newer request for that room succeeds', () => {
    const oldRequest = enterRoomRequest('BBBB')
    const latestRequest = enterRoomRequest('BBBB')
    latestRequest.acknowledge(
      successfulAdmission('BBBB', 'generation-b', latestRequest.data.requestId),
    )

    socketState.handlers.get('roomError')({
      roomId: 'BBBB',
      generationId: 'generation-b',
      operation: 'enterRoom',
      requestId: oldRequest.data.requestId,
      message: 'Stale failure.',
    })

    expect(session.roomId).toBe('BBBB')
    expect(session.generationId).toBe('generation-b')
    expect(session.roomError).toBe('')
  })

  it('ignores a replay acknowledgement after starting a switch to another room', () => {
    session.hostId = 'local-socket'
    session.myId = 'local-socket'
    requestReplay()
    const [, replayAcknowledge] = socketState.emitted
      .filter(({ event }) => event === 'replayRoom')
      .at(-1).args

    const requestB = enterRoomRequest('BBBB')
    requestB.acknowledge(successfulAdmission('BBBB', 'generation-b', requestB.data.requestId))
    replayAcknowledge({ ok: true, generationId: 'stale-replay-generation' })

    expect(session.roomId).toBe('BBBB')
    expect(session.generationId).toBe('generation-b')
    expect(session.pendingGenerationId).toBeNull()
    expect(session.replayWaiting).toBe(false)
  })
})
