import { reactive } from 'vue'
import { socket } from '@/services/socket'
import { PLAYER_COLORS } from '@/utils/colors'

const STORAGE_KEY = 'bomberman.profile'
const MAX_LOGS = 30

// Charge le pseudo et la couleur enregistrés dans le navigateur
function loadProfile() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {}
  } catch {
    return {}
  }
}

const saved = loadProfile()

// État global réactif partagé entre les différentes pages
export const session = reactive({
  pseudo: saved.pseudo ?? '',
  color: saved.color ?? PLAYER_COLORS[0].id,
  myId: null,
  connected: false,
  connectionError: '',
  roomError: '',
  roomId: null,
  generationId: null,
  pendingRoomId: null,
  pendingRoomGenerationId: null,
  pendingRoomRequestId: null,
  joined: false,
  hostId: null,
  playerCount: 0,
  memberCount: 0,
  players: [],
  logs: [],
  gameState: null,
  gameOverMessage: '',
  replayWaiting: false,
  pendingGenerationId: null,
})

let nextRoomRequestId = 0
let waitingForAdmissionConnection = false
let nextReplayRequestId = 0
let pendingReplayRequestId = null

// Sauvegarde le profil du joueur dans le navigateur
export function saveProfile({ pseudo, color }) {
  session.pseudo = String(pseudo).trim()
  session.color = color
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ pseudo: session.pseudo, color }))
  } catch {
    // Ignore l'erreur si le stockage local est bloqué
  }
}

function addLog(text) {
  session.logs.unshift({ id: `${Date.now()}-${Math.random()}`, text, at: new Date() })
  if (session.logs.length > MAX_LOGS) session.logs.pop()
}

function resetRoomState() {
  session.generationId = null
  session.pendingRoomId = null
  session.pendingRoomGenerationId = null
  session.pendingRoomRequestId = null
  session.joined = false
  session.hostId = null
  session.playerCount = 0
  session.memberCount = 0
  session.players = []
  session.roomError = ''
  session.gameState = null
  session.gameOverMessage = ''
  session.replayWaiting = false
  session.pendingGenerationId = null
}

function clearPendingRoom(requestId = null) {
  if (requestId && session.pendingRoomRequestId !== requestId) return
  session.pendingRoomId = null
  session.pendingRoomGenerationId = null
  session.pendingRoomRequestId = null
}

function commitRoomAdmission(roomState, requestId) {
  const sameGeneration =
    session.roomId === roomState.roomId && session.generationId === roomState.generationId
  if (!sameGeneration) {
    pendingReplayRequestId = null
    session.joined = false
    session.hostId = null
    session.playerCount = 0
    session.memberCount = 0
    session.players = []
    session.logs = []
    session.gameState = null
    session.gameOverMessage = ''
    session.replayWaiting = false
    session.pendingGenerationId = null
  }

  session.roomId = roomState.roomId
  session.generationId = roomState.generationId
  clearPendingRoom(requestId)
  session.roomError = ''
}

function applyRoomState(data) {
  if (Array.isArray(data.players)) session.players = data.players
  if (typeof data.playerCount === 'number') session.playerCount = data.playerCount
  if (typeof data.memberCount === 'number') session.memberCount = data.memberCount
  if ('hostId' in data) session.hostId = data.hostId
  if (data.message) addLog(data.message)
}

function emitEnterRoom(roomId, generationId) {
  const requestId = session.pendingRoomRequestId
  const data = {
    roomId,
    pseudo: session.pseudo || 'Joueur',
    color: session.color,
    requestId,
  }
  if (generationId) data.generationId = generationId
  socket.emit('enterRoom', data, (response = {}) => {
    if (requestId !== session.pendingRoomRequestId) return

    if (response.ok) {
      commitRoomAdmission(response.roomState ?? response, requestId)
      if (response.roomState) applyRoomState(response.roomState)
      return
    }

    const isCurrentRequest = requestId === session.pendingRoomRequestId
    clearPendingRoom(requestId)
    if (isCurrentRequest) {
      session.replayWaiting = false
      session.roomError = response.message ?? 'Impossible de rejoindre le salon.'
    }
  })
}

function emitPendingRoomAdmission() {
  waitingForAdmissionConnection = false
  if (!session.pendingRoomId || !session.pendingRoomRequestId) return
  emitEnterRoom(session.pendingRoomId, session.pendingRoomGenerationId)
}

export function createRoom(roomId, onCreated) {
  session.roomError = ''
  if (roomId !== session.roomId) invalidateReplayForRoomSwitch()
  const requestId = ++nextRoomRequestId
  session.pendingRoomId = roomId
  session.pendingRoomGenerationId = null
  session.pendingRoomRequestId = requestId
  if (!socket.connected) socket.connect()
  const emitCreate = () => {
    socket.emit('createRoom', {
      roomId,
      pseudo: session.pseudo || 'Hôte',
      color: session.color,
      requestId,
    }, (response = {}) => {
      if (requestId !== session.pendingRoomRequestId) return

      if (!response.ok) {
        clearPendingRoom(requestId)
        session.roomError = response.message ?? 'Impossible de créer le salon.'
        onCreated?.(response)
        return
      }

      commitRoomAdmission(response.roomState ?? response, requestId)
      if (response.roomState) applyRoomState(response.roomState)
      onCreated?.(response)
    })
  }
  if (socket.connected) emitCreate()
  else socket.once('connect', emitCreate)
}

function invalidateReplayForRoomSwitch() {
  pendingReplayRequestId = null
  session.replayWaiting = false
  session.pendingGenerationId = null
}

// Connecte le socket et signale la présence dans le salon (même avant de cliquer sur Prêt)
export function enterRoom(roomId, generationId = null) {
  const targetGenerationId =
    generationId || (session.roomId === roomId ? session.generationId : null)
  if (roomId !== session.roomId) invalidateReplayForRoomSwitch()
  const requestId = ++nextRoomRequestId
  session.pendingRoomId = roomId
  session.pendingRoomGenerationId = targetGenerationId
  session.pendingRoomRequestId = requestId
  session.roomError = ''
  if (!socket.connected) {
    if (!waitingForAdmissionConnection) {
      waitingForAdmissionConnection = true
      socket.once('connect', emitPendingRoomAdmission)
    }
    socket.connect()
  } else {
    emitEnterRoom(roomId, targetGenerationId)
  }
  return true
}

// Inscrit le joueur comme prêt dans le salon côté serveur
export function joinRoom() {
  if (!session.roomId || session.joined) return
  session.roomError = ''
  if (!socket.connected) socket.connect()
  socket.emit('joinRoom', {
    roomId: session.roomId,
    pseudo: session.pseudo,
    color: session.color,
    generationId: session.generationId,
  })
  session.joined = true
}

// Lance la partie (uniquement autorisé pour l'hôte du salon)
export function startGame() {
  if (!session.roomId || !session.joined) return
  if (session.hostId && session.hostId !== session.myId) return
  socket.emit('startGame', { roomId: session.roomId, generationId: session.generationId })
}

// Quitte le salon et réinitialise la session locale
export function leaveRoom() {
  pendingReplayRequestId = null
  if (session.roomId) {
    socket.emit('leaveRoom', {
      roomId: session.roomId,
      generationId: session.generationId,
    })
  }
  socket.disconnect()
  resetRoomState()
  session.roomId = null
  session.logs = []
}

export function requestReplay() {
  if (!session.roomId || !session.generationId || session.replayWaiting) return

  session.roomError = ''
  session.replayWaiting = true
  if (session.hostId !== session.myId) return

  const requestId = ++nextReplayRequestId
  const requestedRoomId = session.roomId
  const requestedGenerationId = session.generationId
  pendingReplayRequestId = requestId
  socket.emit(
    'replayRoom',
    { roomId: requestedRoomId, generationId: requestedGenerationId },
    (response = {}) => {
      if (
        requestId !== pendingReplayRequestId ||
        requestedRoomId !== session.roomId ||
        requestedGenerationId !== session.generationId ||
        !session.replayWaiting
      ) {
        return
      }

      pendingReplayRequestId = null
      if (!response.ok) {
        session.replayWaiting = false
        session.roomError = response.message ?? 'Impossible de relancer la partie.'
        return
      }
      session.pendingGenerationId = response.generationId
    },
  )
}

export function joinReplayGeneration() {
  const { roomId, generationId } = session
  const nextGenerationId = session.pendingGenerationId
  if (!roomId || !generationId || !nextGenerationId) return false

  enterRoom(roomId, nextGenerationId)
  session.pendingGenerationId = null
  return true
}

// Envoie un déplacement au serveur
export function sendMove(direction) {
  if (session.joined) socket.emit('playerMove', direction)
}

// Demande la pose d'une bombe au serveur
export function sendBomb() {
  if (session.joined) socket.emit('placeBomb')
}

// Écouteurs des événements envoyés par le serveur
socket.on('connect', () => {
  session.connected = true
  session.connectionError = ''
  session.myId = socket.id
  addLog('Connecté au serveur')
})

socket.on('disconnect', (reason) => {
  session.connected = false
  session.joined = false
  if (reason !== 'io client disconnect') addLog('Connexion au serveur perdue')
})

socket.on('connect_error', () => {
  session.connectionError = 'Serveur de jeu injoignable. Vérifiez que le backend est lancé.'
})

socket.on('roomError', (data = {}) => {
  if (data.requestId != null && data.requestId !== session.pendingRoomRequestId) return
  if (
    (data.operation === 'enterRoom' || data.operation === 'createRoom') &&
    (data.requestId !== session.pendingRoomRequestId || data.roomId !== session.pendingRoomId)
  ) {
    return
  }

  const matchesPending =
    data.roomId === session.pendingRoomId &&
    (!session.pendingRoomGenerationId ||
      data.generationId === session.pendingRoomGenerationId) &&
    (!data.requestId || data.requestId === session.pendingRoomRequestId)
  const matchesCurrent =
    data.roomId === session.roomId &&
    (!data.generationId || data.generationId === session.generationId)
  if (data.roomId && !matchesPending && !matchesCurrent) return

  if (matchesCurrent && data.operation === 'joinRoom') session.joined = false
  session.roomError = data.message ?? 'Action refusée par le serveur.'
})

socket.on('roomUpdated', (data = {}) => {
  const matchesCurrent =
    data.roomId === session.roomId && data.generationId === session.generationId
  if (!matchesCurrent) return
  applyRoomState(data)
})

socket.on('roomGenerationCreated', (data = {}) => {
  if (
    session.replayWaiting &&
    data.roomId === session.roomId &&
    data.previousGenerationId === session.generationId
  ) {
    session.pendingGenerationId = data.generationId ?? null
  }
})

socket.on('roomReplayCancelled', (data = {}) => {
  if (
    data.roomId === session.roomId &&
    data.generationId === session.generationId &&
    session.replayWaiting
  ) {
    session.replayWaiting = false
    session.roomError = data.message ?? 'La nouvelle partie a été annulée.'
  }
})

socket.on('gameReady', (data = {}) => {
  session.gameOverMessage = ''
  if (data.gameState) session.gameState = data.gameState
  addLog(data.message ?? 'La partie commence !')
})

socket.on('gameStateUpdate', (state) => {
  session.gameState = state
})

socket.on('gameOver', (data = {}) => {
  session.gameOverMessage = data.message ?? 'Partie terminée !'
})