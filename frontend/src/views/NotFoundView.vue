<script setup>
import { RouterLink } from 'vue-router'
</script>

<template>
  <div class="container not-found">
    <p class="big" aria-hidden="true">💥</p>
    <h1>Page introuvable</h1>
    <p class="muted">Cette page a dû sauter sur une bombe.</p>
    <RouterLink :to="{ name: 'home' }" class="btn btn-primary">Retour à l'accueil</RouterLink>
  </div>
</template>

<style scoped>
.not-found {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding-block: 3rem;
  text-align: center;
}

.big {
  margin: 0;
  font-size: 4rem;
}
</style>
