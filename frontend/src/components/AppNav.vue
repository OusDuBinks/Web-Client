<script setup>
import { RouterLink } from 'vue-router'
import { session } from '@/stores/session'
</script>

<template>
  <header class="nav">
    <div class="container nav-inner">
      <RouterLink :to="{ name: 'home' }" class="brand">
        <span aria-hidden="true">💣</span> Bomberman
      </RouterLink>

      <!-- Liens de navigation (le lien vers le salon apparaît s'il est actif) -->
      <nav aria-label="Navigation principale">
        <ul>
          <li><RouterLink :to="{ name: 'home' }">Accueil</RouterLink></li>
          <li v-if="session.roomId">
            <RouterLink :to="{ name: 'lobby', params: { roomId: session.roomId } }">
              Salon {{ session.roomId }}
            </RouterLink>
          </li>
          <li><RouterLink :to="{ name: 'scoreboard' }">Scores</RouterLink></li>
        </ul>
      </nav>

      <!-- Indicateur de connexion Socket.IO -->
      <span
        v-if="session.roomId"
        class="status"
        :class="{ online: session.connected }"
        role="status"
      >
        {{ session.connected ? 'En ligne' : 'Hors ligne' }}
      </span>
    </div>
  </header>
</template>

<style scoped>
.nav {
  position: sticky;
  top: 0;
  z-index: 20;
  background: rgb(18 20 29 / 0.85);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--border);
}

.nav-inner {
  display: flex;
  align-items: center;
  gap: 1rem;
  min-height: 60px;
  flex-wrap: wrap;
}

.brand {
  font-weight: 800;
  font-size: 1.15rem;
  letter-spacing: 0.02em;
  color: var(--text);
  text-decoration: none;
}

nav {
  margin-left: auto;
}

ul {
  display: flex;
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

nav a {
  display: inline-block;
  padding: 0.45rem 0.8rem;
  border-radius: var(--radius-sm);
  color: var(--muted);
  font-weight: 600;
  text-decoration: none;
}

nav a:hover {
  color: var(--text);
  background: var(--surface-2);
}

nav a.router-link-exact-active {
  color: var(--accent);
  background: rgb(255 138 31 / 0.12);
}

.status {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
  color: var(--muted);
}

.status::before {
  content: '';
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 50%;
  background: var(--danger);
}

.status.online::before {
  background: var(--success);
}

@media (max-width: 560px) {
  .nav-inner {
    padding-block: 0.5rem;
  }

  nav {
    order: 3;
    width: 100%;
    margin-left: 0;
  }

  ul {
    justify-content: space-between;
  }

  .status {
    margin-left: auto;
  }
}
</style>