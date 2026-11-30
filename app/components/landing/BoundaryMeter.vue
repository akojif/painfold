<script setup lang="ts">
// The live meter on the "This browser" boundary of the start page: the bytes
// that have left the browser, from the same log as the header's indicator,
// as a figure rather than a second button.
const { t } = useI18n()
const { number } = useFormat()
const { sentBytes, foreign } = useNetworkLog()
const label = computed(() => (sentBytes.value === 0 ? t('landing.dir.boundary.meter') : t('header.bytes', { n: number(sentBytes.value) }, sentBytes.value)))
</script>

<template>
  <p
    class="flex items-center gap-2 text-sm"
    :class="foreign.length > 0 ? 'text-danger' : 'text-fg-muted'"
    aria-live="polite"
  >
    <span
      aria-hidden="true"
      class="size-1.5 rounded-full"
      :class="foreign.length > 0 ? 'bg-danger' : 'bg-accent'"
    />
    <span class="font-mono text-xs">{{ label }}</span>
  </p>
</template>
