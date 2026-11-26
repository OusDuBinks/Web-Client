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
  isCreator: false,
  joined: false,
  hostId: null,
  playerCount: 0,
  players: [],
  logs: [],
  gameState: null,
  gameOverMessage: '',
})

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
  session.isCreator = false
  session.joined = false
  session.hostId = null
  session.playerCount = 0
  session.players = []
  session.roomError = ''
  session.gameState = null
  session.gameOverMessage = ''
}

function emitEnterRoom(roomId) {
  socket.emit('enterRoom', {
    roomId,
    pseudo: session.pseudo || 'Joueur',
    color: session.color,
    asCreator: session.isCreator,
  })
}

// Déclare le joueur courant comme créateur/hôte du salon qu'il vient de créer
export function createRoom(roomId) {
  session.isCreator = true
  session.roomError = ''
  if (!socket.connected) socket.connect()
  const emitCreate = () => {
    socket.emit('createRoom', {
      roomId,
      pseudo: session.pseudo || 'Hôte',
      color: session.color,
    })
  }
  if (socket.connected) emitCreate()
  else socket.once('connect', emitCreate)
}

// Connecte le socket et signale la présence dans le salon (même avant de cliquer sur Prêt)
export function enterRoom(roomId) {
  if (session.roomId !== roomId) {
    const keepCreator = session.isCreator && session.roomId === null
    if (session.joined) leaveRoom()
    resetRoomState()
    session.isCreator = keepCreator
    session.logs = []
    session.roomId = roomId
  }

  if (!socket.connected) {
    socket.once('connect', () => emitEnterRoom(roomId))
    socket.connect()
  } else {
    emitEnterRoom(roomId)
  }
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
    asCreator: session.isCreator,
  })
  session.joined = true
}

// Lance la partie (uniquement autorisé pour l'hôte du salon)
export function startGame() {
  if (!session.roomId || !session.joined) return
  if (session.hostId && session.hostId !== session.myId) return
  socket.emit('startGame', { roomId: session.roomId })
}

// Quitte le salon et réinitialise la session locale
export function leaveRoom() {
  if (session.roomId) socket.emit('leaveRoom', { roomId: session.roomId })
  socket.disconnect()
  resetRoomState()
  session.roomId = null
  session.logs = []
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
  session.joined = false
  session.roomError = data.message ?? 'Action refusée par le serveur.'
})

socket.on('roomUpdated', (data = {}) => {
  if (Array.isArray(data.players)) {
    session.players = data.players
  }
  if (typeof data.playerCount === 'number') {
    session.playerCount = data.playerCount
  }
  if ('hostId' in data) session.hostId = data.hostId
  if (data.message) addLog(data.message)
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