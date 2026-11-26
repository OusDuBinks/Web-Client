<template>
  <div class="game-view">
    <canvas
      ref="canvasRef"
      :width="gridSize * tileSize"
      :height="gridSize * tileSize"
      class="game-canvas"
    />
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { playerColor } from '@/utils/colors'

const props = defineProps({
  gameState: {
    type: Object,
    default: null
  }
})

// Grille fixe 11x11 avec des cases de 48px
const gridSize = 11
const tileSize = 48
const canvasRef = ref(null)
let ctx = null
let animationFrameId = null

// Positions interpolées { x, y } par joueur pour lisser les déplacements
const visualPlayers = new Map()

// Carte de secours utilisée tant que gameState n'est pas reçu
const fallbackState = {
  map: [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 0, 0, 2, 0, 2, 0, 2, 0, 0, 1],
    [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
    [1, 2, 0, 2, 10, 2, 11, 2, 0, 2, 1],
    [1, 0, 1, 2, 1, 2, 1, 2, 1, 0, 1],
    [1, 2, 0, 2, 2, 12, 2, 2, 0, 2, 1],
    [1, 0, 1, 2, 1, 2, 1, 2, 1, 0, 1],
    [1, 2, 0, 2, 2, 2, 2, 2, 0, 2, 1],
    [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
    [1, 0, 0, 2, 0, 2, 0, 2, 0, 0, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
  ],
  players: {
    p1: { id: 'p1', pseudo: 'J1', color: 'red', x: 1, y: 1, isAlive: true },
    p2: { id: 'p2', pseudo: 'J2', color: 'blue', x: 9, y: 9, isAlive: true }
  },
  bombs: [],
  explosions: []
}

// Dessine le sol, les murs (1), blocs destructibles (2) et bonus (>= 10)
const drawMap = (map) => {
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const tile = map[y]?.[x] ?? 0
      const px = x * tileSize
      const py = y * tileSize

      ctx.fillStyle = '#1e293b'
      ctx.fillRect(px, py, tileSize, tileSize)
      ctx.strokeStyle = '#334155'
      ctx.strokeRect(px, py, tileSize, tileSize)

      if (tile === 1) {
        ctx.fillStyle = '#64748b'
        ctx.fillRect(px + 2, py + 2, tileSize - 4, tileSize - 4)
      } else if (tile === 2) {
        ctx.fillStyle = '#b45309'
        ctx.fillRect(px + 4, py + 4, tileSize - 8, tileSize - 8)
      } else if (tile >= 10) {
        // 10: Vitesse, 11: Bombes, 12: Feu / portée
        const bonusConfig = {
          10: { color: '#38bdf8', label: 'V' },
          11: { color: '#f59e0b', label: 'B' },
          12: { color: '#ec4899', label: 'F' }
        }
        const cfg = bonusConfig[tile] || { color: '#ffffff', label: '?' }

        ctx.fillStyle = cfg.color
        ctx.beginPath()
        ctx.arc(px + tileSize / 2, py + tileSize / 2, tileSize * 0.26, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = '#090d16'
        ctx.font = 'bold 13px sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(cfg.label, px + tileSize / 2, py + tileSize / 2 + 0.5)
      }
    }
  }
}

// Autorise un nouveau pas quand le joueur est assez proche de sa case cible
const canPlayerMove = (playerId) => {
  if (!playerId) return true
  const current = visualPlayers.get(playerId)
  const target = props.gameState?.players?.[playerId]
  if (!current || !target) return true

  const dist = Math.hypot((target.x ?? 0) - current.x, (target.y ?? 0) - current.y)
  return dist <= 0.15
}

defineExpose({
  canPlayerMove
})

// Met à jour l'interpolation (lerp) et dessine les joueurs vivants
const updateAndDrawPlayers = (playersObj) => {
  const playersList = Object.values(playersObj || {})
  const activeIds = new Set(playersList.map((p, idx) => p.id ?? `player_${idx}`))

  for (const id of visualPlayers.keys()) {
    if (!activeIds.has(id)) visualPlayers.delete(id)
  }

  const lerpFactor = 0.35

  playersList.forEach((player, index) => {
    if (player.isAlive === false) return

    const id = player.id ?? `player_${index}`
    const targetX = player.x ?? 0
    const targetY = player.y ?? 0

    let current = visualPlayers.get(id)
    if (!current) {
      current = { x: targetX, y: targetY }
      visualPlayers.set(id, current)
    } else {
      const dx = targetX - current.x
      const dy = targetY - current.y
      const dist = Math.hypot(dx, dy)

      // Recalage direct si téléportation/respawn ou arrivée quasi terminée
      if (dist > 2.5 || dist < 0.005) {
        current.x = targetX
        current.y = targetY
      } else {
        current.x += dx * lerpFactor
        current.y += dy * lerpFactor
      }
    }

    const centerX = current.x * tileSize + tileSize / 2
    const centerY = current.y * tileSize + tileSize / 2

    // Couleur choisie par le joueur dans le salon (Rôle 4)
    ctx.fillStyle = playerColor(player, index)
    ctx.beginPath()
    ctx.arc(centerX, centerY, tileSize * 0.34, 0, Math.PI * 2)
    ctx.fill()

    if (player.pseudo) {
      ctx.font = 'bold 11px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'
      ctx.fillStyle = '#f8fafc'
      ctx.fillText(player.pseudo, centerX, centerY - tileSize * 0.38)
    }
  })
}

// Dessine les explosions, les bombes puis les joueurs
const drawEntities = (state) => {
  ;(state.explosions || []).forEach((exp) => {
    ctx.fillStyle = 'rgba(249, 115, 22, 0.85)'
    ctx.fillRect(exp.x * tileSize + 4, exp.y * tileSize + 4, tileSize - 8, tileSize - 8)
  })

  ;(state.bombs || []).forEach((bomb) => {
    ctx.fillStyle = '#090d16'
    ctx.beginPath()
    ctx.arc(
      bomb.x * tileSize + tileSize / 2,
      bomb.y * tileSize + tileSize / 2,
      tileSize * 0.32,
      0,
      Math.PI * 2
    )
    ctx.fill()
  })

  updateAndDrawPlayers(state.players)
}

// Boucle d'affichage principale
const render = () => {
  const activeState = props.gameState || fallbackState
  if (ctx && activeState?.map) {
    ctx.clearRect(0, 0, canvasRef.value.width, canvasRef.value.height)
    drawMap(activeState.map)
    drawEntities(activeState)
  }
  animationFrameId = requestAnimationFrame(render)
}

onMounted(() => {
  ctx = canvasRef.value.getContext('2d')
  animationFrameId = requestAnimationFrame(render)
})

onUnmounted(() => {
  if (animationFrameId) cancelAnimationFrame(animationFrameId)
  visualPlayers.clear()
})
</script>

<style scoped>
.game-view {
  display: flex;
  justify-content: center;
  width: 100%;
}

.game-canvas {
  max-width: 100%;
  height: auto;
  border: 2px solid #475569;
  border-radius: 6px;
}
</style>