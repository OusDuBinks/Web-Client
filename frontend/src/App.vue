<script setup>
import { ref, onMounted } from 'vue'
import { io } from 'socket.io-client'

// Connexion au Backend (Rôle 1)
const socket = io('http://localhost:3000')

const gameState = ref(null)
const pseudo = ref('TestPlayer' + Math.floor(Math.random() * 100))
const messages = ref([])

onMounted(() => {
  socket.on('connect', () => messages.value.push('🟢 Connecté au serveur Socket.IO !'))
  
  socket.on('roomUpdated', (data) => messages.value.push(`👥 Room: ${data.message}`))
  
  socket.on('gameReady', (data) => {
    messages.value.push('🚀 Le jeu démarre !')
    gameState.value = data.gameState
  })

  // Réception de la photographie du jeu 30 fois par seconde !
  socket.on('gameStateUpdate', (state) => {
    gameState.value = state
  })
})


const joinGame = () => {
  socket.emit('joinRoom', { roomId: 'LOBBY-TEST', pseudo: pseudo.value })
}

const move = (direction) => {
  console.log('Envoi de la direction :', direction); 
  socket.emit('playerMove', direction);
}

</script>

<template>
  <div style="font-family: sans-serif; padding: 20px;">
    <h1>💣 Console de Test Bomberman</h1>
    
    <div v-if="!gameState">
      <input v-model="pseudo" placeholder="Votre pseudo" style="padding: 5px;" />
      <button @click="joinGame" style="padding: 5px 10px; margin-left: 10px;">Rejoindre la partie</button>
    </div>

    <!-- Interface de jeu brute -->
    <div v-else style="display: flex; gap: 20px; margin-top: 20px;">
      
      <!-- Contrôles -->
      <div>
        <h3>Manette</h3>
        <button @click="move('UP')">⬆️ Haut</button><br><br>
        <button @click="move('LEFT')">⬅️ Gauche</button>
        <button @click="move('RIGHT')">➡️ Droite</button><br><br>
        <button @click="move('DOWN')">⬇️ Bas</button>
        <button @click="socket.emit('placeBomb')" style="background: red; color: white;">🧨 Poser une bombe</button>
      </div>

      <!-- Affichage du GameState en direct -->
      <div style="background: #f4f4f4; padding: 15px; border-radius: 8px;">
        <h3>Joueurs (En direct)</h3>
        <pre>{{ gameState.players }}</pre>
      </div>

      <div style="background: #e8f4f8; padding: 15px; border-radius: 8px;">
        <h3>Carte générée (0 = vide, 1 = mur, 2 = brique)</h3>
        <pre v-for="(row, index) in gameState.map" :key="index">{{ row }}</pre>
      </div>

    </div>

    <!-- Logs du serveur -->
    <div style="margin-top: 30px; color: gray;">
      <h3>Logs :</h3>
      <p v-for="msg in messages" :key="msg">{{ msg }}</p>
    </div>
  </div>
</template>