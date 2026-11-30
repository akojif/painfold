<script setup lang="ts">
// The questions, collapsed: four by default (docs/design.md), from the same
// strings as before; two answers link on.
withDefaults(defineProps<{ keys?: readonly string[] }>(), { keys: () => ['free', 'which', 'german', 'accurate'] })
const localePath = useLocalePath()
const LINKS: Record<string, string> = { accurate: '/accuracy', selfHost: '/roadmap' }
</script>

<template>
  <section aria-labelledby="landing-faq">
    <h2
      id="landing-faq"
      class="text-xl font-semibold"
    >
      {{ $t('landing.dir.faq.heading') }}
    </h2>
    <div class="mt-4 max-w-[64ch] divide-y divide-line border-y border-line">
      <details
        v-for="key in keys"
        :key="key"
        class="group py-1"
      >
        <summary class="press focus-ring flex cursor-pointer list-none items-center justify-between gap-4 rounded-sm py-3 font-medium hover:text-accent [&::-webkit-details-marker]:hidden">
          {{ $t(`landing.faq.items.${key}.q`) }}
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            class="size-4 shrink-0 fill-none stroke-current stroke-[1.5] transition-transform duration-150 ease-out group-open:rotate-45"
          ><path d="M8 3v10M3 8h10" /></svg>
        </summary>
        <p class="pb-4 text-base text-fg-muted">
          {{ $t(`landing.faq.items.${key}.a`) }}
          <NuxtLink
            v-if="LINKS[key]"
            :to="localePath(LINKS[key]!)"
            class="focus-ring rounded-sm text-accent underline decoration-1 underline-offset-4 hover:decoration-2"
          >{{ $t(`landing.faq.items.${key}.link`) }}</NuxtLink>
        </p>
      </details>
    </div>
  </section>
</template>
