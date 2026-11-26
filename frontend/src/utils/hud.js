// Valeurs initiales d'un joueur en début de manche
export const BASE_STATS = { maxBombs: 1, bombPower: 2, speed: 3 }

const STAT_DEFS = [
  { id: 'maxBombs', icon: '💣', label: 'Mines de proximité' },
  { id: 'bombPower', icon: '🔥', label: 'Portée de déflagration' },
  { id: 'speed', icon: '⚡', label: 'Vitesse (Rune de Rapidité)' },
]

// Prépare les statistiques d'un joueur et indique si un bonus a été ramassé
export function playerStats(player) {
  return STAT_DEFS.map((def) => {
    const value = Number(player?.[def.id] ?? BASE_STATS[def.id])
    return { ...def, value, boosted: value > BASE_STATS[def.id] }
  })
}

// Vérifie si la partie est terminée et renvoie le classement final
export function computeResult(state, myId, serverEnded = false) {
  if (!state) return null
  const players = Object.values(state.players ?? {})
  const alive = players.filter((p) => p.isAlive)

  const timeUp = serverEnded || state.status === 'ENDED'
  const lastStanding = players.length >= 2 && alive.length <= 1
  const soloDead = players.length === 1 && alive.length === 0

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