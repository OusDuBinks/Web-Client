import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '../App.vue'
import { routes } from '../router'

async function mountAt(path) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(path)
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [router] } })
  return { wrapper, router }
}

describe('App (UI-01)', () => {
  it('affiche la navigation et la page d’accueil', async () => {
    const { wrapper } = await mountAt('/')
    expect(wrapper.text()).toContain('Bomberman')
    expect(wrapper.text()).toContain('Scores')
    expect(wrapper.text()).toContain('Créer un salon')
  })

  it('refuse l’accès au jeu sans être passé par le salon', async () => {
    const { router } = await mountAt('/game/ABCD')
    expect(router.currentRoute.value.name).toBe('lobby')
  })

  it('met le code du salon en majuscules dans l’URL', async () => {
    const { router } = await mountAt('/lobby/abcd')
    expect(router.currentRoute.value.params.roomId).toBe('ABCD')
  })

  it('redirige vers l’accueil si le code de salon est trop court', async () => {
    const { router } = await mountAt('/lobby/ab')
    expect(router.currentRoute.value.name).toBe('home')
  })
})
