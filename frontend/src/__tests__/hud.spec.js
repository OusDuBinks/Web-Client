import { describe, it, expect } from 'vitest'
import { computeResult, playerStats } from '../utils/hud'
import { formatDuration, formatTimer, generateRoomCode, isValidPseudo, normalizeRoomCode } from '../utils/format'

const player = (id, isAlive = true, extra = {}) => ({ id, pseudo: id, isAlive, ...extra })
const state = (players, status = 'PLAYING') => ({
  status,
  players: Object.fromEntries(players.map((p) => [p.id, p])),
})

describe('computeResult', () => {
  it('renvoie null tant que la partie continue', () => {
    expect(computeResult(state([player('a'), player('b')]), 'a')).toBeNull()
  })

  it('détecte le dernier survivant', () => {
    const r = computeResult(state([player('a'), player('b', false)]), 'a')
    expect(r.reason).toBe('last-standing')
    expect(r.winner.id).toBe('a')
    expect(r.iWon).toBe(true)
    expect(r.ranking.map((p) => p.id)).toEqual(['a', 'b'])
  })

  it('détecte une égalité quand tout le monde meurt', () => {
    const r = computeResult(state([player('a', false), player('b', false)]), 'a')
    expect(r.reason).toBe('draw')
    expect(r.winner).toBeNull()
  })

  it('détecte la fin du chronomètre', () => {
    const r = computeResult(state([player('a'), player('b')], 'ENDED'), 'b')
    expect(r.reason).toBe('time-up')
    expect(r.iWon).toBe(false)
  })

  it('gère la partie de test à un seul joueur', () => {
    expect(computeResult(state([player('a')]), 'a')).toBeNull()
    expect(computeResult(state([player('a', false)]), 'a').reason).toBe('eliminated')
  })
})

describe('playerStats', () => {
  it('signale les bonus ramassés', () => {
    const stats = playerStats(player('a', true, { maxBombs: 2, bombPower: 2, speed: 3 }))
    expect(stats.find((s) => s.id === 'maxBombs')).toMatchObject({ value: 2, boosted: true })
    expect(stats.find((s) => s.id === 'bombPower').boosted).toBe(false)
  })
})

describe('format', () => {
  it('formate le chronomètre', () => {
    expect(formatTimer(180)).toBe('3:00')
    expect(formatTimer(65)).toBe('1:05')
    expect(formatTimer(-3)).toBe('0:00')
  })

  it('formate une durée de partie', () => {
    expect(formatDuration(42)).toBe('42 s')
    expect(formatDuration(125)).toBe('2 min 05 s')
  })

  it('valide les pseudos', () => {
    expect(isValidPseudo('Bombix_42')).toBe(true)
    expect(isValidPseudo('Éloïse')).toBe(true)
    expect(isValidPseudo('a')).toBe(false)
    expect(isValidPseudo('pas d espace')).toBe(false)
    expect(isValidPseudo('<script>')).toBe(false)
  })

  it('génère et normalise les codes de salon', () => {
    expect(generateRoomCode()).toMatch(/^[A-Z2-9]{5}$/)
    expect(normalizeRoomCode(' k7q xm ')).toBe('K7QXM')
  })
})
