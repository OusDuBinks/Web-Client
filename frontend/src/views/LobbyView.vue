<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import ProfileForm from '@/components/ProfileForm.vue'
import { enterRoom, joinRoom, leaveRoom, saveProfile, session } from '@/stores/session'
import { colorHex, PLAYER_COLORS } from '@/utils/colors'
import { isValidPseudo } from '@/utils/format'

const props = defineProps({
  roomId: { type: String, required: true },
})

const router = useRouter()

// Si l'on arrive par un lien d'invitation sans profil, on affiche directement le formulaire
const editing = ref(!isValidPseudo(session.pseudo))
const pseudo = ref(session.pseudo)
const color = ref(session.color)
const showErrors = ref(false)
const copied = ref(false)
const linkInput = ref(null)

const inviteLink = computed(
  () => `${window.location.origin}${router.resolve({ name: 'lobby', params: { roomId: props.roomId } }).href}`,
)
const colorLabel = computed(() => PLAYER_COLORS.find((c) => c.id === session.color)?.label ?? '')
const gameInProgress = computed(() => session.joined && session.gameState)

onMounted(() => enterRoom(props.roomId))
watch(
  () => props.roomId,
  (id) => enterRoom(id),
)

// Dès que le serveur envoie l'état de la partie (gameReady ou premier gameStateUpdate), on passe au jeu
watch(
  () => session.gameState,
  (state, previous) => {
    if (state && !previous && session.joined && session.roomId === props.roomId) {
      router.push({ name: 'game', params: { roomId: props.roomId } })
    }
  },
)

function confirmProfile() {
  showErrors.value = true
  if (!isValidPseudo(pseudo.value)) return false
  saveProfile({ pseudo: pseudo.value, color: color.value })
  editing.value = false
  showErrors.value = false
  return true
}

function editProfile() {
  pseudo.value = session.pseudo
  color.value = session.color
  editing.value = true
}

function ready() {
  if (editing.value && !confirmProfile()) return
  joinRoom()
}

function leave() {
  leaveRoom()
  router.push({ name: 'home' })
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(inviteLink.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch {
    // Presse-papiers refusé (http, ancien navigateur) : on sélectionne le lien pour copie manuelle
    linkInput.value?.select()
  }
}
</script>

<template>
  <div class="container lobby">
    <header class="lobby-header">
      <div>
        <p class="eyebrow">Salon d'attente</p>
        <h1>
          Salon <span class="code">{{ roomId }}</span>
        </h1>
      </div>
      <button type="button" class="btn btn-danger" @click="leave">Quitter le salon</button>
    </header>

    <p v-if="session.connectionError" class="notice notice-danger" role="alert">
      {{ session.connectionError }}
    </p>

    <div class="grid">
      <section class="card stack" aria-labelledby="me-title">
        <h2 id="me-title">Votre joueur</h2>

        <template v-if="editing">
          <ProfileForm
            v-model:pseudo="pseudo"
            v-model:color="color"
            :show-errors="showErrors"
            id-prefix="lobby"
          />
          <button v-if="isValidPseudo(session.pseudo)" type="button" class="btn btn-secondary" @click="confirmProfile">
            Valider le profil
          </button>
        </template>

        <div v-else class="me">
          <span class="avatar" :style="{ background: colorHex(session.color) }" aria-hidden="true">💣</span>
          <div>
            <strong class="me-name">{{ session.pseudo }}</strong>
            <span class="muted">Couleur : {{ colorLabel }}</span>
          </div>
          <button v-if="!session.joined" type="button" class="btn btn-secondary btn-sm" @click="editProfile">
            Modifier
          </button>
        </div>

        <button
          v-if="!session.joined"
          type="button"
          class="btn btn-primary btn-block ready"
          :disabled="Boolean(session.connectionError)"
          @click="ready"
        >
          ✅ Je suis prêt
        </button>
        <template v-else>
          <p class="waiting" role="status">
            <span class="spinner" aria-hidden="true"></span>
            Prêt ! En attente du lancement de la partie…
          </p>
          <RouterLink
            v-if="gameInProgress"
            :to="{ name: 'game', params: { roomId } }"
            class="btn btn-primary btn-block"
          >
            Retourner à la partie
          </RouterLink>
        </template>
      </section>

      <section class="card stack" aria-labelledby="invite-title">
        <h2 id="invite-title">Inviter des joueurs</h2>
        <p class="muted">Partagez ce lien (ou le code <strong>{{ roomId }}</strong>) avec vos amis.</p>
        <div class="invite-row">
          <label for="invite-link" class="visually-hidden">Lien d'invitation</label>
          <input id="invite-link" ref="linkInput" class="input" type="text" readonly :value="inviteLink" />
          <button type="button" class="btn btn-secondary" @click="copyLink">
            {{ copied ? 'Copié ✓' : 'Copier' }}
          </button>
        </div>

        <div class="players-count">
          <span class="label">Joueurs dans la partie</span>
          <span class="count">{{ session.playerCount }} / 4</span>
        </div>

        <div>
          <h3 class="label">Activité du salon</h3>
          <ul class="logs" aria-live="polite">
            <li v-for="log in session.logs" :key="log.id">
              <time class="muted">{{ log.at.toLocaleTimeString('fr-FR') }}</time> {{ log.text }}
            </li>
            <li v-if="!session.logs.length" class="muted">Connexion au serveur…</li>
          </ul>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.lobby-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1.5rem;
}

.eyebrow {
  margin-bottom: 0.25rem;
  color: var(--accent);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-size: 0.8rem;
}

.code {
  font-family: var(--font-mono);
  color: var(--accent-2);
  letter-spacing: 0.1em;
}

.notice {
  margin-bottom: 1.5rem;
}

.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.5rem;
  align-items: start;
}

.me {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.me > div {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.me-name {
  font-size: 1.2rem;
  overflow-wrap: anywhere;
}

.avatar {
  display: grid;
  place-items: center;
  flex: none;
  width: 3.25rem;
  height: 3.25rem;
  border-radius: 50%;
  border: 3px solid rgb(0 0 0 / 0.35);
  font-size: 1.5rem;
}

.ready {
  font-size: 1.1rem;
}

.waiting {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0;
  color: var(--success);
  font-weight: 600;
}

.spinner {
  width: 1rem;
  height: 1rem;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.invite-row {
  display: flex;
  gap: 0.5rem;
}

.invite-row .input {
  min-width: 0;
  font-family: var(--font-mono);
  font-size: 0.85rem;
}

.players-count {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem 1rem;
  border-radius: var(--radius-sm);
  background: var(--surface-2);
}

.count {
  font-family: var(--font-mono);
  font-size: 1.3rem;
  font-weight: 700;
  color: var(--accent-2);
}

.logs {
  max-height: 220px;
  overflow-y: auto;
  margin: 0.5rem 0 0;
  padding: 0;
  list-style: none;
  font-size: 0.9rem;
}

.logs li {
  padding: 0.35rem 0;
  border-bottom: 1px solid var(--border);
}

.logs time {
  font-family: var(--font-mono);
  font-size: 0.8rem;
  margin-right: 0.4rem;
}

@media (max-width: 760px) {
  .grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 420px) {
  .invite-row {
    flex-direction: column;
  }
}
</style>
