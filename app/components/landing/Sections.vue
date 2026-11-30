<script setup lang="ts">
// The start page below the hero (#97): what is proven, what was wrong before,
// the principles, the questions, and the two actions again under their own
// names, so the hero's buttons stay the only ones with theirs. Plain text
// and hairlines; the only motion on the page stays in the example above.
const emit = defineEmits<{ choose: [], example: [] }>()
const localePath = useLocalePath()
const REPO = 'https://github.com/akojif/painfold'
const PROOF = [
  { key: 'noRequest', href: `${REPO}/blob/main/tests/e2e/download.spec.ts` },
  { key: 'hosts', href: `${REPO}/blob/main/deploy/headers.ts` },
  { key: 'open', href: `${REPO}/blob/main/docs/privacy.md` },
] as const
const BEFORE = ['exports', 'pasting', 'skimmed'] as const
const PRINCIPLES = ['file', 'seen', 'key', 'counted'] as const
/** The questions, with the page two of them link to. */
const FAQ: ReadonlyArray<{ key: string, to?: string }> = [{ key: 'free' }, { key: 'which' }, { key: 'german' }, { key: 'accurate', to: '/accuracy' }, { key: 'missed' }, { key: 'selfHost', to: '/roadmap' }]
</script>

<template>
  <div class="mt-20 flex flex-col gap-20 border-t border-line pt-16 sm:mt-24 sm:gap-24 sm:pt-20">
    <section aria-labelledby="landing-proof">
      <h2
        id="landing-proof"
        class="text-xl font-semibold text-balance"
      >
        {{ $t('landing.proof.heading') }}
      </h2>
      <p class="mt-2 max-w-[60ch] text-md text-fg-muted">
        {{ $t('landing.proof.lead') }}
      </p>
      <ul class="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
        <li
          v-for="item in PROOF"
          :key="item.key"
          class="flex flex-col gap-3 border-l border-line pl-4 text-base"
        >
          <p>{{ $t(`landing.proof.items.${item.key}.text`) }}</p>
          <a
            :href="item.href"
            target="_blank"
            rel="noopener"
            class="focus-ring self-start rounded-sm text-accent underline decoration-1 underline-offset-4 hover:decoration-2"
          >{{ $t(`landing.proof.items.${item.key}.link`) }}<span class="sr-only"> {{ $t('nav.newTab') }}</span></a>
        </li>
      </ul>
    </section>

    <LandingHowItWorks />

    <section aria-labelledby="landing-before">
      <h2
        id="landing-before"
        class="text-xl font-semibold"
      >
        {{ $t('landing.before.heading') }}
      </h2>
      <div class="mt-6 flex max-w-[60ch] flex-col gap-4 text-md text-fg-muted">
        <p
          v-for="key in BEFORE"
          :key="key"
        >
          {{ $t(`landing.before.items.${key}`) }}
        </p>
      </div>
    </section>

    <section aria-labelledby="landing-principles">
      <h2
        id="landing-principles"
        class="text-xl font-semibold"
      >
        {{ $t('landing.principles.heading') }}
      </h2>
      <dl class="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
        <div
          v-for="key in PRINCIPLES"
          :key="key"
          class="border-t border-line pt-4"
        >
          <dt class="font-medium">
            {{ $t(`landing.principles.items.${key}.title`) }}
          </dt>
          <dd class="mt-1.5 max-w-[48ch] text-base text-fg-muted">
            {{ $t(`landing.principles.items.${key}.body`) }}
          </dd>
        </div>
      </dl>
    </section>

    <section aria-labelledby="landing-faq">
      <h2
        id="landing-faq"
        class="text-xl font-semibold"
      >
        {{ $t('landing.faq.heading') }}
      </h2>
      <div class="mt-6 max-w-[64ch] divide-y divide-line border-y border-line">
        <details
          v-for="item in FAQ"
          :key="item.key"
          class="group py-1"
        >
          <summary class="press focus-ring flex cursor-pointer list-none items-center justify-between gap-4 rounded-sm py-3 font-medium hover:text-accent [&::-webkit-details-marker]:hidden">
            {{ $t(`landing.faq.items.${item.key}.q`) }}
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              class="size-4 shrink-0 fill-none stroke-current stroke-[1.5] transition-transform duration-150 ease-out group-open:rotate-45"
            ><path d="M8 3v10M3 8h10" /></svg>
          </summary>
          <p class="pb-4 text-base text-fg-muted">
            {{ $t(`landing.faq.items.${item.key}.a`) }}
            <NuxtLink
              v-if="item.to"
              :to="localePath(item.to)"
              class="focus-ring rounded-sm text-accent underline decoration-1 underline-offset-4 hover:decoration-2"
            >{{ $t(`landing.faq.items.${item.key}.link`) }}</NuxtLink>
          </p>
        </details>
      </div>
    </section>

    <section
      aria-labelledby="landing-closing"
      class="border-t border-line pt-12 pb-4"
    >
      <h2
        id="landing-closing"
        class="max-w-xl text-2xl font-semibold text-balance"
      >
        {{ $t('start.headline') }}
      </h2>
      <p class="mt-3 max-w-[52ch] text-md text-fg-muted">
        {{ $t('landing.closing.body') }}
      </p>
      <div class="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          class="press focus-ring h-10 rounded-md bg-fg px-4 font-medium text-canvas hover:opacity-90"
          @click="emit('choose')"
        >
          {{ $t('landing.closing.choose') }}
        </button>
        <button
          type="button"
          class="press focus-ring h-10 rounded-md border border-line-strong px-4 font-medium hover:border-fg"
          @click="emit('example')"
        >
          {{ $t('landing.closing.example') }}
        </button>
      </div>
    </section>
  </div>
</template>
