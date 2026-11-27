<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import ProfileForm from '@/components/ProfileForm.vue'
import { enterRoom, joinRoom, leaveRoom, saveProfile, session, startGame } from '@/stores/session'
import { colorHex, PLAYER_COLORS } from '@/utils/colors'
import { isValidPseudo } from '@/utils/format'
import { playGameStartSound, playReadySound } from '@/utils/sound'

const props = defineProps({
  roomId: { type: String, required: true },
})

const router = useRouter()

// Affiche le formulaire si le joueur arrive directement via un lien sans profil
const editing = ref(!isValidPseudo(session.pseudo))
const pseudo = ref(session.pseudo)
const color = ref(session.color)
const showErrors = ref(false)
const copied = ref(false)
const linkInput = ref(null)
const isCurrentRoom = computed(() => session.roomId === props.roomId)

const inviteLink = computed(
  () => `${window.location.origin}${router.resolve({ name: 'lobby', params: { roomId: props.roomId } }).href}`,
)
const colorLabel = computed(() => PLAYER_COLORS.find((c) => c.id === session.color)?.label ?? '')
const gameInProgress = computed(() => isCurrentRoom.value && session.joined && session.gameState)

// Vérifie si le joueur local est l'hôte désigné par le serveur
const isHost = computed(
  () => isCurrentRoom.value && Boolean(session.myId && session.hostId === session.myId),
)
const canStart = computed(
  () => isCurrentRoom.value && isHost.value && session.playerCount >= 2 && !session.connectionError,
)

onMounted(() => enterRoom(props.roomId))
watch(
  () => props.roomId,
  (id) => enterRoom(id),
)
watch(
  () => session.roomError,
  (message) => {
    if (message && session.roomId && session.roomId !== props.roomId) {
      router.replace({ name: 'lobby', params: { roomId: session.roomId } })
    }
  },
)

// Redirige automatiquement tous les joueurs vers l'arène dès que l'hôte lance la partie
watch(
  () => session.gameState,
  (state, previous) => {
    if (state && !previous && session.joined && session.roomId === props.roomId) {
      playGameStartSound()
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
  enterRoom(props.roomId)
  return true
}

function editProfile() {
  pseudo.value = session.pseudo
  color.value = session.color
  editing.value = true
}

// Valide le profil, joue le son Prêt puis signale au serveur que le joueur est prêt
function ready() {
  if (editing.value && !confirmProfile()) return
  playReadySound()
  joinRoom()
}

// Déclenche le lancement de la partie (action réservée à l'hôte)
function launchGame() {
  if (!canStart.value) return
  startGame()
}

function leave() {
  leaveRoom()
  router.push({ name: 'home' })
}

// Copie le lien d'invitation dans le presse-papiers
async function copyLink() {
  try {
    await navigator.clipboard.writeText(inviteLink.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch {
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

    <p v-if="session.roomError" class="notice notice-danger" role="alert">
      {{ session.roomError }}
    </p>

    <div class="grid">
      <!-- Carte du joueur local, bouton Prêt et bouton Lancer (pour l'hôte) -->
      <section class="card stack" aria-labelledby="me-title">
        <div class="card-head">
          <h2 id="me-title">Votre joueur</h2>
          <span v-if="isHost" class="badge host-badge">👑 Hôte</span>
        </div>

        <template v-if="editing && (!session.roomId || isCurrentRoom)">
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

        <div v-else-if="isCurrentRoom" class="me">
          <span class="avatar" :style="{ background: colorHex(session.color) }" aria-hidden="true">💣</span>
          <div>
            <strong class="me-name">{{ session.pseudo }}</strong>
            <span class="muted">Couleur : {{ colorLabel }}</span>
          </div>
          <button v-if="!session.joined" type="button" class="btn btn-secondary btn-sm" @click="editProfile">
            Modifier
          </button>
        </div>

        <p v-if="!isCurrentRoom" class="waiting" role="status">Connexion au salon…</p>

        <!-- Étape 1 : le joueur confirme qu'il est prêt -->
        <button
          v-if="isCurrentRoom && !session.joined"
          type="button"
          class="btn btn-primary btn-block ready"
          :disabled="Boolean(session.connectionError)"
          @click="ready"
        >
          ✅ Je suis prêt
        </button>

        <!-- Étape 2 : une fois prêt, l'hôte peut lancer la partie, les autres patientent -->
        <div v-else-if="isCurrentRoom && session.joined" class="ready-actions">
          <RouterLink
            v-if="gameInProgress"
            :to="{ name: 'game', params: { roomId } }"
            class="btn btn-primary btn-block"
          >
            Retourner à la partie
          </RouterLink>

          <template v-else-if="isHost">
            <p class="waiting" role="status">✅ Vous êtes prêt (Hôte du salon)</p>
            <button
              type="button"
              class="btn btn-primary btn-block ready"
              :disabled="!canStart"
              @click="launchGame"
            >
              🚀 Lancer la partie
            </button>
            <p v-if="session.playerCount < 2" class="muted hint">
              En attente d'au moins un autre joueur prêt ({{ session.playerCount }} / 2 minimum)…
            </p>
          </template>

          <p v-else class="waiting" role="status">
            <span class="spinner" aria-hidden="true"></span>
            Prêt ! En attente que l'hôte lance la partie…
          </p>
        </div>
      </section>

      <!-- Carte d'invitation, liste des joueurs et journal d'activité du salon -->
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

        <div class="players-box">
          <div class="players-count">
            <span class="label">Joueurs dans le salon</span>
            <span class="count">{{ isCurrentRoom ? session.memberCount : '—' }} / 4</span>
          </div>

          <!-- Liste de tous les joueurs présents dans le salon (prêts ou en attente) -->
          <ul
            v-if="isCurrentRoom && session.players.length"
            class="ready-list"
            aria-label="Joueurs dans le salon"
          >
            <li v-for="p in session.players" :key="p.id">
              <span class="color-dot" :style="{ background: colorHex(p.color) }" aria-hidden="true"></span>
              <span>{{ p.pseudo }}</span>
              <span v-if="p.id === session.hostId" class="badge host-badge">👑 Hôte</span>
              <span class="badge" :class="p.ready ? 'ready-badge' : 'pending-badge'">
                {{ p.ready ? '✅ Prêt' : '⏳ En attente' }}
              </span>
            </li>
          </ul>
        </div>

        <div class="activity-box">
          <h3 class="label">Activité du salon</h3>
          <ul v-if="isCurrentRoom" class="logs" aria-live="polite">
            <li v-for="log in session.logs" :key="log.id">
              <time class="muted">{{ log.at.toLocaleTimeString('fr-FR') }}</time> {{ log.text }}
            </li>
            <li v-if="!session.logs.length" class="muted">Connexion au serveur…</li>
          </ul>
          <p v-else class="muted">Connexion au salon…</p>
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

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.5rem;
}

.card-head h2 {
  margin: 0;
}

.ready-badge {
  border-color: var(--success);
  color: var(--success);
  margin-left: auto;
}

.pending-badge {
  border-color: var(--muted);
  color: var(--muted);
  margin-left: auto;
}

.host-badge {
  border-color: var(--accent-2);
  color: var(--accent-2);
}

.me {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.35rem 0;
}

.me > div {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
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

.ready-actions {
  display: grid;
  gap: 1rem;
  margin-top: 1.25rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--border);
}

.ready {
  font-size: 1.1rem;
}

.hint {
  margin: 0;
  font-size: 0.9rem;
  text-align: center;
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

.players-box {
  display: grid;
  gap: 0.5rem;
  margin-top: 1.25rem;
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

.ready-list {
  display: grid;
  gap: 0.45rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ready-list li {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.55rem 0.85rem;
  border-radius: var(--radius-sm);
  background: var(--surface-2);
  font-weight: 600;
}

.activity-box {
  margin-top: 1.25rem;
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