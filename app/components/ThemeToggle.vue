<script setup lang="ts">
import type { ThemeChoice } from '~/composables/useTheme'

/** site: the website footer's switch (round, as on vercel.com): one pill, three round buttons, the chosen one ringed. */
defineProps<{ site?: boolean }>()
const { choice, set } = useTheme()
const options: { value: ThemeChoice, icon: string }[] = [
  { value: 'system', icon: 'M3 5h18v11H3z M8 20h8 M12 16v4' },
  { value: 'light', icon: 'M12 4V2m0 20v-2m8-8h2M2 12h2m13.66-5.66 1.41-1.41M4.93 19.07l1.41-1.41m0-11.32L4.93 4.93m14.14 14.14-1.41-1.41M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10' },
  { value: 'dark', icon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5' },
]
</script>

<template>
  <div
    role="group"
    :aria-label="$t('theme.label')"
    class="flex items-center"
    :class="site ? 'glass-line gap-0.5 rounded-full border p-[3px]' : 'gap-0.5 rounded-md border border-line p-0.5'"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      class="press focus-ring grid place-items-center text-fg-muted hover:text-fg"
      :class="[site ? 'size-8 rounded-full' : 'size-7 rounded-sm', choice === option.value ? (site ? 'bg-canvas text-fg shadow-[0_0_0_1px_var(--pf-glass-line)]' : 'bg-surface text-fg shadow-raised') : '']"
      :aria-pressed="choice === option.value"
      :aria-label="$t(`theme.${option.value}`)"
      :title="$t(`theme.${option.value}`)"
      @click="set(option.value)"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        class="size-4 fill-none stroke-current stroke-[1.6]"
        stroke-linecap="round"
        stroke-linejoin="round"
      ><path :d="option.icon" /></svg>
    </button>
  </div>
</template>
