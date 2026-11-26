import { describe, it, expect } from 'vitest'
import {
  extractList,
  filterByPseudo,
  filterGamesByPseudo,
  normalizeGame,
  normalizePlayer,
  rankPlayers,
  sortPlayers,
} from '../utils/scoreboard'

const raw = [
  { pseudo: 'Alice', stats: { wins: 5, gamesPlayed: 10, kills: 8, bombsPlaced: 100 } },
  { pseudo: 'Bob', wins: 5, gamesPlayed: 5, kills: 2, bombsPlaced: 40 },
  { pseudo: 'Éloïse', stats: { wins: 9, gamesPlayed: 12, kills: 1, bombsPlaced: 80 } },
  { pseudo: 'Zoé', stats: { wins: 0, gamesPlayed: 0 } },
]

describe('normalizePlayer', () => {
  it('lit les stats à la racine ou dans `stats`', () => {
    expect(normalizePlayer(raw[0]).wins).toBe(5)
    expect(normalizePlayer(raw[1]).wins).toBe(5)
  })

  it('calcule le pourcentage de victoires sans division par zéro', () => {
    expect(normalizePlayer(raw[0]).winRate).toBe(0.5)
    expect(normalizePlayer(raw[3]).winRate).toBe(0)
  })
})

describe('rankPlayers', () => {
  const ranked = rankPlayers(raw.map(normalizePlayer))

  it('classe par victoires puis par % de victoires', () => {
    expect(ranked.map((p) => p.pseudo)).toEqual(['Éloïse', 'Bob', 'Alice', 'Zoé'])
    expect(ranked.map((p) => p.rank)).toEqual([1, 2, 3, 4])
  })

  it('donne le même rang à deux joueurs à égalité parfaite', () => {
    const tied = rankPlayers([
      normalizePlayer({ pseudo: 'A', wins: 2, gamesPlayed: 4 }),
      normalizePlayer({ pseudo: 'B', wins: 2, gamesPlayed: 4 }),
      normalizePlayer({ pseudo: 'C', wins: 1, gamesPlayed: 4 }),
    ])
    expect(tied.map((p) => p.rank)).toEqual([1, 1, 3])
  })
})

describe('sortPlayers', () => {
  const ranked = rankPlayers(raw.map(normalizePlayer))

  it('trie une colonne numérique dans les deux sens', () => {
    expect(sortPlayers(ranked, 'bombsPlaced', 'desc')[0].pseudo).toBe('Alice')
    expect(sortPlayers(ranked, 'bombsPlaced', 'asc')[0].pseudo).toBe('Zoé')
  })

  it('trie les pseudos par ordre alphabétique français', () => {
    expect(sortPlayers(ranked, 'pseudo', 'asc').map((p) => p.pseudo)).toEqual(['Alice', 'Bob', 'Éloïse', 'Zoé'])
  })

  it('ne modifie pas le tableau d’origine', () => {
    const copy = [...ranked]
    sortPlayers(ranked, 'kills', 'desc')
    expect(ranked).toEqual(copy)
  })
})

describe('recherche par pseudo', () => {
  const players = raw.map(normalizePlayer)

  it('ignore la casse et les accents', () => {
    expect(filterByPseudo(players, 'eloi').map((p) => p.pseudo)).toEqual(['Éloïse'])
    expect(filterByPseudo(players, 'ZOE')).toHaveLength(1)
  })

  it('renvoie tout quand la recherche est vide', () => {
    expect(filterByPseudo(players, '  ')).toHaveLength(4)
  })

  it('filtre l’historique sur les participants', () => {
    const games = [normalizeGame({ players: ['Alice', 'Bob'] }), normalizeGame({ players: [{ pseudo: 'Zoé' }] })]
    expect(filterGamesByPseudo(games, 'zoe')).toHaveLength(1)
  })
})

describe('normalizeGame', () => {
  it('accepte une date invalide sans planter', () => {
    expect(normalizeGame({ date: 'pas une date' }).date).toBeNull()
    expect(normalizeGame({ winner: { pseudo: 'Bob' } }).winner).toBe('Bob')
  })
})

describe('extractList', () => {
  it('accepte un tableau ou une réponse enveloppée', () => {
    expect(extractList([1, 2])).toEqual([1, 2])
    expect(extractList({ data: [1] })).toEqual([1])
    expect(extractList({ players: [1] })).toEqual([1])
    expect(extractList(null)).toEqual([])
  })
})
