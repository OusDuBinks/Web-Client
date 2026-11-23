<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { io } from 'socket.io-client'
import GameCanvas from './components/gameCanvas.vue'
import { playerControls } from './composables/playerControls.js'

// Connexion Socket.IO vers le serveur de jeu
const socket = io('http://localhost:3000')

// État réactif de la partie (null tant que la partie n'a pas démarré)
const gameState = ref(null)
// Référence au composant Canvas pour vérifier l'avancement de l'animation joueur
const canvasRef = ref(null)
// Identifiant Socket.IO du joueur local
const myPlayerId = ref(null)
const pseudo = ref('TestPlayer' + Math.floor(Math.random() * 100))
const messages = ref([])

// Envoie une intention de déplacement au serveur
const move = (direction) => {
  socket.emit('playerMove', direction)
}

// Demande au serveur de poser une bombe sur la position actuelle
const placeBomb = () => {
  socket.emit('placeBomb')
}

// Branche les contrôles clavier uniquement quand une partie est active et l'animation assez avancée
const { resetControls } = playerControls({
  onMove: move,
  onBomb: placeBomb,
  isEnabled: () => Boolean(gameState.value),
  canMove: () => canvasRef.value?.canPlayerMove(myPlayerId.value) ?? true,
  repeatMs: 140
})

// Écoute des événements temps réel envoyés par le backend
onMounted(() => {
  socket.on('connect', () => {
    myPlayerId.value = socket.id
    messages.value.push('🟢 Connecté au serveur Socket.IO !')
  })

  socket.on('roomUpdated', (data) => messages.value.push(`👥 Room: ${data.message}`))

  socket.on('gameReady', (data) => {
    messages.value.push('🚀 Le jeu démarre !')
    gameState.value = data.gameState
  })

  socket.on('gameStateUpdate', (state) => {
    gameState.value = state
  })
})

// Nettoyage des contrôles et déconnexion Socket.IO au démontage du composant
onUnmounted(() => {
  resetControls()
  socket.disconnect()
})

// Rejoint le salon de test avec le pseudo courant
const joinGame = () => {
  socket.emit('joinRoom', { roomId: 'LOBBY-TEST', pseudo: pseudo.value })
}
</script>

<template>
  <div style="font-family: sans-serif; padding: 20px;">
    <h1>💣 Console de Test Bomberman</h1>

    <!-- Écran d'entrée tant qu'aucun état de partie n'est reçu -->
    <div v-if="!gameState">
      <input v-model="pseudo" placeholder="Votre pseudo" style="padding: 5px;" />
      <button @click="joinGame" style="padding: 5px 10px; margin-left: 10px;">Rejoindre la partie</button>
    </div>

    <!-- Vue de jeu active : rendu Canvas + commandes + état joueurs en direct -->
    <div v-else style="display: flex; gap: 20px; align-items: flex-start; margin-top: 20px; flex-wrap: wrap;">
      <GameCanvas ref="canvasRef" :game-state="gameState" />

      <div>
        <h3>Manette (ou Flèches / ZQSD + Espace)</h3>
        <button @click="move('UP')">⬆️ Haut</button><br><br>
        <button @click="move('LEFT')">⬅️ Gauche</button>
        <button @click="move('RIGHT')">➡️ Droite</button><br><br>
        <button @click="move('DOWN')">⬇️ Bas</button>
        <button @click="placeBomb" style="background: red; color: white; margin-left: 8px;">🧨 Poser une bombe</button>

        <!-- Aperçu brut des données joueurs pour le debug -->
        <div style="background: #f4f4f4; padding: 15px; border-radius: 8px; margin-top: 16px;">
          <h3>Joueurs (En direct)</h3>
          <pre>{{ gameState.players }}</pre>
        </div>
      </div>
    </div>

    <!-- Journal des événements reçus -->
    <div style="margin-top: 30px; color: gray;">
      <h3>Logs :</h3>
      <p v-for="msg in messages" :key="msg">{{ msg }}</p>
    </div>
  </div>
</template>