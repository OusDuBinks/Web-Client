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

const gridSize = 11
const tileSize = 48
const canvasRef = ref(null)
let ctx = null
let animationFrameId = null

const visualPlayers = new Map()

const fallbackState = {
  map: Array.from({ length: 11 }, () => Array(11).fill(0)),
  players: {},
  bombs: [],
  explosions: []
}

// =========================================================
// 1. DÉCOR DOTA 2 : HERBE RADIANT, PILIERS RUNIQUES & CAISSES
// =========================================================
const drawMap = (map, now) => {
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const tile = map[y]?.[x] ?? 0
      const px = x * tileSize
      const py = y * tileSize

      // Sol : herbe et dalles de la jungle Radiant
      const isAlt = (x + y) % 2 === 0
      ctx.fillStyle = isAlt ? '#243b26' : '#1f3321'
      ctx.fillRect(px, py, tileSize, tileSize)

      // Petits brins d'herbe / texture de sol discrets
      ctx.fillStyle = isAlt ? '#2d4930' : '#263e29'
      ctx.fillRect(px + 8, py + 10, 4, 2)
      ctx.fillRect(px + 32, py + 34, 4, 2)

      if (tile === 1) {
        // Pilier ancien indestructible (Pierre + Rune centrale)
        ctx.fillStyle = '#334155'
        ctx.fillRect(px + 1, py + 1, tileSize - 2, tileSize - 2)

        // Bordures biseautées 3D
        ctx.fillStyle = '#64748b'
        ctx.fillRect(px + 1, py + 1, tileSize - 2, 4)
        ctx.fillRect(px + 1, py + 1, 4, tileSize - 2)

        ctx.fillStyle = '#1e293b'
        ctx.fillRect(px + 1, py + tileSize - 5, tileSize - 2, 4)
        ctx.fillRect(px + tileSize - 5, py + 1, 4, tileSize - 2)

        // Gravure intérieure et cristal runique
        ctx.strokeStyle = '#475569'
        ctx.lineWidth = 1.5
        ctx.strokeRect(px + 9, py + 9, tileSize - 18, tileSize - 18)

        const cx = px + tileSize / 2
        const cy = py + tileSize / 2
        ctx.fillStyle = '#38bdf8'
        ctx.beginPath()
        ctx.moveTo(cx, cy - 6)
        ctx.lineTo(cx + 6, cy)
        ctx.lineTo(cx, cy + 6)
        ctx.lineTo(cx - 6, cy)
        ctx.closePath()
        ctx.fill()
      } else if (tile === 2) {
        // Caisse de poudre explosive Techies (destructible)
        ctx.fillStyle = '#5c2d16'
        ctx.fillRect(px + 3, py + 3, tileSize - 6, tileSize - 6)

        // Planches de bois
        ctx.fillStyle = '#854220'
        ctx.fillRect(px + 5, py + 5, tileSize - 10, tileSize - 10)

        ctx.fillStyle = '#5c2d16'
        ctx.fillRect(px + 5, py + 16, tileSize - 10, 2)
        ctx.fillRect(px + 5, py + 30, tileSize - 10, 2)

        // Traverse diagonale en bois
        ctx.strokeStyle = '#6b3418'
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.moveTo(px + 7, py + 7)
        ctx.lineTo(px + tileSize - 7, py + tileSize - 7)
        ctx.stroke()

        // Cerclage métallique + clous
        ctx.strokeStyle = '#1e293b'
        ctx.lineWidth = 2
        ctx.strokeRect(px + 4, py + 4, tileSize - 8, tileSize - 8)

        // Losange rouge "Explosif" au centre
        const cx = px + tileSize / 2
        const cy = py + tileSize / 2
        ctx.fillStyle = '#dc2626'
        ctx.beginPath()
        ctx.moveTo(cx, cy - 7)
        ctx.lineTo(cx + 7, cy)
        ctx.lineTo(cx, cy + 7)
        ctx.lineTo(cx - 7, cy)
        ctx.closePath()
        ctx.fill()
      } else if (tile >= 10) {
        // Runes Dota 2 flottantes
        drawDotaRune(px + tileSize / 2, py + tileSize / 2, tile, now)
      }
    }
  }
}

// =========================================================
// 2. RUNES DOTA 2 (10: RAPIDITÉ, 11: MINES+, 12: DOUBLE DÉGÂTS)
// =========================================================
const drawDotaRune = (cx, cy, tile, now) => {
  const floatY = Math.sin(now / 220) * 2.5
  const pulse = 1 + Math.sin(now / 180) * 0.1

  const runeConfig = {
    10: { color: '#ff2a6d', core: '#ffd1dc', glow: 'rgba(255, 42, 109, 0.35)', label: '⚡' }, // Rune de Rapidité
    11: { color: '#f59e0b', core: '#fef3c7', glow: 'rgba(245, 158, 11, 0.35)', label: '💣' }, // Charge de Mine
    12: { color: '#00d2ff', core: '#e0f7ff', glow: 'rgba(0, 210, 255, 0.35)', label: '🔥' }  // Rune Double Dégâts
  }
  const cfg = runeConfig[tile] || { color: '#ffffff', core: '#ffffff', glow: 'rgba(255,255,255,0.2)', label: '?' }

  // Halo magique au sol
  ctx.fillStyle = cfg.glow
  ctx.beginPath()
  ctx.arc(cx, cy + 4, tileSize * 0.36 * pulse, 0, Math.PI * 2)
  ctx.fill()

  // Cristal de rune en losange
  const y = cy + floatY
  ctx.fillStyle = cfg.color
  ctx.strokeStyle = '#0f172a'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(cx, y - 14)
  ctx.lineTo(cx + 11, y)
  ctx.lineTo(cx, y + 14)
  ctx.lineTo(cx - 11, y)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Reflet interne du cristal
  ctx.fillStyle = cfg.core
  ctx.beginPath()
  ctx.moveTo(cx, y - 9)
  ctx.lineTo(cx + 5, y - 1)
  ctx.lineTo(cx, y + 4)
  ctx.lineTo(cx - 5, y - 1)
  ctx.closePath()
  ctx.fill()
}

// =========================================================
// 3. PERSONNAGES TECHIES (GOBELINS ARTIFICIERS DOTA 2)
// =========================================================
const drawTechiesCharacter = (cx, cy, hoodColor, pseudo, now) => {
  const r = tileSize * 0.33

  // Ombre au sol
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)'
  ctx.beginPath()
  ctx.ellipse(cx, cy + r * 0.96, r * 0.9, r * 0.32, 0, 0, Math.PI * 2)
  ctx.fill()

  // Bottes d'artificier
  ctx.fillStyle = '#3f2e21'
  ctx.beginPath()
  ctx.arc(cx - r * 0.44, cy + r * 0.82, r * 0.26, 0, Math.PI * 2)
  ctx.arc(cx + r * 0.44, cy + r * 0.82, r * 0.26, 0, Math.PI * 2)
  ctx.fill()

  // Oreilles pointues de gobelin Keen-folk (vert olive Dota 2)
  ctx.fillStyle = '#84a948'
  ctx.strokeStyle = '#0f172a'
  ctx.lineWidth = 1.6
  // Oreille gauche
  ctx.beginPath()
  ctx.moveTo(cx - r * 0.8, cy - 2)
  ctx.lineTo(cx - r * 1.45, cy - 7)
  ctx.lineTo(cx - r * 0.85, cy + 5)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  // Oreille droite
  ctx.beginPath()
  ctx.moveTo(cx + r * 0.8, cy - 2)
  ctx.lineTo(cx + r * 1.45, cy - 7)
  ctx.lineTo(cx + r * 0.85, cy + 5)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Capuche / Casque coloré selon le joueur
  ctx.fillStyle = hoodColor
  ctx.strokeStyle = '#0f172a'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  // Visage gobelin (peau vert-jaune Techies)
  ctx.fillStyle = '#9ec158'
  ctx.beginPath()
  ctx.arc(cx, cy + 2, r * 0.72, 0, Math.PI)
  ctx.fill()

  // Sourire malicieux
  ctx.strokeStyle = '#1e293b'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(cx, cy + 3, r * 0.42, 0.15 * Math.PI, 0.85 * Math.PI)
  ctx.stroke()

  // Grosses lunettes d'artificier Techies (verres orange lumineux)
  const goggleY = cy - 3
  const goggleR = r * 0.34
  ctx.fillStyle = '#1e293b'
  ctx.beginPath()
  ctx.arc(cx - r * 0.34, goggleY, goggleR + 2, 0, Math.PI * 2)
  ctx.arc(cx + r * 0.34, goggleY, goggleR + 2, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#fb923c'
  ctx.beginPath()
  ctx.arc(cx - r * 0.34, goggleY, goggleR - 1, 0, Math.PI * 2)
  ctx.arc(cx + r * 0.34, goggleY, goggleR - 1, 0, Math.PI * 2)
  ctx.fill()

  // Reflet sur les lunettes
  ctx.fillStyle = '#fef08a'
  ctx.beginPath()
  ctx.arc(cx - r * 0.42, goggleY - 2, 2, 0, Math.PI * 2)
  ctx.arc(cx + r * 0.26, goggleY - 2, 2, 0, Math.PI * 2)
  ctx.fill()

  // Mèche allumée sur le casque
  ctx.strokeStyle = '#d97706'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(cx, cy - r)
  ctx.lineTo(cx + 4, cy - r - 6)
  ctx.stroke()

  ctx.fillStyle = Math.floor(now / 90) % 2 === 0 ? '#fde047' : '#ef4444'
  ctx.beginPath()
  ctx.arc(cx + 4, cy - r - 6, 3, 0, Math.PI * 2)
  ctx.fill()

  // Pseudo au-dessus du personnage
  if (pseudo) {
    ctx.font = 'bold 11px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'bottom'
    ctx.fillStyle = '#f8fafc'
    ctx.fillText(pseudo, cx, cy - r - 11)
  }
}

// =========================================================
// 4. MINES DE PROXIMITÉ TECHIES & EXPLOSIONS
// =========================================================
const drawTechiesMine = (bomb, now) => {
  const cx = bomb.x * tileSize + tileSize / 2
  const cy = bomb.y * tileSize + tileSize / 2 + 2
  const timeLeft = Math.max(0, (bomb.explodeAt ?? Date.now() + 1500) - Date.now())
  const urgency = timeLeft < 1000 ? 65 : 140
  const pulse = 1 + Math.sin(now / urgency) * 0.08
  const radius = tileSize * 0.3 * pulse

  // Pointes métalliques autour de la mine
  ctx.strokeStyle = '#94a3b8'
  ctx.lineWidth = 3
  for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 3) {
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(angle) * (radius - 2), cy + Math.sin(angle) * (radius - 2))
    ctx.lineTo(cx + Math.cos(angle) * (radius + 5), cy + Math.sin(angle) * (radius + 5))
    ctx.stroke()
  }

  // Dôme blindé de la mine
  ctx.fillStyle = '#1e293b'
  ctx.strokeStyle = '#090d16'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  // Anneau de danger jaune/noir
  ctx.strokeStyle = '#eab308'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.arc(cx, cy, radius * 0.65, 0, Math.PI * 2)
  ctx.stroke()

  // Capteur lumineux rouge qui clignote plus vite avant d'exploser
  const blinkOn = Math.floor(now / urgency) % 2 === 0
  ctx.fillStyle = blinkOn ? '#ff2a2a' : '#7f1d1d'
  ctx.beginPath()
  ctx.arc(cx, cy, radius * 0.34, 0, Math.PI * 2)
  ctx.fill()
}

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

const updateAndDrawPlayers = (playersObj, now) => {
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
    drawTechiesCharacter(centerX, centerY, playerColor(player, index), player.pseudo, now)
  })
}

const drawEntities = (state, now) => {
  // Déflagration "Blast Off!" (fumée sombre + feu orange + cœur blanc)
  ;(state.explosions || []).forEach((exp) => {
    const px = exp.x * tileSize
    const py = exp.y * tileSize

    ctx.fillStyle = 'rgba(124, 45, 18, 0.85)'
    ctx.fillRect(px + 1, py + 1, tileSize - 2, tileSize - 2)

    ctx.fillStyle = 'rgba(249, 115, 22, 0.95)'
    ctx.fillRect(px + 5, py + 5, tileSize - 10, tileSize - 10)

    ctx.fillStyle = '#fef08a'
    ctx.fillRect(px + 12, py + 12, tileSize - 24, tileSize - 24)
  })

  // Mines de proximité Techies
  ;(state.bombs || []).forEach((bomb) => {
    drawTechiesMine(bomb, now)
  })

  updateAndDrawPlayers(state.players, now)
}

const render = () => {
  const now = performance.now()
  const activeState = props.gameState || fallbackState
  if (ctx && activeState?.map) {
    ctx.clearRect(0, 0, canvasRef.value.width, canvasRef.value.height)
    drawMap(activeState.map, now)
    drawEntities(activeState, now)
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
  border: 3px solid #3f6212;
  border-radius: 10px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
}
</style>