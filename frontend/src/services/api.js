import { BACKEND_URL } from './socket'

// Effectue une requête GET et vérifie que la réponse est valide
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

// Récupère le classement général des joueurs
export function fetchTopScores({ limit = 100, signal } = {}) {
  return getJson(`/api/scores/top?limit=${limit}`, signal)
}

// Récupère la liste des dernières parties jouées
export function fetchHistory({ limit = 30, signal } = {}) {
  return getJson(`/api/scores/history?limit=${limit}`, signal)
}