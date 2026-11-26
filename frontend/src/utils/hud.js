// Logique du HUD (UI-04) : statistiques/bonus des joueurs et détection de fin de partie.

// Valeurs de départ définies dans backend/src/gameEngine/game.js (addPlayer)
export const BASE_STATS = { maxBombs: 1, bombPower: 2, speed: 3 }

const STAT_DEFS = [
  { id: 'maxBombs', icon: '💣', label: 'Mines de proximité' },
  { id: 'bombPower', icon: '🔥', label: 'Portée de déflagration' },
  { id: 'speed', icon: '⚡', label: 'Vitesse (Rune de Rapidité)' },
]

/** Liste des statistiques d'un joueur ; `boosted` = bonus ramassé (au-dessus de la valeur de départ) */
export function playerStats(player) {
  return STAT_DEFS.map((def) => {
    const value = Number(player?.[def.id] ?? BASE_STATS[def.id])
    return { ...def, value, boosted: value > BASE_STATS[def.id] }
  })
}

/**
 * Détermine si la partie est terminée et comment.
 * Retourne null tant que la partie continue, sinon :
 * { reason: 'last-standing' | 'draw' | 'time-up' | 'eliminated', winner, iWon, ranking }
 */
export function computeResult(state, myId, serverEnded = false) {
  if (!state) return null
  const players = Object.values(state.players ?? {})
  const alive = players.filter((p) => p.isAlive)

  const timeUp = serverEnded || state.status === 'ENDED'
  const lastStanding = players.length >= 2 && alive.length <= 1
  const soloDead = players.length === 1 && alive.length === 0 // partie de test à 1 joueur

  if (!timeUp && !lastStanding && !soloDead) return null

  const winner = alive.length === 1 ? alive[0] : null
  let reason = 'time-up'
  if (lastStanding) reason = winner ? 'last-standing' : 'draw'
  else if (soloDead) reason = 'eliminated'

  return {
    reason,
    winner,
    iWon: Boolean(winner && winner.id === myId),
    ranking: [...alive, ...players.filter((p) => !p.isAlive)],
  }
}
