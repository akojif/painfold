<script setup lang="ts">
// Privacy and imprint, from the Privacy & imprint board of Francis's design of
// 2026-12-19. The facts were checked against docs/privacy.md and the code: the
// storage table lists every key the app writes (the theme, the language, the
// four provider keys and the custom patterns when "Remember on this device" is
// ticked, the name model's cache, the router's scroll position). The imprint
// is the short disclosure under § 25 MedienG for a small non-commercial site
// (Francis's decision of 2026-12-19). "Last updated" is the release date.
definePageMeta({ public: true })
const { t, locale } = useI18n()
const localePath = useLocalePath()
// The name model's download size comes from the served files (nuxt.config.ts), so a new runtime cannot make it wrong.
const { number } = useFormat()
const { downloadBytes } = useRuntimeConfig().public
const modelSize = computed(() => number(Math.round(downloadBytes / 1_000_000)))
useHead({ title: () => `${t('imprint.title')}, ${t('app.name')}` })
// The controller's name and contact are the same in every language, so they are not in the locale files.
const controller = { name: 'Francis Akoji', email: 'hello@painfold.com' }
const UPDATED = '2026-12-19'
const updated = computed(() => new Date(UPDATED).toLocaleDateString(locale.value === 'de' ? 'de-AT' : 'en-GB', { year: 'numeric', month: 'long', day: 'numeric' }))
const SECTIONS = ['controller', 'files', 'hosting', 'storage', 'ai', 'limits', 'rights', 'legal'] as const
const ROWS = ['theme', 'language', 'key', 'patterns', 'model', 'scroll'] as const
const HOSTS = ['api.anthropic.com', 'api.openai.com', 'api.x.ai', 'api.mistral.ai'] as const
const CARDS = [
  { key: 'file', icon: 'M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z M14 3v5h5 M9.5 14.5l5 0' },
  { key: 'cookies', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M5.6 5.6l12.8 12.8' },
  { key: 'ai', icon: 'M5 12h14 M13 6l6 6-6 6' },
  { key: 'host', icon: 'M4 15a4 4 0 014-4 5 5 0 019.6 1.5A3.5 3.5 0 0117 19H8a4 4 0 01-4-4z' },
] as const
</script>

<template>
  <div class="relative overflow-hidden">
    <div
      aria-hidden="true"
      class="glow pointer-events-none absolute top-[-260px] left-1/2 -ml-[480px] h-[640px] w-[960px] rounded-full"
    />

    <section
      id="top"
      class="relative mx-auto max-w-[1180px] px-6 pt-[clamp(48px,7vw,88px)] pb-12"
    >
      <p class="mb-5 font-mono text-[13px] tracking-[0.06em] text-link">
        {{ $t('imprint.eyebrow') }}
      </p>
      <div class="flex flex-wrap items-end gap-x-14 gap-y-7">
        <h1 class="min-w-0 flex-[2_1_560px] text-[clamp(44px,6vw,80px)] leading-[0.98] font-semibold tracking-[-0.045em]">
          {{ $t('imprint.h1a') }}<br><span class="text-fg-muted">{{ $t('imprint.h1b') }}</span>
        </h1>
        <p class="min-w-0 flex-[1_1_320px] text-[18px] leading-[1.55] text-fg-muted">
          {{ $t('imprint.lead') }}
        </p>
      </div>
      <div class="mt-11 grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
        <div
          v-for="card in CARDS"
          :key="card.key"
          class="glass rounded-[18px] p-6"
        >
          <span
            aria-hidden="true"
            class="glass-line grid size-10 place-items-center rounded-[12px] border bg-surface text-fg"
          >
            <svg
              viewBox="0 0 24 24"
              class="size-5 fill-none stroke-current stroke-[1.7]"
              stroke-linecap="round"
              stroke-linejoin="round"
            ><path :d="card.icon" /></svg>
          </span>
          <b class="mt-3.5 block text-[17px] font-semibold">{{ $t(`imprint.cards.${card.key}.h`) }}</b>
          <p class="mt-1.5 text-[15px] leading-[1.5] text-fg-muted">
            {{ $t(`imprint.cards.${card.key}.p`) }}
          </p>
        </div>
      </div>
    </section>

    <div class="relative mx-auto flex max-w-[1180px] flex-wrap gap-12 px-6 pt-10 pb-28">
      <nav
        :aria-label="$t('imprint.toc.label')"
        class="flex-[1_1_220px]"
      >
        <p class="mb-3.5 font-mono text-[11px] tracking-[0.08em] text-fg-muted">
          {{ $t('imprint.toc.eyebrow') }}
        </p>
        <ol class="glass-line flex flex-col gap-0.5 border-l">
          <li
            v-for="section in SECTIONS"
            :key="section"
          >
            <a
              :href="`#${section}`"
              class="focus-ring -ml-px flex min-h-9 items-center border-l-2 border-transparent pl-4 text-[14px] text-fg-muted transition-colors duration-200 hover:border-brand hover:text-fg"
            >{{ $t(`imprint.${section}.h`) }}</a>
          </li>
        </ol>
      </nav>

      <div class="min-w-0 flex-[999_1_640px] [&_section]:glass-line [&_section]:mb-12 [&_section]:scroll-mt-6 [&_section]:border-b [&_section]:pb-12 [&_section:last-child]:mb-0 [&_section:last-child]:border-b-0 [&_h2]:mb-3.5 [&_h2]:text-[28px] [&_h2]:font-semibold [&_h2]:tracking-[-0.035em] [&_p]:mb-3 [&_p]:max-w-[720px] [&_p]:text-md [&_p]:leading-[1.7] [&_p]:text-fg-muted [&_p_b]:font-semibold [&_p_b]:text-fg [&_a]:text-link [&_a]:underline-offset-4 hover:[&_a]:underline">
        <section id="controller">
          <h2>{{ $t('imprint.controller.h') }}</h2>
          <i18n-t
            keypath="imprint.controller.p1"
            tag="p"
          >
            <template #name>
              <b>{{ controller.name }}</b>
            </template>
            <template #email>
              <a
                :href="`mailto:${controller.email}`"
                class="focus-ring rounded-sm"
              >{{ controller.email }}</a>
            </template>
          </i18n-t>
          <p>{{ $t('imprint.controller.p2') }}</p>
        </section>

        <section id="files">
          <h2>{{ $t('imprint.files.h') }}</h2>
          <p>{{ $t('imprint.files.p1') }}</p>
          <i18n-t
            keypath="imprint.files.p2"
            tag="p"
          >
            <template #link>
              <a
                href="https://github.com/akojif/painfold/blob/main/docs/privacy.md"
                target="_blank"
                rel="noopener"
                class="focus-ring rounded-sm"
              >{{ $t('imprint.files.link') }}<span class="sr-only">{{ ` ${$t('nav.newTab')}` }}</span></a>
            </template>
          </i18n-t>
        </section>

        <section id="hosting">
          <h2>{{ $t('imprint.hosting.h') }}</h2>
          <i18n-t
            keypath="imprint.hosting.p1"
            tag="p"
          >
            <template #host>
              <b>{{ $t('imprint.hosting.host') }}</b>
            </template>
          </i18n-t>
          <p>{{ $t('imprint.hosting.p2') }}</p>
          <i18n-t
            keypath="imprint.hosting.p3"
            tag="p"
          >
            <template #link>
              <a
                href="/llms.txt"
                class="focus-ring rounded-sm font-mono text-[14px]"
              >{{ $t('imprint.hosting.llms') }}</a>
            </template>
          </i18n-t>
        </section>

        <section id="storage">
          <h2>{{ $t('imprint.storage.h') }}</h2>
          <p>{{ $t('imprint.storage.p') }}</p>
          <div class="glass mt-[18px] overflow-x-auto rounded-[16px]">
            <table class="w-full min-w-[560px] border-collapse text-[14px]">
              <thead>
                <tr>
                  <th class="glass-line border-b px-[18px] py-3 text-left font-mono text-[11px] font-medium tracking-[0.06em] text-fg-muted uppercase">
                    {{ $t('imprint.storage.what') }}
                  </th>
                  <th class="glass-line border-b px-[18px] py-3 text-left font-mono text-[11px] font-medium tracking-[0.06em] text-fg-muted uppercase">
                    {{ $t('imprint.storage.where') }}
                  </th>
                  <th class="glass-line border-b px-[18px] py-3 text-left font-mono text-[11px] font-medium tracking-[0.06em] text-fg-muted uppercase">
                    {{ $t('imprint.storage.when') }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in ROWS"
                  :key="row"
                >
                  <td class="border-t border-line px-[18px] py-3 align-top">
                    {{ $t(`imprint.storage.rows.${row}.what`, { size: modelSize }) }}
                  </td>
                  <td class="border-t border-line px-[18px] py-3 align-top font-mono text-xs">
                    {{ $t(`imprint.storage.rows.${row}.where`) }}
                  </td>
                  <td class="border-t border-line px-[18px] py-3 align-top">
                    {{ $t(`imprint.storage.rows.${row}.when`) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="mt-3.5">
            {{ $t('imprint.storage.never') }}
          </p>
        </section>

        <section id="ai">
          <h2>{{ $t('imprint.ai.h') }}</h2>
          <p>{{ $t('imprint.ai.p1') }}</p>
          <div class="mt-4 flex flex-wrap gap-2 font-mono">
            <span
              v-for="host in HOSTS"
              :key="host"
              class="glass-line inline-flex items-center rounded-[8px] border px-2.5 py-1.5 text-xs font-medium"
            >{{ host }}</span>
            <span class="inline-flex items-center rounded-[8px] border border-brand px-2.5 py-1.5 text-xs font-medium">{{ $t('imprint.ai.ollama') }}</span>
          </div>
          <p class="mt-4">
            {{ $t('imprint.ai.p2') }}
          </p>
        </section>

        <section id="limits">
          <h2>{{ $t('imprint.limits.h') }}</h2>
          <ul class="flex max-w-[720px] list-disc flex-col gap-2.5 pl-5 text-md leading-[1.7] text-fg-muted">
            <li><b class="font-semibold text-fg">{{ $t('imprint.limits.extensions') }}</b>{{ $t('imprint.limits.extensionsText') }}</li>
            <li><b class="font-semibold text-fg">{{ $t('imprint.limits.device') }}</b>{{ $t('imprint.limits.deviceText') }}</li>
            <li>
              <b class="font-semibold text-fg">{{ $t('imprint.limits.details') }}</b>{{ $t('imprint.limits.detailsText') }}<NuxtLink
                :to="localePath('/accuracy')"
                class="focus-ring rounded-sm"
              >{{ $t('imprint.limits.measured') }}</NuxtLink>
            </li>
          </ul>
        </section>

        <section id="rights">
          <h2>{{ $t('imprint.rights.h') }}</h2>
          <i18n-t
            keypath="imprint.rights.p1"
            tag="p"
          >
            <template #email>
              <a
                :href="`mailto:${controller.email}`"
                class="focus-ring rounded-sm"
              >{{ controller.email }}</a>
            </template>
          </i18n-t>
          <i18n-t
            keypath="imprint.rights.p2"
            tag="p"
          >
            <template #authority>
              <b>{{ $t('imprint.rights.authority') }}</b>
            </template>
            <template #link>
              <a
                href="https://www.dsb.gv.at"
                target="_blank"
                rel="noopener"
                class="focus-ring rounded-sm"
              >{{ $t('imprint.rights.link') }}<span class="sr-only">{{ ` ${$t('nav.newTab')}` }}</span></a>
            </template>
          </i18n-t>
        </section>

        <section id="legal">
          <h2>{{ $t('imprint.legal.h') }}</h2>
          <p class="mb-[18px] font-mono text-xs">
            {{ $t('imprint.legal.sub') }}
          </p>
          <div class="glass overflow-hidden rounded-[16px]">
            <dl class="grid grid-cols-[minmax(150px,220px)_minmax(0,1fr)] [&_dd]:border-t [&_dd]:border-line [&_dd]:px-5 [&_dd]:py-3.5 [&_dd]:text-[15px] [&_dd:first-of-type]:border-t-0 [&_dt]:border-t [&_dt]:border-line [&_dt]:px-5 [&_dt]:py-3.5 [&_dt]:text-[14px] [&_dt]:text-fg-muted [&_dt:first-of-type]:border-t-0">
              <dt>{{ $t('imprint.legal.owner') }}</dt><dd>{{ controller.name }}</dd>
              <dt>{{ $t('imprint.legal.based') }}</dt><dd>{{ $t('imprint.legal.basedValue') }}</dd>
              <dt>{{ $t('imprint.legal.contact') }}</dt><dd>
                <a
                  :href="`mailto:${controller.email}`"
                  class="focus-ring rounded-sm"
                >{{ controller.email }}</a>
              </dd>
              <dt>{{ $t('imprint.legal.purpose') }}</dt><dd>{{ $t('imprint.legal.purposeValue') }}</dd>
              <dt>{{ $t('imprint.legal.direction') }}</dt><dd>{{ $t('imprint.legal.directionValue') }}</dd>
              <dt>{{ $t('imprint.legal.source') }}</dt><dd>
                <a
                  href="https://github.com/akojif/painfold"
                  target="_blank"
                  rel="noopener"
                  class="focus-ring rounded-sm"
                >{{ $t('imprint.legal.sourceValue') }}<span class="sr-only">{{ ` ${$t('nav.newTab')}` }}</span></a> · {{ $t('imprint.legal.license') }}
              </dd>
            </dl>
          </div>
          <p class="mt-[18px]">
            {{ $t('imprint.legal.notice') }}
          </p>
          <p class="font-mono text-xs">
            {{ $t('imprint.legal.updated', { date: updated }) }}
          </p>
        </section>
      </div>
    </div>
  </div>
</template>
