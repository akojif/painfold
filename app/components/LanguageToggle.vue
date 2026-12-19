<script setup lang="ts">
// EN / DE in the header. Choosing a language moves to the same page in that
// language inside the app, so the open file and the review stay in memory, and
// remembers the choice in localStorage (no cookie) for the next visit to /.
type LanguageCode = 'en' | 'de'
// Read before first paint by the inline script in nuxt.config.ts, so keep the two in step.
const LANGUAGE_STORAGE_KEY = 'painfold-language'

/** plain: "EN · DE" as text, for the website footer's bottom line; site: the website header's bordered mono group (the design of 2026-12-19); neither: the workspace's small group. */
defineProps<{ plain?: boolean, site?: boolean }>()
const { locale } = useI18n()
const switchLocalePath = useSwitchLocalePath()
const options: LanguageCode[] = ['en', 'de']

async function choose(code: LanguageCode) {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, code)
  }
  catch {
    // Storage can be unavailable (private windows, blocked storage); the switch still works.
  }
  if (code !== locale.value) await navigateTo(switchLocalePath(code))
}
</script>

<template>
  <div
    role="group"
    :aria-label="$t('language.label')"
    class="flex items-center"
    :class="plain ? 'gap-1 font-mono text-xs text-fg-muted' : site ? 'glass-line overflow-hidden rounded-[10px] border' : 'gap-0.5 rounded-md border border-line p-0.5'"
  >
    <template
      v-for="(code, index) in options"
      :key="code"
    >
      <span
        v-if="plain && index > 0"
        aria-hidden="true"
      >·</span>
      <button
        type="button"
        :lang="code"
        class="focus-ring grid place-items-center font-mono text-xs uppercase"
        :class="[
          plain ? 'rounded-sm px-0.5 hover:text-fg' : site ? 'min-h-10 min-w-10 px-2.5 hover:text-fg' : 'press h-7 min-w-8 rounded-sm px-1.5 hover:text-fg',
          plain ? (locale === code ? 'text-fg' : 'text-fg-muted') : site ? (locale === code ? 'bg-tint text-fg' : 'text-fg-muted') : (locale === code ? 'bg-surface text-fg shadow-raised' : 'text-fg-muted'),
        ]"
        :aria-pressed="locale === code"
        :aria-label="$t(`language.${code}`)"
        :title="$t(`language.${code}`)"
        @click="choose(code)"
      >
        {{ code }}
      </button>
    </template>
  </div>
</template>
