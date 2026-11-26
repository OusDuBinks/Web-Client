import { io } from 'socket.io-client'

// URL du serveur Node.js (Rôle 1), configurable via frontend/.env
export const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000'

// Une seule connexion Socket.IO partagée par toutes les vues.
// autoConnect: false -> on ne se connecte qu'en entrant dans un salon,
// pour ne pas créer de joueur fantôme côté serveur sur l'accueil ou le scoreboard.
export const socket = io(BACKEND_URL, { autoConnect: false })
