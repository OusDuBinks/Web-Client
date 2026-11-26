<script setup>
import { RouterView } from 'vue-router'
import AppNav from '@/components/AppNav.vue'
</script>

<template>
  <!-- Lien d'accès rapide au contenu pour la navigation au clavier -->
  <a href="#main" class="skip-link">Aller au contenu</a>
  <AppNav />
  <main id="main" class="app-main" tabindex="-1">
    <RouterView />
  </main>
  <footer class="app-footer">
    <div class="container">Bomberman multijoueur · Master MIASHS · Développement client web 2</div>
  </footer>
</template>

<style scoped>
.app-main {
  flex: 1;
  padding-block: 2rem;
  outline: none;
}

.app-footer {
  padding-block: 1.25rem;
  border-top: 1px solid var(--border);
  color: var(--muted);
  font-size: 0.85rem;
  text-align: center;
}
</style>