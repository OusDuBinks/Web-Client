<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { io } from 'socket.io-client'
import GameCanvas from './components/gameCanvas.vue'
import { playerControls } from './composables/playerControls.js'

const socket = io('http://localhost:3000')

const gameState = ref(null)
const canvasRef = ref(null)
const myPlayerId = ref(null)
const pseudo = ref('TestPlayer' + Math.floor(Math.random() * 100))
const roomId = ref('LOBBY-TEST') // 🟢 Permet de créer/rejoindre n'importe quelle partie
const messages = ref([])

const move = (direction) => {
  socket.emit('playerMove', direction)
}

const placeBomb = () => {
  socket.emit('placeBomb')
}

// 🟢 On désactive les contrôles si la partie n'est pas lancée OU si le joueur est mort
const { resetControls } = playerControls({
  onMove: move,
  onBomb: placeBomb,
  isEnabled: () => Boolean(gameState.value?.players?.[myPlayerId.value]?.isAlive),
  canMove: () => canvasRef.value?.canPlayerMove(myPlayerId.value) ?? true,
  repeatMs: 140
})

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

onUnmounted(() => {
  resetControls()
  socket.disconnect()
})

const joinGame = () => {
  if (!roomId.value.trim() || !pseudo.value.trim()) return
  socket.emit('joinRoom', { roomId: roomId.value.trim(), pseudo: pseudo.value.trim() })
}
</script>

<template>
  <div style="font-family: sans-serif; padding: 20px;">
    <h1>💣 Console de Test Bomberman</h1>

    <!-- Écran d'entrée avec choix du pseudo ET du code de salon -->
    <div v-if="!gameState" style="display: flex; gap: 10px; align-items: center;">
      <input v-model="pseudo" placeholder="Votre pseudo" style="padding: 6px;" />
      <input v-model="roomId" placeholder="Code de la room (ex: SALON-1)" style="padding: 6px;" />
      <button @click="joinGame" style="padding: 6px 12px; cursor: pointer;">Rejoindre la partie</button>
    </div>

    <!-- Vue de jeu active -->
    <div v-else style="display: flex; gap: 20px; align-items: flex-start; margin-top: 20px; flex-wrap: wrap;">
      <GameCanvas ref="canvasRef" :game-state="gameState" />

      <div>
        <p><strong>Salon :</strong> {{ roomId }} | <strong>Temps :</strong> {{ gameState.timer }}s</p>
        <h3>Manette (Flèches / ZQSD + Espace)</h3>
        <button @click="move('UP')">⬆️ Haut</button><br><br>
        <button @click="move('LEFT')">⬅️ Gauche</button>
        <button @click="move('RIGHT')">➡️ Droite</button><br><br>
        <button @click="move('DOWN')">⬇️ Bas</button>
        <button @click="placeBomb" style="background: red; color: white; margin-left: 8px;">🧨 Poser une bombe</button>

        <div style="background: #f4f4f4; padding: 15px; border-radius: 8px; margin-top: 16px;">
          <h3>Joueurs (En direct)</h3>
          <pre>{{ gameState.players }}</pre>
        </div>
      </div>
    </div>

    <div style="margin-top: 30px; color: gray;">
      <h3>Logs :</h3>
      <p v-for="(msg, idx) in messages" :key="idx">{{ msg }}</p>
    </div>
  </div>
</template>