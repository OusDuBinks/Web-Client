<script setup>
import { computed } from 'vue'
import { playerColor } from '@/utils/colors'
import { formatTimer } from '@/utils/format'
import { playerStats } from '@/utils/hud'

const props = defineProps({
  state: { type: Object, default: null },
  myId: { type: String, default: null },
  roomId: { type: String, required: true },
})

defineEmits(['quit'])

// Prépare la liste des joueurs avec leur couleur et leurs bonus
const players = computed(() =>
  Object.values(props.state?.players ?? {}).map((p, index) => ({
    ...p,
    hex: playerColor(p, index),
    stats: playerStats(p),
    isMe: p.id === props.myId,
  })),
)

// Passe le chronomètre en alerte sous les 30 secondes
const timer = computed(() => props.state?.timer ?? 0)
const urgent = computed(() => timer.value > 0 && timer.value <= 30)
const aliveCount = computed(() => players.value.filter((p) => p.isAlive).length)
</script>

<template>
  <header class="hud" aria-label="Informations de la partie">
    <!-- Barre supérieure : chrono, numéro de salon et bouton quitter -->
    <div class="hud-bar">
      <div class="timer" :class="{ urgent }">
        <span aria-hidden="true">⏱</span>
        <span class="visually-hidden">Temps restant :</span>
        <span class="timer-value">{{ formatTimer(timer) }}</span>
      </div>

      <p class="room">
        Salon <strong>{{ roomId }}</strong>
        <span class="sep" aria-hidden="true">·</span>
        <span>{{ aliveCount }} / {{ players.length }} en vie</span>
      </p>

      <button type="button" class="btn btn-danger btn-sm" @click="$emit('quit')">Quitter</button>
    </div>

    <!-- Cartes des joueurs présents dans la partie -->
    <ul class="players" aria-label="Joueurs">
      <li
        v-for="p in players"
        :key="p.id"
        class="player"
        :class="{ dead: !p.isAlive, me: p.isMe }"
        :style="{ '--player-color': p.hex }"
      >
        <span class="player-head">
          <span class="color-dot" aria-hidden="true"></span>
          <span class="name">{{ p.pseudo }}</span>
          <small v-if="p.isMe" class="you">vous</small>
          <span class="life">
            <span aria-hidden="true">{{ p.isAlive ? '❤️' : '💀' }}</span>
            <span class="visually-hidden">{{ p.isAlive ? 'en vie' : 'éliminé' }}</span>
          </span>
        </span>
        <ul class="stats">
          <li v-for="s in p.stats" :key="s.id" :class="{ boosted: s.boosted }" :title="s.label">
            <span aria-hidden="true">{{ s.icon }}</span>
            <span class="visually-hidden">{{ s.label }} :</span>
            {{ s.value }}
          </li>
        </ul>
      </li>
    </ul>
  </header>
</template>

<style scoped>
.hud {
  display: grid;
  gap: 0.75rem;
}

.hud-bar {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.6rem 1rem;
  border-radius: var(--radius);
  background: var(--surface);
  border: 1px solid var(--border);
}

.timer {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-family: var(--font-mono);
  font-size: 1.6rem;
  font-weight: 700;
}

.timer.urgent {
  color: var(--danger);
  animation: pulse 1s ease-in-out infinite;
}

@keyframes pulse {
  50% {
    opacity: 0.55;
  }
}

.room {
  flex: 1;
  margin: 0;
  color: var(--muted);
}

.room strong {
  color: var(--accent-2);
  font-family: var(--font-mono);
}

.sep {
  margin-inline: 0.4rem;
}

.players {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 0.6rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.player {
  display: grid;
  gap: 0.4rem;
  padding: 0.6rem 0.8rem;
  border-radius: var(--radius-sm);
  background: var(--surface);
  border: 1px solid var(--border);
  border-left: 5px solid var(--player-color);
  transition: opacity 0.3s;
}

.player.me {
  box-shadow: 0 0 0 2px rgb(255 138 31 / 0.5);
}

.player.dead {
  opacity: 0.45;
}

.player.dead .name {
  text-decoration: line-through;
}

.player-head {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  min-width: 0;
}

.player-head .color-dot {
  background: var(--player-color);
}

.name {
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.you {
  padding: 0 0.4rem;
  border-radius: 999px;
  background: var(--accent);
  color: #1d1205;
  font-weight: 700;
  font-size: 0.7rem;
  text-transform: uppercase;
}

.life {
  margin-left: auto;
}

.stats {
  display: flex;
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-family: var(--font-mono);
  font-size: 0.9rem;
  color: var(--muted);
}

.stats .boosted {
  color: var(--accent-2);
  font-weight: 700;
}

@media (max-width: 560px) {
  .hud-bar {
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .room {
    order: 3;
    flex-basis: 100%;
    font-size: 0.9rem;
  }

  .timer {
    font-size: 1.3rem;
    margin-right: auto;
  }

  .players {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>