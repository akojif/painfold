<script setup lang="ts">
// The privacy message, once per page (docs/design.md): one line, and the
// proof as small links to the tests and the policy that check it
// (docs/privacy.md, "How we prove it"). No explanation on the page.
const REPO = 'https://github.com/akojif/painfold/blob/main'
const PROOF = [
  { key: 'noRequest', href: `${REPO}/tests/e2e/download.spec.ts` },
  { key: 'hosts', href: `${REPO}/deploy/headers.ts` },
  { key: 'open', href: `${REPO}/docs/privacy.md` },
] as const
</script>

<template>
  <section
    :aria-label="$t('privacy.notice')"
    class="flex flex-col gap-4 border-y border-line py-6 sm:flex-row sm:items-center sm:justify-between sm:gap-8"
  >
    <p class="flex items-start gap-2.5 text-md font-semibold">
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        class="mt-1 size-5 shrink-0 fill-none stroke-current stroke-[1.6]"
        stroke-linecap="round"
        stroke-linejoin="round"
      ><rect
        x="5"
        y="11"
        width="14"
        height="9"
        rx="2"
      /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
      <span>{{ $t('privacy.notice') }} <span class="block font-normal text-fg-muted">{{ $t('privacy.noticeAi') }}</span></span>
    </p>
    <ul class="flex flex-wrap gap-x-6 gap-y-2 text-sm">
      <li
        v-for="item in PROOF"
        :key="item.key"
        class="flex items-center gap-1.5"
      >
        <span class="text-fg-muted">{{ $t(`landing.dir.privacy.proof.${item.key}`) }}</span>
        <a
          :href="item.href"
          target="_blank"
          rel="noopener"
          class="focus-ring rounded-sm text-accent underline decoration-1 underline-offset-4 hover:decoration-2"
        >{{ $t('landing.dir.privacy.checked') }}<span class="sr-only"> {{ $t('nav.newTab') }}</span></a>
      </li>
    </ul>
  </section>
</template>
