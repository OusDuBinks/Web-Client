// Fonctions de formatage et de validation, sans dépendance à Vue (testées dans __tests__)

const PSEUDO_PATTERN = /^[\p{L}\p{N}_-]{2,16}$/u
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // sans 0/O ni 1/I pour éviter les confusions

export function isValidPseudo(pseudo) {
  return PSEUDO_PATTERN.test(String(pseudo ?? '').trim())
}

/** Code de salon lisible à partager, ex. "K7QXM" */
export function generateRoomCode(length = 5, random = Math.random) {
  let code = ''
  for (let i = 0; i < length; i++) {
    code += ROOM_CHARS[Math.floor(random() * ROOM_CHARS.length)]
  }
  return code
}

/** Met un code saisi par l'utilisateur au bon format : majuscules, sans espaces ni symboles */
export function normalizeRoomCode(value) {
  return String(value ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 12)
}

/** 125 -> "2:05" (chronomètre du HUD) */
export function formatTimer(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  const min = Math.floor(total / 60)
  const sec = String(total % 60).padStart(2, '0')
  return `${min}:${sec}`
}

/** 125 -> "2 min 05 s" (durée d'une partie dans l'historique) */
export function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0))
  if (total < 60) return `${total} s`
  return `${Math.floor(total / 60)} min ${String(total % 60).padStart(2, '0')} s`
}

/** 0.4567 -> "45,7 %" */
export function formatPercent(ratio) {
  const value = Number(ratio) || 0
  return `${(value * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`
}

const dateFormatter = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' })

export function formatDate(date) {
  if (date == null) return '—'
  const d = date instanceof Date ? date : new Date(date)
  return Number.isNaN(d.getTime()) ? '—' : dateFormatter.format(d)
}
