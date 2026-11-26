<script setup>
import { computed } from 'vue'
import { PLAYER_COLORS } from '@/utils/colors'
import { isValidPseudo } from '@/utils/format'
import { playColorSelect } from '@/utils/sound'

// Liaison bidirectionnelle avec le formulaire parent
const pseudo = defineModel('pseudo', { type: String, default: '' })
const color = defineModel('color', { type: String, default: 'white' })

const props = defineProps({
  showErrors: { type: Boolean, default: false },
  idPrefix: { type: String, default: 'profile' },
})

// Affiche une erreur si le pseudo ne respecte pas le format attendu
const pseudoError = computed(() =>
  props.showErrors && !isValidPseudo(pseudo.value)
    ? 'Le pseudo doit contenir 2 à 16 caractères (lettres, chiffres, - ou _).'
    : '',
)
</script>

<template>
  <div class="profile-form">
    <!-- Champ texte pour le pseudo -->
    <div class="field">
      <label :for="`${idPrefix}-pseudo`">Pseudo</label>
      <input
        :id="`${idPrefix}-pseudo`"
        v-model="pseudo"
        class="input"
        type="text"
        maxlength="16"
        autocomplete="nickname"
        placeholder="ex. Bombix"
        :aria-invalid="Boolean(pseudoError)"
        :aria-describedby="pseudoError ? `${idPrefix}-pseudo-error` : undefined"
      />
      <p v-if="pseudoError" :id="`${idPrefix}-pseudo-error`" class="error-text">{{ pseudoError }}</p>
    </div>

    <!-- Sélection de la couleur via boutons radio -->
    <fieldset class="colors">
      <legend class="label">Couleur du personnage</legend>
      <div class="swatches">
        <label
          v-for="c in PLAYER_COLORS"
          :key="c.id"
          class="swatch"
          :class="{ selected: color === c.id }"
        >
          <input
            v-model="color"
            class="visually-hidden"
            type="radio"
            :name="`${idPrefix}-color`"
            :value="c.id"
            @change="playColorSelect"
          />
          <span class="color-dot" :style="{ background: c.hex }" aria-hidden="true"></span>
          <span>{{ c.label }}</span>
        </label>
      </div>
    </fieldset>
  </div>
</template>

<style scoped>
.profile-form {
  display: grid;
  gap: 1.25rem;
}

.colors {
  margin: 0;
  padding: 0;
  border: 0;
}

.colors legend {
  margin-bottom: 0.5rem;
}

.swatches {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(105px, 1fr));
  gap: 0.5rem;
}

.swatch {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 44px;
  padding: 0.5rem 0.7rem;
  border: 2px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface-2);
  cursor: pointer;
  font-weight: 600;
  transition: border-color 0.15s;
}

.swatch:hover {
  border-color: var(--muted);
}

.swatch.selected {
  border-color: var(--accent);
  background: rgb(255 138 31 / 0.12);
}

/* Reporte le contour de focus clavier sur la case visible */
.swatch:has(input:focus-visible) {
  outline: 3px solid var(--accent-2);
  outline-offset: 2px;
}

.swatch .color-dot {
  width: 1.1rem;
  height: 1.1rem;
}
</style>