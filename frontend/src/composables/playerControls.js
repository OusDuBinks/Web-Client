import { onMounted, onUnmounted } from 'vue'

// Associe chaque touche clavier à une direction envoyée au serveur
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

const INITIAL_REPEAT_DELAY_MS = 250

// Gère les déplacements continus et la pose de bombes au clavier
export function playerControls({
  onMove,
  onBomb,
  isEnabled = () => true,
  canMove = () => true,
  repeatMs = 140
}) {
  const pressedKeys = new Set()
  let activeDirection = null
  let moveTimeoutId = null

  // Envoie le mouvement au serveur si le joueur peut bouger
  const tryMove = (direction) => {
    if (!direction || !isEnabled() || !canMove()) return
    onMove(direction)
  }

  const stopMovingLoop = () => {
    if (moveTimeoutId !== null) {
      clearTimeout(moveTimeoutId)
      moveTimeoutId = null
    }
  }

  // Remet à zéro les touches enfoncées
  const resetControls = () => {
    pressedKeys.clear()
    activeDirection = null
    stopMovingLoop()
  }

  // Répète le déplacement tant qu'une touche reste appuyée
  const startMovingLoop = (delay = INITIAL_REPEAT_DELAY_MS) => {
    stopMovingLoop()
    if (!activeDirection) return

    moveTimeoutId = setTimeout(() => {
      moveTimeoutId = null
      if (!activeDirection) return
      tryMove(activeDirection)
      startMovingLoop(repeatMs)
    }, delay)
  }

  const handleKeyDown = (e) => {
    if (!isEnabled()) return

    // Ignore les touches si l'utilisateur écrit dans un champ texte
    const tag = e.target?.tagName?.toLowerCase()
    if (tag === 'input' || tag === 'textarea') return

    // La barre Espace pose une bombe une seule fois par pression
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
    const previousDirection = activeDirection
    pressedKeys.add(dir)
    activeDirection = dir

    if (!e.repeat) {
      tryMove(activeDirection)
    }

    if (wasEmpty || previousDirection !== dir) {
      startMovingLoop()
    }
  }

  const handleKeyUp = (e) => {
    const dir = KEY_TO_DIR[e.key]
    if (!dir) return

    pressedKeys.delete(dir)

    // Reprend une autre touche encore enfoncée si disponible
    if (activeDirection === dir) {
      const remaining = Array.from(pressedKeys)
      activeDirection = remaining.length ? remaining[remaining.length - 1] : null
      if (activeDirection) {
        startMovingLoop(repeatMs)
      } else {
        stopMovingLoop()
      }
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
    resetControls()
  })

  return {
    resetControls
  }
}