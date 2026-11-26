// Couleurs proposées dans le salon d'attente (UI-02).
// L'identifiant est envoyé au serveur avec joinRoom ; le hex sert au HUD et au rendu.
export const PLAYER_COLORS = [
  { id: 'white', label: 'Blanc', hex: '#f5f5f5' },
  { id: 'red', label: 'Rouge', hex: '#ff5a4f' },
  { id: 'blue', label: 'Bleu', hex: '#3fa7ff' },
  { id: 'green', label: 'Vert', hex: '#3ddc84' },
  { id: 'yellow', label: 'Jaune', hex: '#ffd23f' },
  { id: 'purple', label: 'Violet', hex: '#b57bff' },
]

// Couleurs de secours si le serveur ne renvoie pas la couleur du joueur
const FALLBACK = ['#f5f5f5', '#ff5a4f', '#3fa7ff', '#3ddc84']

export function colorHex(colorId) {
  return PLAYER_COLORS.find((c) => c.id === colorId)?.hex ?? null
}

/** Couleur d'affichage d'un joueur : sa couleur choisie, sinon une couleur selon son ordre d'arrivée */
export function playerColor(player, index = 0) {
  return colorHex(player?.color) ?? FALLBACK[index % FALLBACK.length]
}
