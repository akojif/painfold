<script setup lang="ts">
// /demo: the demo report (#130) from a link. The home page's "See the demo
// report" button and the footer lead here; the page loads the stored run on
// the sample, which sends nothing, and shows the report.
definePageMeta({ public: true })
const { t, locale } = useI18n()
const localePath = useLocalePath()
const tagging = useTagging()
useHead({ title: () => t('home.demoPage.title') })
onMounted(async () => {
  await tagging.loadDemo(locale.value === 'de' ? 'de' : 'en', 'large')
  await navigateTo(localePath('/report'), { replace: true })
})
</script>

<template>
  <p
    class="py-16 text-center text-fg-muted"
    aria-live="polite"
  >
    {{ $t('home.demoPage.loading') }}
  </p>
</template>
