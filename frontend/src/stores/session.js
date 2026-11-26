import { reactive } from 'vue'
import { socket } from '@/services/socket'
import { PLAYER_COLORS } from '@/utils/colors'

// État partagé entre les vues Accueil / Salon / Jeu.
// Les écouteurs Socket.IO sont branchés UNE seule fois ici : ainsi aucun
// gameStateUpdate n'est perdu pendant le changement de page Salon -> Jeu.

const STORAGE_KEY = 'bomberman.profile'
const MAX_LOGS = 30

function loadProfile() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {}
  } catch {
    return {}
  }
}

const saved = loadProfile()

export const session = reactive({
  // Profil (mémorisé dans le navigateur)
  pseudo: saved.pseudo ?? '',
  color: saved.color ?? PLAYER_COLORS[0].id,
  // Connexion
  myId: null,
  connected: false,
  connectionError: '',
  // Salon
  roomId: null,
  joined: false,
  playerCount: 0,
  logs: [],
  // Partie
  gameState: null,
  gameOverMessage: '',
})

export function saveProfile({ pseudo, color }) {
  session.pseudo = String(pseudo).trim()
  session.color = color
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ pseudo: session.pseudo, color }))
  } catch {
    // stockage indisponible (navigation privée) : le profil reste en mémoire
  }
}

function addLog(text) {
  session.logs.unshift({ id: `${Date.now()}-${Math.random()}`, text, at: new Date() })
  if (session.logs.length > MAX_LOGS) session.logs.pop()
}

function resetRoomState() {
  session.joined = false
  session.playerCount = 0
  session.gameState = null
  session.gameOverMessage = ''
}

/** Entrée dans la page d'un salon : on se connecte, sans encore rejoindre la partie */
export function enterRoom(roomId) {
  if (session.roomId !== roomId) {
    if (session.joined) leaveRoom()
    resetRoomState()
    session.logs = []
    session.roomId = roomId
  }
  if (!socket.connected) socket.connect()
}

/** Bouton "Prêt" : le joueur rejoint la partie côté serveur */
export function joinRoom() {
  if (!session.roomId || session.joined) return
  if (!socket.connected) socket.connect()
  socket.emit('joinRoom', { roomId: session.roomId, pseudo: session.pseudo, color: session.color })
  session.joined = true
}

export function leaveRoom() {
  if (session.roomId) socket.emit('leaveRoom', { roomId: session.roomId })
  // Le serveur retire le joueur du GameState à la déconnexion (événement disconnect)
  socket.disconnect()
  resetRoomState()
  session.roomId = null
  session.logs = []
}

export function sendMove(direction) {
  if (session.joined) socket.emit('playerMove', direction)
}

export function sendBomb() {
  if (session.joined) socket.emit('placeBomb')
}

// ---------- Écouteurs Socket.IO ----------

socket.on('connect', () => {
  session.connected = true
  session.connectionError = ''
  session.myId = socket.id
  addLog('Connecté au serveur')
})

socket.on('disconnect', (reason) => {
  session.connected = false
  // Une déconnexion retire le joueur de la partie côté serveur
  session.joined = false
  if (reason !== 'io client disconnect') addLog('Connexion au serveur perdue')
})

socket.on('connect_error', () => {
  session.connectionError = 'Serveur de jeu injoignable. Vérifiez que le backend est lancé.'
})

socket.on('roomUpdated', (data = {}) => {
  if (typeof data.playerCount === 'number') session.playerCount = data.playerCount
  if (data.message) addLog(data.message)
})

socket.on('gameReady', (data = {}) => {
  session.gameOverMessage = ''
  if (data.gameState) session.gameState = data.gameState
  addLog(data.message ?? 'La partie commence !')
})

// ~30 fois par seconde : photographie complète de la partie envoyée par le serveur
socket.on('gameStateUpdate', (state) => {
  session.gameState = state
})

socket.on('gameOver', (data = {}) => {
  session.gameOverMessage = data.message ?? 'Partie terminée !'
})
