// Liste des couleurs disponibles pour personnaliser son personnage
export const PLAYER_COLORS = [
  { id: 'white', label: 'Blanc', hex: '#f5f5f5' },
  { id: 'red', label: 'Rouge', hex: '#ff5a4f' },
  { id: 'blue', label: 'Bleu', hex: '#3fa7ff' },
  { id: 'green', label: 'Vert', hex: '#3ddc84' },
  { id: 'yellow', label: 'Jaune', hex: '#ffd23f' },
  { id: 'purple', label: 'Violet', hex: '#b57bff' },
]

const FALLBACK = ['#f5f5f5', '#ff5a4f', '#3fa7ff', '#3ddc84']

// Retourne le code hexadécimal correspondant à un identifiant de couleur
export function colorHex(colorId) {
  return PLAYER_COLORS.find((c) => c.id === colorId)?.hex ?? null
}

// Retourne la couleur d'un joueur ou une couleur par défaut selon son index
export function playerColor(player, index = 0) {
  return colorHex(player?.color) ?? FALLBACK[index % FALLBACK.length]
}