import { onMounted, onUnmounted } from 'vue'

// Correspondance touches (Flèches / ZQSD) -> directions attendues par le serveur
const KEY_TO_DIR = {
  ArrowUp: 'UP',
  z: 'UP',
  Z: 'UP',
  ArrowDown: 'DOWN',
  s: 'DOWN',
  S: 'DOWN',
  ArrowLeft: 'LEFT',
  q: 'LEFT',
  Q: 'LEFT',
  ArrowRight: 'RIGHT',
  d: 'RIGHT',
  D: 'RIGHT'
}

/**
 * Gère les contrôles clavier (déplacement continu + pose de bombe).
 * - isEnabled : active ou coupe les contrôles selon l'état de la partie.
 * - canMove : attend que l'animation en cours soit presque finie avant d'envoyer un nouveau pas.
 * - repeatMs : cadence de répétition lorsqu'une direction reste maintenue.
 */
export function playerControls({
  onMove,
  onBomb,
  isEnabled = () => true,
  canMove = () => true,
  repeatMs = 140
}) {
  // Directions actuellement maintenues et dernière direction sélectionnée
  const pressedKeys = new Set()
  let activeDirection = null
  let moveIntervalId = null

  // Envoie le déplacement uniquement si la partie est active et le mouvement autorisé
  const tryMove = (direction) => {
    if (!direction || !isEnabled() || !canMove()) return
    onMove(direction)
  }

  const stopMovingLoop = () => {
    if (moveIntervalId) {
      clearInterval(moveIntervalId)
      moveIntervalId = null
    }
  }

  // Réinitialise l'état des touches (utile au relâchement, au blur ou au démontage)
  const resetControls = () => {
    pressedKeys.clear()
    activeDirection = null
    stopMovingLoop()
  }

  const startMovingLoop = () => {
    stopMovingLoop()
    moveIntervalId = setInterval(() => {
      if (!isEnabled() || !activeDirection) return
      tryMove(activeDirection)
    }, repeatMs)
  }

  const handleKeyDown = (e) => {
    if (!isEnabled()) return

    // Ignore les raccourcis pendant la saisie dans un champ texte
    const tag = e.target?.tagName?.toLowerCase()
    if (tag === 'input' || tag === 'textarea') return

    // Espace pose une bombe une seule fois par appui (pas de répétition auto)
    if (e.code === 'Space') {
      e.preventDefault()
      if (!e.repeat) {
        onBomb()
      }
      return
    }

    const dir = KEY_TO_DIR[e.key]
    if (!dir) return

    e.preventDefault()
    const wasEmpty = pressedKeys.size === 0
    pressedKeys.add(dir)
    activeDirection = dir

    // Premier pas immédiat au nouvel appui
    if (!e.repeat) {
      tryMove(activeDirection)
    }

    // Lance la boucle de maintien dès qu'une première direction est enfoncée
    if (wasEmpty) {
      startMovingLoop()
    }
  }

  const handleKeyUp = (e) => {
    const dir = KEY_TO_DIR[e.key]
    if (!dir) return

    pressedKeys.delete(dir)

    // Si on relâche la direction active, on revient sur une autre touche encore maintenue
    if (activeDirection === dir) {
      const remaining = Array.from(pressedKeys)
      activeDirection = remaining.length ? remaining[remaining.length - 1] : null
    }

    if (pressedKeys.size === 0) {
      resetControls()
    }
  }

  onMounted(() => {
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', resetControls)
  })

  onUnmounted(() => {
    window.removeEventListener('keydown', handleKeyDown)
    window.removeEventListener('keyup', handleKeyUp)
    window.removeEventListener('blur', resetControls)
    stopMovingLoop()
  })

  return {
    resetControls
  }
}