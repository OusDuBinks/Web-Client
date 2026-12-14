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
  background: var(--surface);
  border-bottom: 4px solid var(--ink);
}

.nav-inner {
  display: flex;
  align-items: center;
  gap: 1rem;
  min-height: 60px;
  flex-wrap: wrap;
}

.brand {
  color: var(--ink);
  font-size: 1.1rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  text-decoration: none;
  text-transform: uppercase;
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
  padding: 0.4rem 0.75rem;
  border-radius: var(--radius-sm);
  color: var(--muted);
  font-size: 0.8rem;
  font-weight: 800;
  text-decoration: none;
  text-transform: uppercase;
}

nav a:hover {
  color: var(--ink);
  background: var(--surface-2);
}

nav a.router-link-exact-active {
  color: #ffffff;
  background: var(--ink);
}

.status {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  color: var(--muted);
  font-size: 0.8rem;
  font-weight: 700;
}

.status::before {
  content: '';
  width: 0.6rem;
  height: 0.6rem;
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
