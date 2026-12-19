<script setup lang="ts">
// The Painfold mark from the brand board (2026-12-19): a document with a folded
// corner and three lines; the fold and the middle line in the brand green.
defineProps<{ size?: number }>()
</script>

<template>
  <svg
    :width="size ?? 26"
    :height="size ?? 26"
    viewBox="0 0 32 32"
    aria-hidden="true"
    class="shrink-0"
  >
    <path
      d="M8 3h13l8 8v14a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4z"
      class="fill-fg"
    />
    <path
      d="M21 3v5.5A2.5 2.5 0 0 0 23.5 11H29z"
      class="fill-brand"
    />
    <rect
      x="9"
      y="15"
      width="5.5"
      height="2.6"
      rx="1.3"
      class="fill-canvas"
    />
    <rect
      x="16"
      y="14.2"
      width="8"
      height="4.2"
      rx="1.4"
      class="fill-brand"
    />
    <rect
      x="9"
      y="21"
      width="15"
      height="2.6"
      rx="1.3"
      class="fill-canvas"
    />
  </svg>
</template>
