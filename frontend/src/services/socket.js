import { io } from 'socket.io-client'

// Adresse du serveur backend (localhost par défaut)
export const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000'

// Instance Socket.IO unique (connexion déclenchée uniquement à l'entrée dans un salon)
export const socket = io(BACKEND_URL, { autoConnect: false })