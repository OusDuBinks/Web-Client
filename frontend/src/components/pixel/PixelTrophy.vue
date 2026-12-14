<script setup>
// Coupe en pixel art (or / argent / bronze) pour le haut du classement.
import { computed } from 'vue'

const props = defineProps({
  size: { type: Number, default: 48 },
  variant: { type: String, default: 'gold' }, // gold | silver | bronze
})

// K = contour, Y = métal, O = ombre, W = reflet, . = transparent
const MAP = [
  '..KKKKKKKKK..',
  'KKKWYYYYYOKKK',
  'K.KWYYYYYOK.K',
  'K.KWYYYYYOK.K',
  '.KKYYYYYYOKK.',
  '...KYYYYOK...',
  '....KYYOK....',
  '.....KOK.....',
  '.....KYK.....',
  '...KKYYOKK...',
  '..KYYYYYYOK..',
  '..KKKKKKKKK..',
]

const PALETTES = {
  gold: { K: '#111111', Y: '#f2c230', O: '#c9930a', W: '#fff3b0' },
  silver: { K: '#111111', Y: '#dfe3ea', O: '#a5adb8', W: '#ffffff' },
  bronze: { K: '#111111', Y: '#e8923a', O: '#b3621a', W: '#ffd2a6' },
}

const WIDTH = MAP[0].length
const HEIGHT = MAP.length

const pixels = computed(() => {
  const palette = PALETTES[props.variant] ?? PALETTES.gold
  return MAP.flatMap((row, y) =>
    [...row].flatMap((code, x) => (code === '.' ? [] : [{ x, y, fill: palette[code] }])),
  )
})
</script>

<template>
  <svg
    class="pixel-trophy"
    :width="size"
    :height="(size * HEIGHT) / WIDTH"
    :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
    shape-rendering="crispEdges"
    aria-hidden="true"
    focusable="false"
  >
    <rect v-for="p in pixels" :key="`${p.x}-${p.y}`" :x="p.x" :y="p.y" width="1" height="1" :fill="p.fill" />
  </svg>
</template>

<style scoped>
.pixel-trophy {
  display: inline-block;
  flex: none;
}
</style>
