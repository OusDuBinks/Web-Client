// Génère une date passée de quelques minutes pour l'historique fictif
const minutesAgo = (m) => new Date(Date.now() - m * 60_000).toISOString()

// Joueurs fictifs pour le mode démonstration
export const DEMO_PLAYERS = [
  { pseudo: 'Bombix', stats: { wins: 14, gamesPlayed: 22, kills: 31, bombsPlaced: 412 } },
  { pseudo: 'Flamèche', stats: { wins: 11, gamesPlayed: 15, kills: 24, bombsPlaced: 288 } },
  { pseudo: 'Kaboom_42', stats: { wins: 11, gamesPlayed: 25, kills: 27, bombsPlaced: 501 } },
  { pseudo: 'Éloïse', stats: { wins: 7, gamesPlayed: 18, kills: 15, bombsPlaced: 236 } },
  { pseudo: 'TNTony', stats: { wins: 5, gamesPlayed: 20, kills: 19, bombsPlaced: 377 } },
  { pseudo: 'Mèche-courte', stats: { wins: 3, gamesPlayed: 9, kills: 6, bombsPlaced: 120 } },
  { pseudo: 'Pixel', stats: { wins: 1, gamesPlayed: 6, kills: 2, bombsPlaced: 58 } },
  { pseudo: 'Novice', stats: { wins: 0, gamesPlayed: 3, kills: 0, bombsPlaced: 21 } },
]

// Parties fictives pour le mode démonstration
export const DEMO_GAMES = [
  { date: minutesAgo(12), duration: 134, players: ['Bombix', 'Flamèche', 'Pixel'], winner: 'Bombix' },
  { date: minutesAgo(40), duration: 180, players: ['Kaboom_42', 'Éloïse'], winner: null },
  { date: minutesAgo(95), duration: 97, players: ['TNTony', 'Bombix', 'Kaboom_42', 'Novice'], winner: 'Kaboom_42' },
  { date: minutesAgo(300), duration: 151, players: ['Flamèche', 'Mèche-courte'], winner: 'Flamèche' },
]