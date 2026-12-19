<script setup lang="ts">
// The website's theme button (Francis's design of 2026-12-19): one 44 px button
// that flips between light and dark, its half-circle icon turning as it does.
// The workspace keeps its three-way switch (system, light, dark); "system"
// stays in force here until the first press, which chooses the other mode.
const { choice, set } = useTheme()
const systemDark = ref(false)
onMounted(() => {
  const query = window.matchMedia('(prefers-color-scheme: dark)')
  systemDark.value = query.matches
  query.addEventListener('change', (event) => {
    systemDark.value = event.matches
  })
})
const dark = computed(() => (choice.value === 'system' ? systemDark.value : choice.value === 'dark'))
</script>

<template>
  <button
    type="button"
    class="glass-line focus-ring grid size-11 place-items-center rounded-xl border text-fg"
    :aria-label="dark ? $t('site.theme.toLight') : $t('site.theme.toDark')"
    @click="set(dark ? 'light' : 'dark')"
  >
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      class="theme-turn size-[18px] fill-none stroke-current stroke-[1.8]"
      :class="dark ? 'rotate-0' : 'rotate-180'"
    ><circle
      cx="12"
      cy="12"
      r="9"
    /><path
      d="M12 3a9 9 0 000 18z"
      class="fill-current"
    /></svg>
  </button>
</template>
