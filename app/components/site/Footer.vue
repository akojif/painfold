<script setup lang="ts">
// The website's footer, from Francis's design of 2026-12-19: the mark and the
// tagline, the bytes pill, three columns of links, the bottom line with the
// language switch, and the giant clipped wordmark.
/** The wordmark is lowercase by design and the same in every language; the arrow marks links that leave the site. */
const brand = 'painfold'
const arrow = '↗'
const localePath = useLocalePath()
const route = useRoute()
const { t } = useI18n()
const { sentBytes } = useNetworkLog()
const { number } = useFormat()
const home = computed(() => localePath('/'))
const onHome = computed(() => route.path === home.value)
const section = (id: string) => (onHome.value ? `#${id}` : `${home.value}#${id}`)
const columns = computed(() => [
  { heading: t('site.footer.product'), links: [
    { href: section('tour'), label: t('site.nav.tour') },
    { href: section('profile'), label: t('site.nav.profile') },
    { href: localePath('/demo'), label: t('site.footer.demo') },
    { href: localePath('/roadmap'), label: t('site.nav.roadmap') },
  ] },
  { heading: t('site.footer.trust'), links: [
    { href: section('privacy'), label: t('site.footer.leaves') },
    { href: localePath('/accuracy'), label: t('site.footer.accuracy') },
    { href: localePath('/self-host'), label: t('site.nav.selfHost') },
    { href: localePath('/imprint'), label: t('site.footer.imprint') },
  ] },
  { heading: t('site.footer.openSource'), external: true, links: [
    { href: 'https://github.com/akojif/painfold', label: 'GitHub' },
    { href: 'https://github.com/akojif/painfold/releases', label: t('site.footer.releases') },
    { href: 'https://github.com/akojif/painfold/issues', label: t('site.footer.issue') },
    { href: 'https://github.com/akojif/painfold/blob/HEAD/LICENSE', label: t('site.footer.licence') },
  ] },
])
const bytes = computed(() => t('site.footer.sent', { n: number(sentBytes.value) }, sentBytes.value))
</script>

<template>
  <footer
    class="glass-line relative border-t bg-surface"
    data-toast-avoid
  >
    <div class="mx-auto max-w-[1240px] px-6 pt-[72px] pb-8">
      <div class="flex flex-wrap gap-x-16 gap-y-12">
        <div class="max-w-[380px] min-w-0 flex-[1_1_300px]">
          <a
            :href="home"
            class="focus-ring inline-flex items-center gap-3 rounded-md text-[22px] font-bold tracking-[-0.03em] text-fg"
            :aria-label="$t('site.home')"
          >
            <SiteBrandMark :size="32" />
            <span>{{ brand }}</span>
          </a>
          <p class="mt-3 mb-[18px] text-[15px] leading-[1.6] text-fg-muted">
            {{ $t('site.footer.tagline') }}
          </p>
          <span class="glass-line inline-flex items-center gap-2 rounded-full border px-3 py-[7px] font-mono text-xs text-fg-muted">
            <span
              aria-hidden="true"
              class="size-[7px] rounded-full bg-brand"
            />{{ bytes }}
          </span>
        </div>
        <nav
          :aria-label="$t('footer.label')"
          class="grid min-w-0 flex-[2_1_560px] grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-7"
        >
          <div
            v-for="column in columns"
            :key="column.heading"
          >
            <p class="mb-2.5 font-mono text-[11px] tracking-[0.08em] text-fg uppercase">
              {{ column.heading }}
            </p>
            <ul class="m-0 list-none p-0">
              <li
                v-for="link in column.links"
                :key="link.href"
              >
                <a
                  :href="link.href"
                  :target="column.external ? '_blank' : undefined"
                  :rel="column.external ? 'noopener' : undefined"
                  class="focus-ring inline-flex min-h-8 items-center rounded-sm text-[14px] text-fg-muted hover:text-fg"
                >{{ link.label }}<template v-if="column.external">{{ ' ' }}<span aria-hidden="true">{{ arrow }}</span><span class="sr-only">{{ ` ${$t('nav.newTab')}` }}</span></template></a>
              </li>
            </ul>
          </div>
        </nav>
      </div>
      <div class="glass-line mt-12 flex flex-wrap justify-between items-center gap-x-6 gap-y-3 border-t pt-5 font-mono text-xs text-fg-muted">
        <span>{{ $t('site.footer.copyright') }}</span>
        <span>{{ $t('site.footer.notAdvice') }}</span>
        <div class="flex items-center gap-4">
          <LanguageToggle plain />
          <ThemeToggle site />
        </div>
      </div>
    </div>
    <div
      aria-hidden="true"
      class="h-[clamp(64px,11vw,160px)] overflow-hidden"
    >
      <div class="mx-auto max-w-[1240px] px-6 text-center text-[clamp(96px,18vw,262px)] leading-[0.82] font-bold tracking-[-0.065em] whitespace-nowrap text-line select-none">
        <span class="ml-[0.065em]">{{ brand }}</span><span class="text-brand">{{ '.' }}</span>
      </div>
    </div>
  </footer>
</template>
