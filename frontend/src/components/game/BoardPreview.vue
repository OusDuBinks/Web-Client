<script setup>
// ⚠️ COMPOSANT PROVISOIRE (Rôle 4) — à remplacer par GameCanvas.vue (Rôle 3, FRONT-01 à FRONT-05).
// Il affiche la grille en HTML pour pouvoir tester le HUD, le salon et la fin de partie
// avant l'intégration du moteur de rendu Pixi.js / Canvas.
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { sendBomb, sendMove } from '@/stores/session'
import { playerColor } from '@/utils/colors'

const props = defineProps({
  state: { type: Object, required: true },
  myId: { type: String, default: null },
})

const TILE_ICONS = { 1: '', 2: '', 10: '⚡', 11: '💣', 12: '🔥' }
const TILE_CLASS = { 0: 'empty', 1: 'wall', 2: 'brick', 10: 'bonus', 11: 'bonus', 12: 'bonus' }

const width = computed(() => props.state.map?.[0]?.length ?? 11)

const cells = computed(() => {
  const players = Object.values(props.state.players ?? {})
  const cellsList = []
  ;(props.state.map ?? []).forEach((row, y) => {
    row.forEach((tile, x) => {
      cellsList.push({
        key: `${x}-${y}`,
        tileClass: TILE_CLASS[tile] ?? 'empty',
        icon: TILE_ICONS[tile] ?? '',
        bomb: props.state.bombs?.some((b) => b.x === x && b.y === y),
        fire: props.state.explosions?.some((e) => e.x === x && e.y === y),
        players: players
          .map((p, index) => ({ ...p, hex: playerColor(p, index) }))
          .filter((p) => p.x === x && p.y === y && p.isAlive),
      })
    })
  })
  return cellsList
})

// Entrées clavier provisoires (FRONT-04 du Rôle 3 les remplacera)
const KEYS = {
  ArrowUp: 'UP', z: 'UP', w: 'UP',
  ArrowDown: 'DOWN', s: 'DOWN',
  ArrowLeft: 'LEFT', q: 'LEFT', a: 'LEFT',
  ArrowRight: 'RIGHT', d: 'RIGHT',
}
let lastMove = 0

function onKeydown(event) {
  const target = event.target instanceof HTMLElement ? event.target : null
  // Pas de jeu pendant une saisie de texte ou quand la fenêtre de fin de partie est ouverte
  if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
  if (document.querySelector('[role="dialog"]')) return
  const direction = KEYS[event.key] ?? KEYS[event.key?.toLowerCase()]
  if (direction) {
    event.preventDefault()
    const now = performance.now()
    if (now - lastMove < 110) return // limite l'auto-répétition du clavier
    lastMove = now
    sendMove(direction)
  } else if (event.code === 'Space') {
    if (target?.closest('button, a')) return // Espace garde son rôle normal sur un bouton
    event.preventDefault()
    if (!event.repeat) sendBomb()
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="board" :style="{ '--cols': width }" role="img" aria-label="Plateau de jeu">
    <div v-for="cell in cells" :key="cell.key" class="cell" :class="[cell.tileClass, { fire: cell.fire }]">
      <span v-if="cell.icon" class="item">{{ cell.icon }}</span>
      <span v-if="cell.bomb" class="bomb">💣</span>
      <span
        v-for="p in cell.players"
        :key="p.id"
        class="pawn"
        :class="{ me: p.id === myId }"
        :style="{ background: p.hex }"
        :title="p.pseudo"
      ></span>
    </div>
  </div>
</template>

<style scoped>
.board {
  display: grid;
  grid-template-columns: repeat(var(--cols), 1fr);
  width: min(100%, 560px, calc(100vh - 260px));
  min-width: 260px;
  aspect-ratio: 1;
  margin-inline: auto;
  border: 4px solid #0b0c12;
  border-radius: 8px;
  overflow: hidden;
  background: #2f6b3a;
}

.cell {
  position: relative;
  display: grid;
  place-items: center;
  font-size: clamp(0.7rem, 3vw, 1.4rem);
}

.cell > * {
  grid-area: 1 / 1;
}

.empty {
  background: #3b7d46;
}

.cell.empty:nth-child(odd) {
  background: #387642;
}

.wall {
  background: #565c6f;
  box-shadow: inset -3px -3px 0 #3a3f4f, inset 3px 3px 0 #707792;
}

.brick {
  background: #a65b2f;
  box-shadow: inset 0 -3px 0 #7a3f1e;
}

.bonus {
  background: #3b7d46;
}

.fire {
  background: radial-gradient(circle, #fff3b0 10%, #ffb627 45%, #ff4d1f 90%) !important;
}

.pawn {
  width: 70%;
  aspect-ratio: 1;
  border-radius: 50%;
  border: 3px solid rgb(0 0 0 / 0.45);
}

.pawn.me {
  box-shadow: 0 0 0 3px var(--accent-2);
}
</style>
