<script setup lang="ts">
// The website's header, from Francis's design of 2026-12-19: one glass card
// with the mark, the main navigation, the bytes counter, GitHub, the language
// group, the theme button and "Open Painfold". Shown on every page outside the
// working flow; the workspace keeps its own top bar.
/** The wordmark is lowercase by design and the same in every language. */
const brand = 'painfold'
const localePath = useLocalePath()
const route = useRoute()
const { t } = useI18n()
// The section links point into the home page; on the home page itself they are anchors.
const home = computed(() => localePath('/'))
const onHome = computed(() => route.path === home.value || route.path === `${home.value}/`.replace('//', '/'))
const section = (id: string) => (onHome.value ? `#${id}` : `${home.value}#${id}`)
const items = computed(() => [
  { href: section('tour'), label: t('site.nav.tour') },
  { href: section('profile'), label: t('site.nav.profile') },
  { href: section('privacy'), label: t('site.nav.privacy') },
  { href: localePath('/accuracy'), label: t('site.nav.accuracy'), current: route.path.includes('/accuracy') },
  { href: localePath('/roadmap'), label: t('site.nav.roadmap'), current: route.path.includes('/roadmap') },
  { href: localePath('/self-host'), label: t('site.nav.selfHost'), current: route.path.includes('/self-host') },
])
</script>

<template>
  <header class="relative z-20 mx-auto w-full max-w-[1240px] px-6 pt-[18px]">
    <div class="glass flex flex-wrap items-center gap-2 rounded-2xl py-2.5 pr-3 pl-5">
      <a
        :href="home"
        class="focus-ring flex items-center gap-2.5 rounded-md text-[19px] font-bold tracking-[-0.02em] text-fg"
        :aria-label="$t('site.home')"
      >
        <SiteBrandMark />
        <span>{{ brand }}</span>
      </a>
      <nav
        :aria-label="$t('site.nav.label')"
        class="glass-line flex flex-wrap max-md:hidden max-xl:order-last max-xl:mt-1 max-xl:basis-full max-xl:border-t max-xl:pt-2 xl:ml-4 xl:border-l xl:pl-3"
      >
        <a
          v-for="item in items"
          :key="item.href"
          :href="item.href"
          :aria-current="item.current ? 'page' : undefined"
          class="focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-[10px] px-2.5 text-[14px] font-medium text-fg-muted transition-colors duration-150 hover:bg-tint hover:text-fg"
          :class="item.current ? 'bg-tint text-fg' : ''"
        >{{ item.label }}</a>
      </nav>
      <div class="flex-1" />
      <OutboundIndicator site />
      <a
        href="https://github.com/akojif/painfold"
        target="_blank"
        rel="noopener"
        class="focus-ring grid size-10 place-items-center rounded-[10px] text-fg-muted transition-colors duration-150 hover:bg-tint hover:text-fg"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          class="size-[18px] fill-current"
        ><path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" /></svg>
        <span class="sr-only">{{ `${$t('site.github')} ${$t('nav.newTab')}` }}</span>
      </a>
      <LanguageToggle site />
      <SiteThemeToggle />
      <NuxtLink
        :to="localePath('/app')"
        class="focus-ring inline-flex min-h-11 items-center rounded-xl bg-fg px-4 text-[14px] font-semibold text-canvas"
      >
        {{ $t('site.open') }}
      </NuxtLink>
    </div>
  </header>
</template>
