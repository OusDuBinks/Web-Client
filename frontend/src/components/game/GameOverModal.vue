<script setup>
import { computed, onMounted, ref } from 'vue'
import { playerColor } from '@/utils/colors'
import PixelTrophy from '@/components/pixel/PixelTrophy.vue'

const props = defineProps({
  result: { type: Object, required: true },
  myId: { type: String, default: null },
  replayWaiting: { type: Boolean, default: false },
  replayMessage: { type: String, default: '' },
})

defineEmits(['replay', 'new-room', 'scoreboard', 'home'])

const primaryButton = ref(null)

// Détermine le titre et le message selon l'issue du match
const headline = computed(() => {
  const { reason, winner, iWon } = props.result
  if (iWon) return { icon: '🏆', title: 'Victoire !', text: 'Vous êtes le dernier bomber debout.' }
  if (reason === 'draw') return { icon: '🤝', title: 'Égalité !', text: 'Tous les joueurs ont été éliminés.' }
  if (reason === 'eliminated') return { icon: '💥', title: 'Game Over', text: 'Vous avez été éliminé.' }
  if (reason === 'time-up' && !winner) return { icon: '⏱', title: 'Temps écoulé', text: 'Aucun vainqueur.' }
  return { icon: '💥', title: 'Game Over', text: `${winner.pseudo} remporte la partie.` }
})

// Ajoute le rang et la couleur à chaque joueur du classement
const ranking = computed(() =>
  props.result.ranking.map((p, index) => ({ ...p, hex: playerColor(p, index), place: index + 1 })),
)

// Place le focus sur le bouton principal à l'ouverture
onMounted(() => primaryButton.value?.focus())
</script>

<template>
  <div class="backdrop">
    <div class="modal pixel-frame" role="dialog" aria-modal="true" aria-labelledby="gameover-title" aria-describedby="gameover-text">
      <!-- Victoire : coupe d'or pixel ; sinon simple icône -->
      <PixelTrophy v-if="result.iWon" :size="72" class="icon" />
      <p v-else class="icon" aria-hidden="true">{{ headline.icon }}</p>
      <h2 id="gameover-title">{{ headline.title }}</h2>
      <p id="gameover-text" class="muted">{{ headline.text }}</p>

      <!-- Liste ordonnée des joueurs de la manche -->
      <ol class="ranking" aria-label="Classement de la partie">
        <li v-for="p in ranking" :key="p.id" :class="{ me: p.id === myId }">
          <span class="place">{{ p.place }}</span>
          <span class="color-dot" :style="{ background: p.hex }" aria-hidden="true"></span>
          <span class="name">{{ p.pseudo }}</span>
          <span class="state">{{ p.isAlive ? 'Survivant' : 'Éliminé' }}</span>
        </li>
      </ol>

      <!-- Boutons de navigation post-partie -->
      <div class="actions">
        <button
          ref="primaryButton"
          type="button"
          class="btn btn-primary"
          :disabled="replayWaiting"
          @click="$emit('replay')"
        >
          {{ replayWaiting ? 'En attente de l’hôte…' : '🔄 Rejouer' }}
        </button>
        <button type="button" class="btn btn-secondary" @click="$emit('new-room')">
          Nouveau salon
        </button>
        <button type="button" class="btn btn-secondary" @click="$emit('scoreboard')">Voir les scores</button>
        <button type="button" class="btn btn-secondary" @click="$emit('home')">Accueil</button>
      </div>
      <p v-if="replayMessage" class="muted" role="status">{{ replayMessage }}</p>
    </div>
  </div>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgb(17 17 17 / 0.55);
}

/* Fenêtre à contour pixel (mêmes coins en escalier que les panneaux) */
.modal {
  width: min(460px, 100% - 1rem);
  max-height: calc(100vh - 2rem);
  overflow-y: auto;
  padding: 1.75rem 1.5rem 1.5rem;
  text-align: center;
}

.icon {
  display: block;
  margin: 0 auto 0.75rem;
  font-size: 3rem;
  line-height: 1;
}

h2 {
  margin-bottom: 0.25rem;
  font-size: 1.5rem;
}

#gameover-text {
  margin: 0;
}

.ranking {
  display: grid;
  gap: 0.4rem;
  margin: 1.25rem 0 1.5rem;
  padding: 0;
  list-style: none;
  text-align: left;
}

.ranking li {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.5rem 0.8rem;
  border-radius: var(--radius-sm);
  background: var(--surface-2);
}

.ranking li.me {
  background: var(--surface);
  box-shadow: inset 0 0 0 3px var(--ink);
}

.place {
  min-width: 1.6rem;
  font-weight: 800;
}

.name {
  flex: 1;
  font-weight: 800;
  text-transform: uppercase;
  overflow-wrap: anywhere;
}

.state {
  color: var(--muted);
  font-size: 0.8rem;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5rem;
}

@media (max-width: 420px) {
  .actions {
    flex-direction: column;
  }
}
</style>
