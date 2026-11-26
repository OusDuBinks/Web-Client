import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import { session } from '@/stores/session'
import { normalizeRoomCode } from '@/utils/format'

// Formate le code du salon dans l'URL en majuscules
function normalizeRoomParam(to) {
  const code = normalizeRoomCode(to.params.roomId)
  if (code.length < 4) return { name: 'home' }
  if (code !== to.params.roomId) {
    return { name: to.name, params: { ...to.params, roomId: code }, query: to.query, hash: to.hash }
  }
}

// Liste des routes de l'application
export const routes = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
    meta: { title: 'Accueil' },
  },
  {
    path: '/lobby/:roomId',
    name: 'lobby',
    component: () => import('@/views/LobbyView.vue'),
    props: true,
    beforeEnter: normalizeRoomParam,
    meta: { title: "Salon d'attente" },
  },
  {
    path: '/game/:roomId',
    name: 'game',
    component: () => import('@/views/GameView.vue'),
    props: true,
    // Redirige vers le salon si le joueur n'a pas encore cliqué sur Prêt
    beforeEnter: (to) => {
      if (session.roomId !== to.params.roomId || !session.joined) {
        return { name: 'lobby', params: { roomId: to.params.roomId } }
      }
    },
    meta: { title: 'Partie', wide: true },
  },
  {
    path: '/scoreboard',
    name: 'scoreboard',
    component: () => import('@/views/ScoreboardView.vue'),
    meta: { title: 'Tableau des scores' },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFoundView.vue'),
    meta: { title: 'Page introuvable' },
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

// Met à jour le titre de l'onglet du navigateur à chaque changement de page
router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · Bomberman` : 'Bomberman'
})

export default router