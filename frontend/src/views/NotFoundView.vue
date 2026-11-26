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
  text-align: center;
  padding-block: 3rem;
}

.big {
  font-size: 4rem;
  margin: 0;
}
</style>
