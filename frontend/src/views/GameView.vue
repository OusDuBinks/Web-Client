<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import GameHud from '@/components/game/GameHud.vue'
import GameOverModal from '@/components/game/GameOverModal.vue'
import GameCanvas from '@/components/GameCanvas.vue'
import { playerControls } from '@/composables/playerControls.js'
import {
  createRoom,
  joinReplayGeneration,
  leaveRoom,
  requestReplay,
  sendBomb,
  sendMove,
  session,
} from '@/stores/session'
import { computeResult } from '@/utils/hud'
import { generateRoomCode } from '@/utils/format'
import {
  playCountdownTickSound,
  playExplosionSound,
  playPickupSound,
  playPlaceBombSound,
  playVictorySound,
} from '@/utils/sound'

const props = defineProps({
  roomId: { type: String, required: true },
})

const router = useRouter()
const canvasRef = ref(null)
const replayGenerationToOpen = ref(null)

// Données réactives sur l'état de la partie et du joueur local
const state = computed(() => session.gameState)
const me = computed(() => state.value?.players?.[session.myId] ?? null)
const result = computed(() => computeResult(state.value, session.myId, Boolean(session.gameOverMessage)))
const spectating = computed(() => me.value && !me.value.isAlive && !result.value)
const disconnected = computed(() => !session.connected && !result.value)

// Déclenche le son de pose de bombe lors de l'appui sur Espace
function handleBomb() {
  sendBomb()
  playPlaceBombSound()
}

// Active les déplacements et la pose de bombes tant que le joueur est vivant
const { resetControls } = playerControls({
  onMove: sendMove,
  onBomb: handleBomb,
  isEnabled: () => Boolean(me.value?.isAlive && !result.value),
  canMove: () => canvasRef.value?.canPlayerMove(session.myId) ?? true,
  repeatMs: 140,
})

// Son d'explosion lorsqu'une nouvelle déflagration apparaît sur le plateau
watch(
  () => state.value?.explosions?.length ?? 0,
  (count, prevCount) => {
    if (count > prevCount) playExplosionSound()
  },
)

// Son de ramassage lorsqu'une statistique du joueur local augmente (vitesse, bombes ou portée)
watch(
  () => [me.value?.maxBombs, me.value?.bombPower, me.value?.speed],
  ([bombs, power, speed], [prevBombs, prevPower, prevSpeed] = []) => {
    if (prevBombs == null) return
    if (bombs > prevBombs || power > prevPower || speed > prevSpeed) {
      playPickupSound()
    }
  },
)

// Son d'alerte chaque seconde lorsque le chronomètre passe à 10 secondes ou moins
watch(
  () => state.value?.timer,
  (timer, prevTimer) => {
    if (timer != null && timer !== prevTimer && timer > 0 && timer <= 10 && !result.value) {
      playCountdownTickSound(timer)
    }
  },
)

// Son de victoire lorsque le joueur remporte la partie
watch(
  () => result.value?.iWon,
  (won, prevWon) => {
    if (won && !prevWon) playVictorySound()
  },
)

onUnmounted(() => resetControls())

watch(
  () => session.pendingGenerationId,
  (generationId) => {
    if (!generationId || session.roomId !== props.roomId) return
    replayGenerationToOpen.value = generationId
    if (!joinReplayGeneration()) replayGenerationToOpen.value = null
  },
)

watch(
  () => [session.roomId, session.generationId],
  ([roomId, generationId]) => {
    if (roomId !== props.roomId || generationId !== replayGenerationToOpen.value) return
    replayGenerationToOpen.value = null
    router.push({ name: 'lobby', params: { roomId: props.roomId } })
  },
)

watch(
  () => session.roomError,
  (message) => {
    if (message) replayGenerationToOpen.value = null
  },
)

function goTo(name, params) {
  leaveRoom()
  router.push({ name, params })
}

const quit = () => goTo('home')
const replaySameRoom = () => requestReplay()
const newRoom = () => {
  leaveRoom()
  const roomId = generateRoomCode()
  createRoom(roomId, (response) => {
    router.push(
      response.ok
        ? { name: 'lobby', params: { roomId } }
        : { name: 'home' },
    )
  })
}
const openScoreboard = () => goTo('scoreboard')
</script>

<template>
  <div class="container game">
    <h1 class="visually-hidden">Partie en cours — salon {{ roomId }}</h1>

    <GameHud :state="state" :my-id="session.myId" :room-id="roomId" @quit="quit" />

    <!-- Zone centrale contenant le canvas et les alertes d'état -->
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

    <!-- Fenêtre affichée uniquement à la fin de la manche -->
    <GameOverModal
      v-if="result"
      :result="result"
      :my-id="session.myId"
      :replay-waiting="session.replayWaiting"
      :replay-message="session.roomError"
      @replay="replaySameRoom"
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

@media (hover: none) and (pointer: coarse) {
  .controls {
    display: none;
  }
}
</style>