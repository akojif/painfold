<script setup lang="ts">
// Prototype only (#225): picks the direction shown on the start page. Removed
// when one direction ships.
const { direction, choose } = useDirection()
</script>

<template>
  <div
    role="group"
    :aria-label="$t('landing.dir.switcher.label')"
    class="fixed right-4 bottom-4 z-40 flex items-center gap-1 rounded-md border border-raised-line bg-raised p-1 text-sm shadow-raised"
  >
    <button
      v-for="option in DIRECTIONS"
      :key="option"
      type="button"
      class="press focus-ring rounded-sm px-2.5 py-1 font-medium"
      :class="option === direction ? 'bg-fg text-canvas' : 'text-fg-muted hover:text-fg'"
      :aria-pressed="option === direction"
      @click="choose(option)"
    >
      {{ $t(`landing.dir.switcher.${option}`) }}
    </button>
  </div>
</template>
