// Synthétiseur audio inspiré de l'ambiance Dota 2 (runes, mines Techies, gong et fanfare)
let audioCtx = null

function getContext() {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext
    if (AudioContext) audioCtx = new AudioContext()
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

// Joue une note synthétisée avec enveloppe d'attaque et de relâchement
function playTone({
  freq = 440,
  endFreq = null,
  duration = 0.16,
  type = 'sine',
  volume = 0.14,
  delay = 0,
}) {
  const ctx = getContext()
  if (!ctx) return

  const startTime = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(freq, startTime)
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration)
  }

  gain.gain.setValueAtTime(0.001, startTime)
  gain.gain.linearRampToValueAtTime(volume, startTime + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(startTime)
  osc.stop(startTime + duration + 0.02)
}

// 1. Sélection de couleur dans le lobby : carillon runique léger
export function playColorSelect() {
  playTone({ freq: 659.25, endFreq: 880, duration: 0.11, type: 'sine', volume: 0.12, delay: 0 })
  playTone({ freq: 1318.5, duration: 0.14, type: 'triangle', volume: 0.05, delay: 0.03 })
}

// 2. Clic sur "Je suis prêt" : accord d'engagement de héros
export function playReadySound() {
  playTone({ freq: 392.0, duration: 0.14, type: 'triangle', volume: 0.14, delay: 0 })
  playTone({ freq: 587.33, duration: 0.16, type: 'triangle', volume: 0.14, delay: 0.08 })
  playTone({ freq: 880.0, duration: 0.24, type: 'sine', volume: 0.12, delay: 0.16 })
}

// 3. Lancement de la partie par l'hôte : cor de guerre / gong d'ouverture de manche
export function playGameStartSound() {
  // Grave profond façon tambour/gong de début de match
  playTone({ freq: 110, endFreq: 55, duration: 0.55, type: 'sine', volume: 0.26, delay: 0 })
  playTone({ freq: 164.81, endFreq: 146.83, duration: 0.45, type: 'sawtooth', volume: 0.06, delay: 0.02 })

  // Quinte héroïque montante
  playTone({ freq: 293.66, duration: 0.16, type: 'triangle', volume: 0.13, delay: 0.12 })
  playTone({ freq: 440.0, duration: 0.22, type: 'triangle', volume: 0.14, delay: 0.24 })
  playTone({ freq: 587.33, duration: 0.36, type: 'sine', volume: 0.15, delay: 0.36 })
}

// 4. Pose d'une mine / bombe Techies : déclenchement mécanique + impulsion grave
export function playPlaceBombSound() {
  playTone({ freq: 150, endFreq: 58, duration: 0.16, type: 'sine', volume: 0.22, delay: 0 })
  playTone({ freq: 920, endFreq: 1380, duration: 0.06, type: 'square', volume: 0.05, delay: 0.02 })
}

// 5. Explosion : déflagration lourde façon mine Techies + onde grave
export function playExplosionSound() {
  const ctx = getContext()
  if (!ctx) return

  const now = ctx.currentTime
  const duration = 0.65
  const bufferSize = Math.floor(ctx.sampleRate * duration)
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
  const data = buffer.getChannelData(0)

  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.18))
  }

  const noise = ctx.createBufferSource()
  noise.buffer = buffer

  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(1100, now)
  filter.frequency.exponentialRampToValueAtTime(85, now + duration)

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.32, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration)

  noise.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)

  noise.start(now)
  noise.stop(now + duration)

  // Impact basse fréquence sous le souffle
  playTone({ freq: 120, endFreq: 38, duration: 0.35, type: 'sine', volume: 0.25, delay: 0 })
}

// 6. Ramassage d'un item / rune : tintement cristallin de rune de rivière
export function playPickupSound() {
  const notes = [
    { freq: 783.99, delay: 0, duration: 0.12 },
    { freq: 987.77, delay: 0.06, duration: 0.12 },
    { freq: 1174.66, delay: 0.12, duration: 0.14 },
    { freq: 1567.98, delay: 0.18, duration: 0.28 },
  ]
  notes.forEach((n) => playTone({ ...n, type: 'sine', volume: 0.13 }))
}

// 7. Compte à rebours (<= 10s) : cloche d'alerte / battement tendu de fin de temps
export function playCountdownTickSound(secondsLeft) {
  const isCritical = secondsLeft <= 3
  playTone({
    freq: isCritical ? 880 : 659.25,
    endFreq: isCritical ? 659.25 : 523.25,
    duration: 0.12,
    type: 'triangle',
    volume: isCritical ? 0.16 : 0.11,
    delay: 0,
  })
  if (isCritical) {
    playTone({ freq: 1318.5, duration: 0.09, type: 'sine', volume: 0.08, delay: 0.03 })
  }
}

// 8. Victoire : fanfare héroïque style fin de match Dota
export function playVictorySound() {
  const chordAndFanfare = [
    { freq: 261.63, delay: 0, duration: 0.45, type: 'triangle', volume: 0.12 },
    { freq: 392.0, delay: 0, duration: 0.45, type: 'triangle', volume: 0.11 },
    { freq: 523.25, delay: 0.08, duration: 0.16, type: 'sine', volume: 0.15 },
    { freq: 659.25, delay: 0.18, duration: 0.16, type: 'sine', volume: 0.15 },
    { freq: 783.99, delay: 0.28, duration: 0.2, type: 'sine', volume: 0.16 },
    { freq: 1046.5, delay: 0.42, duration: 0.55, type: 'triangle', volume: 0.17 },
  ]
  chordAndFanfare.forEach((n) => playTone(n))
}