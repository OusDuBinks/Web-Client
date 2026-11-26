const PSEUDO_PATTERN = /^[\p{L}\p{N}_-]{2,16}$/u
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

// Vérifie que le pseudo contient entre 2 et 16 caractères autorisés
export function isValidPseudo(pseudo) {
  return PSEUDO_PATTERN.test(String(pseudo ?? '').trim())
}

// Génère un code de salon aléatoire à partager
export function generateRoomCode(length = 5, random = Math.random) {
  let code = ''
  for (let i = 0; i < length; i++) {
    code += ROOM_CHARS[Math.floor(random() * ROOM_CHARS.length)]
  }
  return code
}

// Nettoie et met en majuscules un code saisi par l'utilisateur
export function normalizeRoomCode(value) {
  return String(value ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 12)
}

// Convertit un nombre de secondes au format MM:SS
export function formatTimer(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  const min = Math.floor(total / 60)
  const sec = String(total % 60).padStart(2, '0')
  return `${min}:${sec}`
}

// Formate la durée d'une partie pour le tableau d'historique
export function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0))
  if (total < 60) return `${total} s`
  return `${Math.floor(total / 60)} min ${String(total % 60).padStart(2, '0')} s`
}

// Formate un ratio en pourcentage lisible
export function formatPercent(ratio) {
  const value = Number(ratio) || 0
  return `${(value * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`
}

const dateFormatter = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' })

// Formate une date en français
export function formatDate(date) {
  if (date == null) return '—'
  const d = date instanceof Date ? date : new Date(date)
  return Number.isNaN(d.getTime()) ? '—' : dateFormatter.format(d)
}