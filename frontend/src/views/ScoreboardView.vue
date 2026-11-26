<script setup>
// Page Scoreboard obligatoire (UI-03) : page Web classique (tableau HTML + CSS + JS),
// alimentée par l'API REST qui lit MongoDB (Rôle 2).
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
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
const podium = computed(() => players.value.filter((p) => p.rank <= 3 && p.wins > 0).slice(0, 3))
const sortLabel = computed(() => columns.find((c) => c.key === sortKey.value)?.label ?? '')

function errorMessage(err) {
  return err instanceof TypeError ? 'serveur injoignable' : err?.message || 'erreur inconnue'
}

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

function showDemo() {
  players.value = rankPlayers(DEMO_PLAYERS.map(normalizePlayer))
  games.value = DEMO_GAMES.map(normalizeGame)
  rankingError.value = ''
  historyError.value = ''
  demoMode.value = true
}

function toggleSort(key) {
  if (sortKey.value === key) {
    sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortKey.value = key
    // Rang et pseudo : ordre croissant par défaut ; statistiques : les plus grandes d'abord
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

function medal(rank) {
  return ['🥇', '🥈', '🥉'][rank - 1] ?? rank
}

function onTabKeydown(event) {
  // Navigation clavier entre onglets (flèches gauche/droite)
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    tab.value = tab.value === 'ranking' ? 'history' : 'ranking'
    document.getElementById(`tab-${tab.value}`)?.focus()
  }
}

onMounted(() => {
  load()
  // Rafraîchissement automatique : les nouvelles parties apparaissent sans recharger la page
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
    <header class="sb-header">
      <div>
        <h1>🏆 Tableau des scores</h1>
        <p class="muted">Statistiques enregistrées dans MongoDB à la fin de chaque partie.</p>
      </div>
      <div class="sb-refresh">
        <span v-if="lastUpdate && !demoMode" class="muted small">
          Mis à jour à {{ lastUpdate.toLocaleTimeString('fr-FR') }}
        </span>
        <button type="button" class="btn btn-secondary btn-sm" :disabled="loading" @click="load">
          <span aria-hidden="true">↻</span> Actualiser
        </button>
      </div>
    </header>

    <p v-if="demoMode" class="notice" role="status">
      Mode démonstration : données fictives affichées car l'API des scores n'a pas répondu.
    </p>

    <section v-if="!players.length && loading" class="card state" role="status">
      Chargement du classement…
    </section>

    <section v-else-if="!players.length && rankingError" class="card state" role="alert">
      <p>Impossible de charger le classement ({{ rankingError }}).</p>
      <div class="state-actions">
        <button type="button" class="btn btn-primary" @click="load">Réessayer</button>
        <button type="button" class="btn btn-secondary" @click="showDemo">
          Afficher des données de démonstration
        </button>
      </div>
    </section>

    <template v-else>
      <ol v-if="podium.length && !query" class="podium" aria-label="Podium">
        <li v-for="p in podium" :key="p.id" class="podium-step" :class="`rank-${p.rank}`">
          <span class="podium-medal" aria-hidden="true">{{ medal(p.rank) }}</span>
          <strong class="podium-name">{{ p.pseudo }}</strong>
          <span class="muted">{{ p.wins }} victoire{{ p.wins > 1 ? 's' : '' }}</span>
        </li>
      </ol>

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
            placeholder="🔍 Rechercher un pseudo…"
            autocomplete="off"
          />
        </div>
      </div>

      <!-- ===== Classement ===== -->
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
                <td class="numeric rank" data-label="Rang">{{ p.wins > 0 ? medal(p.rank) : p.rank }}</td>
                <th scope="row" class="pseudo" data-label="Joueur">{{ p.pseudo }}</th>
                <td class="numeric" data-label="Victoires"><strong>{{ p.wins }}</strong></td>
                <td class="numeric" data-label="Parties">{{ p.gamesPlayed }}</td>
                <td class="numeric" data-label="% victoires">
                  <span class="rate">
                    <span class="rate-bar" :style="{ width: `${p.winRate * 100}%` }" aria-hidden="true"></span>
                    {{ formatPercent(p.winRate) }}
                  </span>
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

      <!-- ===== Historique ===== -->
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
                  <strong v-if="g.winner">🏆 {{ g.winner }}</strong>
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
</template>

<style scoped>
.sb-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.sb-header p {
  margin: 0;
}

.sb-refresh {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.small {
  font-size: 0.85rem;
}

.notice {
  margin-bottom: 1.5rem;
}

.state {
  text-align: center;
  padding-block: 2.5rem;
}

.state-actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.75rem;
}

/* ---------- Podium ---------- */

.podium {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  align-items: end;
  gap: 1rem;
  margin: 0 0 2rem;
  padding: 0;
  list-style: none;
}

.podium-step {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  padding: 1rem 0.5rem;
  border-radius: var(--radius) var(--radius) 0 0;
  background: linear-gradient(to top, var(--surface), var(--surface-2));
  border: 1px solid var(--border);
  border-bottom: 4px solid var(--accent);
  text-align: center;
}

/* Ordre visuel 2 - 1 - 3 comme un vrai podium */
.rank-1 {
  order: 2;
  min-height: 160px;
  border-bottom-color: var(--accent-2);
}

.rank-2 {
  order: 1;
  min-height: 130px;
}

.rank-3 {
  order: 3;
  min-height: 110px;
}

.podium-medal {
  font-size: 2rem;
}

.podium-name {
  font-size: 1.05rem;
  overflow-wrap: anywhere;
}

/* ---------- Barre d'outils ---------- */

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
  padding: 0.25rem;
  border-radius: var(--radius-sm);
  background: var(--surface);
  border: 1px solid var(--border);
}

.tabs button {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 40px;
  padding: 0.4rem 1rem;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-weight: 650;
  cursor: pointer;
}

.tabs button[aria-selected='true'] {
  background: var(--accent);
  color: #1d1205;
}

.tabs button[aria-selected='true'] .badge {
  background: rgb(0 0 0 / 0.15);
  border-color: transparent;
  color: inherit;
}

.search {
  flex: 0 1 320px;
}

/* ---------- Tableaux ---------- */

.table-wrap {
  overflow-x: auto;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  background: var(--surface);
}

.sb-table {
  width: 100%;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
}

.sb-table th,
.sb-table td {
  padding: 0.75rem 1rem;
  text-align: left;
  border-bottom: 1px solid var(--border);
  vertical-align: middle;
}

.sb-table thead th {
  position: sticky;
  top: 0;
  background: var(--surface-2);
  color: var(--muted);
  font-size: 0.8rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  white-space: nowrap;
}

.sb-table tbody tr:last-child > * {
  border-bottom: 0;
}

.sb-table tbody tr:hover {
  background: rgb(255 255 255 / 0.03);
}

.sb-table .numeric {
  text-align: right;
}

.sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-transform: inherit;
  letter-spacing: inherit;
  cursor: pointer;
}

.sort-btn:hover {
  color: var(--text);
}

.sort-icon {
  opacity: 0.45;
}

.sort-icon.active {
  opacity: 1;
  color: var(--accent);
}

.pseudo {
  font-weight: 650;
  overflow-wrap: anywhere;
}

.rank {
  font-size: 1.1rem;
  width: 4.5rem;
}

tr.top .pseudo {
  color: var(--accent-2);
}

.rate {
  position: relative;
  display: inline-block;
  min-width: 5.5rem;
  padding-bottom: 6px;
}

.rate-bar {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 3px;
  max-width: 100%;
  border-radius: 2px;
  background: var(--success);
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
  padding: 0.1rem 0.55rem;
  border-radius: 999px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  font-size: 0.85rem;
}

.chips li.winner {
  border-color: var(--accent-2);
  color: var(--accent-2);
}

/* ---------- Responsive (UI-05) : le tableau devient une liste de cartes ---------- */

@media (max-width: 680px) {
  .podium {
    gap: 0.5rem;
  }

  .podium-medal {
    font-size: 1.5rem;
  }

  .toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .tabs {
    display: flex;
  }

  .tabs button {
    flex: 1;
    justify-content: center;
  }

  .search {
    flex-basis: auto;
  }

  .table-wrap {
    overflow: visible;
    border: 0;
    background: none;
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
    gap: 0.25rem 1rem;
    margin-bottom: 0.75rem;
    padding: 0.9rem 1rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
  }

  .sb-table tbody tr > * {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.25rem 0;
    border: 0;
    text-align: right;
  }

  .sb-table tbody tr > *::before {
    content: attr(data-label);
    color: var(--muted);
    font-size: 0.8rem;
    font-weight: 500;
    text-align: left;
  }

  /* Le pseudo sert de titre de carte, sur toute la largeur */
  .ranking-table .pseudo {
    grid-column: 1 / -1;
    order: -1;
    font-size: 1.1rem;
    text-align: left;
  }

  .ranking-table .pseudo::before {
    content: none;
  }

  .ranking-table .rank {
    width: auto;
    order: -2;
    grid-column: 1 / -1;
  }

  .history-table td[data-label='Joueurs'] {
    grid-column: 1 / -1;
    flex-direction: column;
    text-align: left;
  }

  .sb-table .empty-row {
    display: block;
  }

  .sb-table .empty-row td {
    display: block;
    text-align: center;
  }

  .sb-table .empty-row td::before {
    content: none;
  }
}
</style>
