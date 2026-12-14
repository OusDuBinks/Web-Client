<script setup>
import { ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import ProfileForm from '@/components/ProfileForm.vue'
import PixelTrophy from '@/components/pixel/PixelTrophy.vue'
import { createRoom, saveProfile, session } from '@/stores/session'
import { generateRoomCode, isValidPseudo, normalizeRoomCode } from '@/utils/format'

const router = useRouter()

const pseudo = ref(session.pseudo)
const color = ref(session.color)
const roomCode = ref('')
const showErrors = ref(false)
const codeError = ref('')

// Vérifie la validité du pseudo et l'enregistre avant d'entrer dans un salon
function validateProfile() {
  showErrors.value = true
  if (!isValidPseudo(pseudo.value)) {
    document.getElementById('home-pseudo')?.focus()
    return false
  }
  saveProfile({ pseudo: pseudo.value, color: color.value })
  return true
}

// Crée un nouveau salon avec un code aléatoire et marque l'utilisateur comme créateur/hôte
function createNewRoom() {
  if (!validateProfile()) return
  const code = generateRoomCode()
  createRoom(code, (response) => {
    if (response.ok) router.push({ name: 'lobby', params: { roomId: code } })
  })
}

// Rejoint un salon existant à partir du code saisi
function joinExistingRoom() {
  codeError.value = ''
  if (!validateProfile()) return
  const code = normalizeRoomCode(roomCode.value)
  if (code.length < 4) {
    codeError.value = 'Saisissez le code du salon (4 caractères minimum).'
    return
  }
  router.push({ name: 'lobby', params: { roomId: code } })
}
</script>

<template>
  <div class="container home">
    <!-- Présentation du jeu et rappel des touches -->
    <section class="hero">
      <p class="eyebrow">Multijoueur en ligne · 2 à 4 joueurs</p>
      <h1>Posez vos bombes,<br />soyez le dernier debout.</h1>
      <p class="muted lead">
        Chaque joueur joue depuis sa propre machine. Créez un salon, partagez le code à vos amis et
        lancez la partie.
      </p>
      <ul class="rules">
        <li><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> ou <kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> pour se déplacer</li>
        <li><kbd>Espace</kbd> pour poser une bombe</li>
        <li>💣 🔥 ⚡ Ramassez les bonus cachés dans les briques</li>
      </ul>
      <RouterLink :to="{ name: 'scoreboard' }" class="btn btn-secondary"><PixelTrophy :size="20" /> Voir le classement</RouterLink>
    </section>

    <!-- Formulaire de profil et boutons de création/accès aux salons -->
    <section class="card play" aria-labelledby="play-title">
      <h2 id="play-title">Jouer</h2>

      <ProfileForm
        v-model:pseudo="pseudo"
        v-model:color="color"
        :show-errors="showErrors"
        id-prefix="home"
      />

      <div class="actions">
        <button type="button" class="btn btn-primary btn-block" @click="createNewRoom">
          Créer un salon
        </button>
        <p v-if="session.roomError" class="error-text" role="alert">{{ session.roomError }}</p>

        <div class="separator" aria-hidden="true"><span>ou</span></div>

        <form class="join" @submit.prevent="joinExistingRoom">
          <div class="field">
            <label for="room-code">Code d'un salon existant</label>
            <div class="join-row">
              <input
                id="room-code"
                v-model="roomCode"
                class="input code-input"
                type="text"
                maxlength="12"
                autocomplete="off"
                placeholder="ex. K7QXM"
                :aria-invalid="Boolean(codeError)"
                :aria-describedby="codeError ? 'room-code-error' : undefined"
              />
              <button type="submit" class="btn btn-secondary">Rejoindre</button>
            </div>
            <p v-if="codeError" id="room-code-error" class="error-text">{{ codeError }}</p>
          </div>
        </form>
      </div>
    </section>
  </div>
</template>

<style scoped>
.home {
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  gap: clamp(1.5rem, 5vw, 4rem);
  align-items: center;
  padding-block: 1rem;
}

.eyebrow {
  margin-bottom: 0.75rem;
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.lead {
  max-width: 42ch;
  font-size: 1.05rem;
}

/* Règles du jeu sur des lignes grises, comme le tableau des scores */
.rules {
  display: grid;
  gap: 0.4rem;
  margin: 1.5rem 0;
  padding: 0;
  list-style: none;
}

.rules li {
  padding: 0.5rem 0.8rem;
  border-radius: var(--radius-sm);
  background: rgb(255 255 255 / 0.6);
  font-size: 0.9rem;
}

kbd {
  display: inline-block;
  min-width: 1.7em;
  margin-right: 0.2em;
  padding: 0 0.35em;
  border: 2px solid var(--ink);
  background: var(--surface);
  font-family: var(--font-mono);
  font-size: 0.85em;
  font-weight: 700;
  text-align: center;
}

.play h2 {
  margin-bottom: 1.25rem;
}

.actions {
  display: grid;
  gap: 1rem;
  margin-top: 1.5rem;
}

.separator {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  color: var(--muted);
  font-size: 0.75rem;
  font-weight: 800;
  text-transform: uppercase;
}

.separator::before,
.separator::after {
  content: '';
  flex: 1;
  height: 3px;
  background: var(--surface-2);
}

.join-row {
  display: flex;
  gap: 0.5rem;
}

.code-input {
  font-family: var(--font-mono);
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

@media (max-width: 820px) {
  .home {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 420px) {
  .join-row {
    flex-direction: column;
  }
}
</style>
