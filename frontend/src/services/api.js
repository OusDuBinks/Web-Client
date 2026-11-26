import { BACKEND_URL } from './socket'

// Appels à l'API REST Express/MongoDB (Rôle 2, ticket DB-04).
// Contrat attendu : voir frontend/docs/ROLE4_UI.md

async function getJson(path, signal) {
  const response = await fetch(`${BACKEND_URL}${path}`, {
    signal,
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) {
    throw new Error(`le serveur a répondu ${response.status}`)
  }
  return response.json()
}

/** Classement des joueurs : GET /api/scores/top */
export function fetchTopScores({ limit = 100, signal } = {}) {
  return getJson(`/api/scores/top?limit=${limit}`, signal)
}

/** Dernières parties jouées : GET /api/scores/history */
export function fetchHistory({ limit = 30, signal } = {}) {
  return getJson(`/api/scores/history?limit=${limit}`, signal)
}
