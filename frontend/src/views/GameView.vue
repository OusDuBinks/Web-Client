<script setup>
import { computed, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import GameHud from '@/components/game/GameHud.vue'
import GameOverModal from '@/components/game/GameOverModal.vue'
import GameCanvas from '@/components/gameCanvas.vue'
import { playerControls } from '@/composables/playerControls.js'
import { leaveRoom, sendBomb, sendMove, session } from '@/stores/session'
import { computeResult } from '@/utils/hud'
import { generateRoomCode } from '@/utils/format'

const props = defineProps({
  roomId: { type: String, required: true },
})

const router = useRouter()
const canvasRef = ref(null)

const state = computed(() => session.gameState)
const me = computed(() => state.value?.players?.[session.myId] ?? null)
const result = computed(() => computeResult(state.value, session.myId, Boolean(session.gameOverMessage)))
const spectating = computed(() => me.value && !me.value.isAlive && !result.value)
const disconnected = computed(() => !session.connected && !result.value)

const { resetControls } = playerControls({
  onMove: sendMove,
  onBomb: sendBomb,
  isEnabled: () => Boolean(me.value?.isAlive && !result.value),
  canMove: () => canvasRef.value?.canPlayerMove(session.myId) ?? true,
  repeatMs: 140,
})

onUnmounted(() => resetControls())

function goTo(name, params) {
  leaveRoom()
  router.push({ name, params })
}

const quit = () => goTo('home')
const newRoom = () => goTo('lobby', { roomId: generateRoomCode() })
const openScoreboard = () => goTo('scoreboard')
</script>

<template>
  <div class="container game">
    <h1 class="visually-hidden">Partie en cours — salon {{ roomId }}</h1>

    <GameHud :state="state" :my-id="session.myId" :room-id="roomId" @quit="quit" />

    <section class="board-area" aria-label="Zone de jeu">
      <div class="board-slot">
        <GameCanvas v-if="state" ref="canvasRef" :game-state="state" />
        <p v-else class="loading" role="status">Chargement de la partie…</p>

        <div v-if="spectating" class="banner" role="status">💀 Vous êtes éliminé — mode spectateur</div>
        <div v-if="disconnected" class="banner danger" role="alert">
          Connexion au serveur perdue.
          <button type="button" class="btn btn-secondary btn-sm" @click="quit">Retour à l'accueil</button>
        </div>
      </div>

      <p class="controls muted">
        <kbd>←↑↓→</kbd> / <kbd>ZQSD</kbd> se déplacer · <kbd>Espace</kbd> poser une bombe
      </p>
    </section>

    <GameOverModal
      v-if="result"
      :result="result"
      :my-id="session.myId"
      @new-room="newRoom"
      @scoreboard="openScoreboard"
      @home="quit"
    />
  </div>
</template>

<style scoped>
.game {
  display: grid;
  gap: 1rem;
}

.board-area {
  display: grid;
  gap: 0.75rem;
}

.board-slot {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 300px;
}

.loading {
  color: var(--muted);
}

/* Bandeaux superposés au canvas */
.banner {
  position: absolute;
  top: 1rem;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 0.75rem;
  max-width: calc(100% - 2rem);
  padding: 0.6rem 1rem;
  border-radius: var(--radius-sm);
  background: rgb(18 20 29 / 0.9);
  border: 1px solid var(--border);
  font-weight: 650;
  box-shadow: var(--shadow);
}

.banner.danger {
  border-color: var(--danger);
  color: var(--danger);
}

.controls {
  margin: 0;
  text-align: center;
  font-size: 0.9rem;
}

kbd {
  padding: 0.05em 0.4em;
  border: 1px solid var(--border);
  border-radius: 5px;
  background: var(--surface-2);
  font-family: var(--font-mono);
}

/* Sur téléphone, les contrôles clavier n'ont pas de sens */
@media (hover: none) and (pointer: coarse) {
  .controls {
    display: none;
  }
}
</style>