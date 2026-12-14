<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { fetchHistory, fetchTopScores } from '@/services/api'
import { DEMO_GAMES, DEMO_PLAYERS } from '@/services/demoData'
import {
  extractList,
  filterByPseudo,
  filterGamesByPseudo,
  normalizeGame,
  normalizePlayer,
  rankPlayers,
  sortPlayers,
} from '@/utils/scoreboard'
import { formatDate, formatDuration, formatPercent } from '@/utils/format'
import PixelTrophy from '@/components/pixel/PixelTrophy.vue'

const REFRESH_MS = 30_000

const columns = [
  { key: 'rank', label: 'Rang', numeric: true },
  { key: 'pseudo', label: 'Joueur' },
  { key: 'wins', label: 'Victoires', numeric: true },
  { key: 'gamesPlayed', label: 'Parties', numeric: true },
  { key: 'winRate', label: '% victoires', numeric: true },
  { key: 'kills', label: 'Éliminations', numeric: true },
  { key: 'bombsPlaced', label: 'Bombes posées', numeric: true },
]

const tab = ref('ranking')
const players = ref([])
const games = ref([])
const loading = ref(false)
const rankingError = ref('')
const historyError = ref('')
const demoMode = ref(false)
const lastUpdate = ref(null)
const query = ref('')
const sortKey = ref('rank')
const sortDir = ref('asc')

let controller = null
let refreshTimer = null

const visiblePlayers = computed(() =>
  sortPlayers(filterByPseudo(players.value, query.value), sortKey.value, sortDir.value),
)
const visibleGames = computed(() => filterGamesByPseudo(games.value, query.value))
// Trois coupes en haut du tableau, dans l'ordre visuel argent - or - bronze
const trophies = computed(() => {
  const top = players.value.filter((p) => p.wins > 0)
  return [
    { variant: 'silver', place: 2, player: top[1] },
    { variant: 'gold', place: 1, player: top[0] },
    { variant: 'bronze', place: 3, player: top[2] },
  ]
})
const sortLabel = computed(() => columns.find((c) => c.key === sortKey.value)?.label ?? '')

function errorMessage(err) {
  return err instanceof TypeError ? 'serveur injoignable' : err?.message || 'erreur inconnue'
}

// Charge le classement et l'historique depuis l'API REST
async function load() {
  controller?.abort()
  controller = new AbortController()
  loading.value = true

  const [top, history] = await Promise.allSettled([
    fetchTopScores({ signal: controller.signal }),
    fetchHistory({ signal: controller.signal }),
  ])
  if ([top, history].some((r) => r.status === 'rejected' && r.reason?.name === 'AbortError')) return

  if (top.status === 'fulfilled') {
    players.value = rankPlayers(extractList(top.value).map(normalizePlayer))
    rankingError.value = ''
    demoMode.value = false
  } else {
    rankingError.value = errorMessage(top.reason)
  }

  if (history.status === 'fulfilled') {
    games.value = extractList(history.value)
      .map(normalizeGame)
      .sort((a, b) => (b.date ?? 0) - (a.date ?? 0))
    historyError.value = ''
  } else {
    historyError.value = errorMessage(history.reason)
  }

  lastUpdate.value = new Date()
  loading.value = false
}

// Remplit le tableau avec des données fictives si le serveur est hors ligne
function showDemo() {
  players.value = rankPlayers(DEMO_PLAYERS.map(normalizePlayer))
  games.value = DEMO_GAMES.map(normalizeGame)
  rankingError.value = ''
  historyError.value = ''
  demoMode.value = true
}

// Inverse ou change la colonne de tri du tableau
function toggleSort(key) {
  if (sortKey.value === key) {
    sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortKey.value = key
    sortDir.value = key === 'rank' || key === 'pseudo' ? 'asc' : 'desc'
  }
}

function ariaSort(key) {
  if (sortKey.value !== key) return 'none'
  return sortDir.value === 'asc' ? 'ascending' : 'descending'
}

function sortIcon(key) {
  if (sortKey.value !== key) return '↕'
  return sortDir.value === 'asc' ? '▲' : '▼'
}

// Rang sur deux chiffres, comme sur un tableau d'arcade : 1 -> "01"
function formatRank(rank) {
  return String(rank).padStart(2, '0')
}

function onTabKeydown(event) {
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    tab.value = tab.value === 'ranking' ? 'history' : 'ranking'
    document.getElementById(`tab-${tab.value}`)?.focus()
  }
}

// Charge les données à l'ouverture et actualise toutes les 30 secondes
onMounted(() => {
  load()
  refreshTimer = setInterval(() => {
    if (!demoMode.value && !document.hidden) load()
  }, REFRESH_MS)
})

onBeforeUnmount(() => {
  clearInterval(refreshTimer)
  controller?.abort()
})
</script>

<template>
  <div class="container scoreboard">
    <h1 class="board-title">Classement</h1>

    <!-- Panneau à contour pixel qui contient tout le tableau des scores -->
    <div class="card board">
      <RouterLink :to="{ name: 'home' }" class="close" aria-label="Fermer et revenir à l'accueil">
        <span aria-hidden="true">✕</span>
      </RouterLink>

      <!-- Les trois premiers du classement -->
      <ol class="trophies" aria-label="Podium">
        <li v-for="t in trophies" :key="t.variant" class="trophy" :class="t.variant">
          <PixelTrophy :variant="t.variant" :size="t.variant === 'gold' ? 64 : 48" />
          <span class="trophy-name">
            <span class="visually-hidden">Place {{ t.place }} :</span>
            {{ t.player?.pseudo ?? '—' }}
          </span>
        </li>
      </ol>

      <div class="board-meta">
        <p class="muted">Statistiques enregistrées dans MongoDB à la fin de chaque partie.</p>
        <div class="sb-refresh">
          <span v-if="lastUpdate && !demoMode" class="muted small">
            Mis à jour à {{ lastUpdate.toLocaleTimeString('fr-FR') }}
          </span>
          <button type="button" class="btn btn-secondary btn-sm" :disabled="loading" @click="load">
            <span aria-hidden="true">↻</span> Actualiser
          </button>
        </div>
      </div>

    <p v-if="demoMode" class="notice" role="status">
      Mode démonstration : données fictives affichées car l'API des scores n'a pas répondu.
    </p>

    <section v-if="!players.length && loading" class="state" role="status">
      Chargement du classement…
    </section>

    <section v-else-if="!players.length && rankingError" class="state" role="alert">
      <p>Impossible de charger le classement ({{ rankingError }}).</p>
      <div class="state-actions">
        <button type="button" class="btn btn-primary" @click="load">Réessayer</button>
        <button type="button" class="btn btn-secondary" @click="showDemo">
          Afficher des données de démonstration
        </button>
      </div>
    </section>

    <template v-else>
      <!-- Onglets Classement / Historique et barre de recherche -->
      <div class="toolbar">
        <div class="tabs" role="tablist" aria-label="Vues du tableau des scores" @keydown="onTabKeydown">
          <button
            id="tab-ranking"
            type="button"
            role="tab"
            aria-controls="panel-ranking"
            :aria-selected="tab === 'ranking'"
            :tabindex="tab === 'ranking' ? 0 : -1"
            @click="tab = 'ranking'"
          >
            Classement <span class="badge">{{ players.length }}</span>
          </button>
          <button
            id="tab-history"
            type="button"
            role="tab"
            aria-controls="panel-history"
            :aria-selected="tab === 'history'"
            :tabindex="tab === 'history' ? 0 : -1"
            @click="tab = 'history'"
          >
            Historique <span class="badge">{{ games.length }}</span>
          </button>
        </div>

        <div class="search">
          <label for="sb-search" class="visually-hidden">Rechercher un joueur par pseudo</label>
          <input
            id="sb-search"
            v-model="query"
            class="input"
            type="search"
            placeholder="Rechercher un pseudo…"
            autocomplete="off"
          />
        </div>
      </div>

      <!-- Tableau du classement des joueurs -->
      <section v-show="tab === 'ranking'" id="panel-ranking" role="tabpanel" aria-labelledby="tab-ranking">
        <div class="table-wrap">
          <table class="sb-table ranking-table">
            <caption class="visually-hidden">
              Classement des joueurs, trié par {{ sortLabel }}
            </caption>
            <thead>
              <tr>
                <th
                  v-for="col in columns"
                  :key="col.key"
                  scope="col"
                  :class="{ numeric: col.numeric }"
                  :aria-sort="ariaSort(col.key)"
                >
                  <button type="button" class="sort-btn" @click="toggleSort(col.key)">
                    {{ col.label }}
                    <span class="sort-icon" :class="{ active: sortKey === col.key }" aria-hidden="true">
                      {{ sortIcon(col.key) }}
                    </span>
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in visiblePlayers" :key="p.id" :class="{ top: p.rank <= 3 && p.wins > 0 }">
                <td class="numeric rank" data-label="Rang">
                  {{ formatRank(p.rank) }}
                </td>
                <th scope="row" class="pseudo" data-label="Joueur">{{ p.pseudo }}</th>
                <td class="numeric" data-label="Victoires">
                  <strong>{{ p.wins }}</strong>
                </td>
                <td class="numeric" data-label="Parties">{{ p.gamesPlayed }}</td>
                <td class="numeric" data-label="% victoires">
                  {{ formatPercent(p.winRate) }}
                </td>
                <td class="numeric" data-label="Éliminations">{{ p.kills }}</td>
                <td class="numeric" data-label="Bombes posées">{{ p.bombsPlaced }}</td>
              </tr>
              <tr v-if="!visiblePlayers.length" class="empty-row">
                <td :colspan="columns.length">
                  {{ query ? `Aucun joueur ne correspond à « ${query} ».` : 'Aucune partie enregistrée pour le moment.' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Tableau de l'historique des parties -->
      <section v-show="tab === 'history'" id="panel-history" role="tabpanel" aria-labelledby="tab-history">
        <p v-if="historyError" class="notice notice-danger" role="alert">
          Historique indisponible ({{ historyError }}).
        </p>
        <div class="table-wrap">
          <table class="sb-table history-table">
            <caption class="visually-hidden">Dernières parties jouées</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col" class="numeric">Durée</th>
                <th scope="col">Joueurs</th>
                <th scope="col">Vainqueur</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="g in visibleGames" :key="g.id">
                <td data-label="Date"><time :datetime="g.date?.toISOString()">{{ formatDate(g.date) }}</time></td>
                <td class="numeric" data-label="Durée">{{ formatDuration(g.duration) }}</td>
                <td data-label="Joueurs">
                  <ul class="chips">
                    <li v-for="name in g.players" :key="name" :class="{ winner: name === g.winner }">{{ name }}</li>
                  </ul>
                </td>
                <td data-label="Vainqueur">
                  <strong v-if="g.winner">{{ g.winner }}</strong>
                  <span v-else class="muted">Égalité</span>
                </td>
              </tr>
              <tr v-if="!visibleGames.length" class="empty-row">
                <td colspan="4">
                  {{ query ? `Aucune partie avec « ${query} ».` : 'Aucune partie enregistrée pour le moment.' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
    </div>
  </div>
</template>

<style scoped>
.board-title {
  margin-bottom: 1rem;
  text-align: center;
}

.board {
  position: relative;
  max-width: 1000px;
  margin-inline: auto;
}

/* Bouton fermer : carré noir dans le coin, comme sur une fenêtre rétro */
.close {
  position: absolute;
  top: -18px;
  right: -18px;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 3px solid var(--ink);
  background: var(--surface);
  color: var(--ink);
  font-size: 1.1rem;
  font-weight: 800;
  text-decoration: none;
}

.close:hover {
  background: var(--ink);
  color: #ffffff;
}

/* ---------- Coupes ---------- */

.trophies {
  display: flex;
  justify-content: center;
  align-items: flex-end;
  gap: clamp(1rem, 5vw, 2.5rem);
  width: fit-content;
  max-width: 100%;
  margin: 0 auto 1.25rem;
  padding: 1rem 1.75rem 0.75rem;
  border-radius: var(--radius-sm);
  background: var(--surface-2);
  list-style: none;
}

.trophy {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  min-width: 0;
}

.trophy-name {
  max-width: 9rem;
  overflow: hidden;
  font-size: 0.75rem;
  font-weight: 800;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}

.board-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
  margin-bottom: 1rem;
}

.board-meta p {
  margin: 0;
  font-size: 0.85rem;
}

.sb-refresh {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.small {
  font-size: 0.8rem;
}

.notice {
  margin-bottom: 1rem;
}

.state {
  padding: 2rem 1rem;
  text-align: center;
}

.state-actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.75rem;
}

/* ---------- Onglets et recherche ---------- */

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
  margin-bottom: 1rem;
}

.tabs {
  display: inline-flex;
  border: 3px solid var(--ink);
}

.tabs button {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 40px;
  padding: 0.4rem 0.9rem;
  border: 0;
  background: var(--surface);
  color: var(--ink);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 800;
  text-transform: uppercase;
  cursor: pointer;
}

.tabs button + button {
  border-left: 3px solid var(--ink);
}

.tabs button[aria-selected='true'] {
  background: var(--ink);
  color: #ffffff;
}

.tabs button[aria-selected='true'] .badge {
  background: #ffffff;
  color: var(--ink);
}

.search {
  flex: 0 1 300px;
}

/* ---------- Tableau : une ligne grise par joueur ---------- */

.table-wrap {
  overflow-x: auto;
}

.sb-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0 8px; /* espace entre les lignes grises */
  font-variant-numeric: tabular-nums;
}

.sb-table th,
.sb-table td {
  padding: 0.6rem 0.9rem;
  text-align: left;
  vertical-align: middle;
}

.sb-table thead th {
  padding-block: 0.25rem;
  color: var(--muted);
  font-size: 0.7rem;
  font-weight: 800;
  text-transform: uppercase;
  white-space: nowrap;
}

.sb-table tbody tr > * {
  background: var(--surface-2);
  font-size: 0.9rem;
}

.sb-table tbody tr > :first-child {
  border-radius: var(--radius-sm) 0 0 var(--radius-sm);
}

.sb-table tbody tr > :last-child {
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
}

.sb-table tbody tr:hover > * {
  background: var(--surface-3);
}

/* Le premier du classement est surligné en or */
.sb-table tbody tr.top:first-child > * {
  background: #fbe9a8;
}

.sb-table .numeric {
  text-align: right;
}

.sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-transform: inherit;
  cursor: pointer;
}

.sort-btn:hover {
  color: var(--ink);
}

.sort-icon {
  opacity: 0.4;
}

.sort-icon.active {
  opacity: 1;
  color: var(--ink);
}

.rank {
  width: 4rem;
  font-weight: 800;
}

.pseudo {
  font-weight: 800;
  text-transform: uppercase;
  overflow-wrap: anywhere;
}

.empty-row td {
  padding: 2rem;
  text-align: center;
  color: var(--muted);
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.chips li {
  padding: 0.05rem 0.5rem;
  border-radius: var(--radius-sm);
  background: var(--surface);
  font-size: 0.8rem;
}

.chips li.winner {
  background: var(--gold);
  font-weight: 800;
}

/* ---------- Responsive (UI-05) : chaque ligne devient une petite carte grise ---------- */

@media (max-width: 680px) {
  .close {
    top: -14px;
    right: -14px;
    width: 34px;
    height: 34px;
  }

  .trophies {
    padding-inline: 1rem;
  }

  .trophy-name {
    max-width: 5.5rem;
  }

  .toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .tabs button {
    flex: 1;
    justify-content: center;
  }

  .search {
    flex-basis: auto;
  }

  .sb-table thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }

  .sb-table,
  .sb-table tbody,
  .sb-table tr {
    display: block;
  }

  .sb-table tbody tr {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0 1rem;
    margin-bottom: 0.6rem;
    padding: 0.6rem 0.8rem;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
  }

  .sb-table tbody tr > *,
  .sb-table tbody tr > :first-child,
  .sb-table tbody tr > :last-child {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.15rem 0;
    border-radius: 0;
    background: none;
    text-align: right;
  }

  .sb-table tbody tr.top:first-child {
    background: #fbe9a8;
  }

  .sb-table tbody tr.top:first-child > * {
    background: none;
  }

  .sb-table tbody tr > *::before {
    content: attr(data-label);
    color: var(--muted);
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: none;
    text-align: left;
  }

  /* Rang + pseudo en tête de carte : « 01  BOMBIX » */
  .ranking-table .rank,
  .ranking-table .pseudo {
    grid-column: 1 / -1;
    justify-content: flex-start;
  }

  .ranking-table .rank {
    order: -2;
    width: auto;
  }

  .ranking-table .pseudo {
    order: -1;
    margin-bottom: 0.25rem;
    font-size: 1rem;
  }

  .ranking-table .rank::before,
  .ranking-table .pseudo::before {
    content: none;
  }

  .history-table td[data-label='Joueurs'] {
    grid-column: 1 / -1;
    flex-direction: column;
    align-items: flex-start;
  }

  .sb-table .empty-row,
  .sb-table .empty-row td {
    display: block;
    background: none;
    text-align: center;
  }

  .sb-table .empty-row td::before {
    content: none;
  }
}
</style>
