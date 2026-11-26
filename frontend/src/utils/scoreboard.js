const num = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0)

// Extrait un tableau depuis la réponse de l'API
export function extractList(payload) {
  if (Array.isArray(payload)) return payload
  if (!payload || typeof payload !== 'object') return []
  return payload.data ?? payload.players ?? payload.scores ?? payload.games ?? payload.history ?? []
}

// Normalise les statistiques d'un joueur provenant de MongoDB
export function normalizePlayer(raw = {}) {
  const s = raw.stats ?? raw
  const wins = num(s.wins ?? s.victories)
  const gamesPlayed = Math.max(num(s.gamesPlayed ?? s.games ?? s.totalGames), wins)
  return {
    id: String(raw._id ?? raw.id ?? raw.pseudo ?? Math.random()),
    pseudo: String(raw.pseudo ?? raw.username ?? 'Anonyme'),
    wins,
    gamesPlayed,
    winRate: gamesPlayed > 0 ? wins / gamesPlayed : 0,
    kills: num(s.kills ?? s.victims),
    bombsPlaced: num(s.bombsPlaced ?? s.bombs),
  }
}

// Normalise une partie enregistrée dans l'historique
export function normalizeGame(raw = {}) {
  const participants = raw.players ?? raw.participants ?? []
  const winner = raw.winner
  const date = new Date(raw.date ?? raw.endedAt ?? raw.createdAt ?? NaN)
  return {
    id: String(raw._id ?? raw.id ?? Math.random()),
    date: Number.isNaN(date.getTime()) ? null : date,
    duration: num(raw.duration),
    players: participants.map((p) => (typeof p === 'string' ? p : (p?.pseudo ?? '?'))),
    winner: typeof winner === 'string' ? winner : (winner?.pseudo ?? null),
  }
}

// Compare deux joueurs selon les règles officielles du classement
function compareRanking(a, b) {
  return (
    b.wins - a.wins ||
    b.winRate - a.winRate ||
    b.kills - a.kills ||
    a.pseudo.localeCompare(b.pseudo, 'fr')
  )
}

// Calcule le rang de chaque joueur en gérant les égalités
export function rankPlayers(players) {
  const sorted = [...players].sort(compareRanking)
  let rank = 0
  return sorted.map((player, index) => {
    const prev = sorted[index - 1]
    const tied =
      prev && prev.wins === player.wins && prev.winRate === player.winRate && prev.kills === player.kills
    if (!tied) rank = index + 1
    return { ...player, rank }
  })
}

// Trie les joueurs selon la colonne sélectionnée par l'utilisateur
export function sortPlayers(players, key = 'rank', direction = 'asc') {
  const factor = direction === 'desc' ? -1 : 1
  return [...players].sort((a, b) => {
    const va = a[key]
    const vb = b[key]
    const diff = typeof va === 'string' ? va.localeCompare(vb, 'fr', { sensitivity: 'base' }) : va - vb
    return diff * factor || a.rank - b.rank
  })
}

// Supprime les accents et les majuscules pour faciliter la recherche
export function normalizeText(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

// Filtre la liste des joueurs selon le pseudo recherché
export function filterByPseudo(players, query) {
  const q = normalizeText(query)
  if (!q) return players
  return players.filter((p) => normalizeText(p.pseudo).includes(q))
}

// Filtre l'historique des parties selon le pseudo recherché
export function filterGamesByPseudo(games, query) {
  const q = normalizeText(query)
  if (!q) return games
  return games.filter((g) => g.players.some((name) => normalizeText(name).includes(q)))
}