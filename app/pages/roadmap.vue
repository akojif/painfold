<script setup lang="ts">
// The roadmap, from the Roadmap board of Francis's design of 2026-12-19: the
// stats band, the four columns (Now, Next, Later, Ideas), the released versions
// as a timeline, and the closing card. The data stays in
// app/utils/roadmap-items.ts; names and summaries are interface text under
// roadmap.items.<id>. Every number on the page is counted from that list.
definePageMeta({ public: true })
const { t, locale } = useI18n()
const { number } = useFormat()
useHead({ title: () => `${t('roadmap.title')}, ${t('app.name')}` })
const arrow = '↗'

const items = shallowRef<readonly RoadmapItem[]>(ROADMAP_ITEMS)

// Development only: /roadmap/?fixture=large shows a long invented roadmap,
// to check the page as it grows. Production builds leave it out.
if (import.meta.dev) {
  const route = useRoute()
  const { mergeLocaleMessage } = useI18n()
  onMounted(async () => {
    if (route.query.fixture !== 'large') return
    const fixture = await import('~~/tests/fixtures/roadmap-large')
    for (const [language, messages] of Object.entries(fixture.messages)) mergeLocaleMessage(language, messages)
    items.value = fixture.items
  })
}

// The app's own version, so a patch release shows here too, not only the versions on the roadmap.
const version = `v${useRuntimeConfig().public.version}`
const releases = computed(() => releasesOf(items.value))
const counts = computed(() => statusCounts(items.value))
/** Dates as the board writes them: 19 Dec 2026, 19. Dez. 2026. */
const shortDate = (iso: string) => new Intl.DateTimeFormat(locale.value === 'de' ? 'de-AT' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso))
const first = computed(() => releases.value.at(-1)?.released)

const allReleases = ref(false)
const openColumns = reactive<Record<string, boolean>>({})
const columnView = (column: Column) => capped(columnOf(items.value, column), COLUMN_CAP, Boolean(openColumns[column]))
const shownReleases = computed(() => capped(releases.value, RELEASES_SHOWN, allReleases.value))
</script>

<template>
  <div class="relative overflow-hidden">
    <div
      aria-hidden="true"
      class="glow pointer-events-none absolute top-[-260px] left-1/2 -ml-[480px] h-[640px] w-[960px] rounded-full"
    />

    <section
      id="top"
      class="relative mx-auto max-w-[1180px] px-6 pt-[clamp(48px,7vw,88px)] pb-14"
    >
      <p class="mb-5 font-mono text-[13px] tracking-[0.06em] text-link">
        {{ $t('roadmap.eyebrow') }}
      </p>
      <div class="flex flex-wrap items-end gap-x-14 gap-y-7">
        <h1 class="min-w-0 flex-[2_1_560px] text-[clamp(44px,6vw,84px)] leading-[0.98] font-semibold tracking-[-0.045em]">
          {{ $t('roadmap.h1a') }}<br><span class="text-fg-muted">{{ $t('roadmap.h1b') }}</span>
        </h1>
        <p class="min-w-0 flex-[1_1_320px] text-[18px] leading-[1.55] text-fg-muted">
          {{ $t('roadmap.lead') }}
        </p>
      </div>
      <dl
        id="roadmap-stats"
        class="glass mt-11 grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] overflow-hidden rounded-[18px]"
      >
        <div class="glass-line border-r px-6 py-[22px]">
          <dt class="font-mono text-[11px] tracking-[0.08em] text-fg-muted">
            {{ $t('roadmap.stats.current') }}
          </dt>
          <dd class="mt-1.5 flex items-center gap-2.5 text-[30px] font-semibold tracking-[-0.03em]">
            <span
              aria-hidden="true"
              class="size-[9px] rounded-full bg-brand"
            />{{ version }}
          </dd>
        </div>
        <div class="glass-line border-r px-6 py-[22px]">
          <dt class="font-mono text-[11px] tracking-[0.08em] text-fg-muted">
            {{ $t('roadmap.stats.releases') }}
          </dt>
          <dd class="mt-1.5 text-[30px] font-semibold tracking-[-0.03em] tabular-nums">
            {{ number(releases.length) }} <span
              v-if="first"
              class="text-[15px] font-medium tracking-normal text-fg-muted"
            >{{ $t('roadmap.stats.since', { date: shortDate(first) }) }}</span>
          </dd>
        </div>
        <div class="glass-line border-r px-6 py-[22px]">
          <dt class="font-mono text-[11px] tracking-[0.08em] text-fg-muted">
            {{ $t('roadmap.stats.inProgress') }}
          </dt>
          <dd class="mt-1.5 text-[30px] font-semibold tracking-[-0.03em] tabular-nums">
            {{ number(counts.inProgress) }}
          </dd>
        </div>
        <div class="glass-line border-r px-6 py-[22px]">
          <dt class="font-mono text-[11px] tracking-[0.08em] text-fg-muted">
            {{ $t('roadmap.stats.planned') }}
          </dt>
          <dd class="mt-1.5 text-[30px] font-semibold tracking-[-0.03em] tabular-nums">
            {{ number(counts.planned) }}
          </dd>
        </div>
        <div class="px-6 py-[22px]">
          <dt class="font-mono text-[11px] tracking-[0.08em] text-fg-muted">
            {{ $t('roadmap.stats.ideas') }}
          </dt>
          <dd class="mt-1.5 text-[30px] font-semibold tracking-[-0.03em] tabular-nums">
            {{ number(counts.idea) }}
          </dd>
        </div>
      </dl>
    </section>

    <section
      id="board"
      class="relative mx-auto max-w-[1180px] px-6 pb-24"
      :aria-label="$t('roadmap.boardLabel')"
    >
      <div class="grid grid-cols-[repeat(auto-fit,minmax(250px,1fr))] items-start gap-4">
        <section
          v-for="column in COLUMNS"
          :key="column"
          :aria-labelledby="`column-${column}`"
          class="glass rounded-[18px] p-[18px]"
          :class="column === 'idea' ? 'border-dashed' : ''"
        >
          <div class="flex items-baseline justify-between px-1 pt-1 pb-3.5">
            <h2
              :id="`column-${column}`"
              class="text-[17px] font-semibold"
            >
              {{ $t(`roadmap.horizons.${column}.name`) }}
            </h2>
            <span class="font-mono text-xs text-fg-muted tabular-nums">{{ number(columnOf(items, column).length) }}</span>
          </div>
          <p class="mx-1 mb-3.5 text-[14px] text-fg-muted">
            {{ $t(`roadmap.horizons.${column}.hint`) }}
          </p>
          <p
            v-if="columnOf(items, column).length === 0"
            class="glass-line rounded-xl border-[1.5px] border-dashed px-3.5 py-[26px] text-center font-mono text-xs text-fg-muted"
          >
            {{ $t('roadmap.empty') }}
          </p>
          <ul
            v-else
            :id="`column-${column}-items`"
            class="flex flex-col gap-2.5"
          >
            <li
              v-for="item in columnView(column).shown"
              :key="item.id"
            >
              <a
                :href="item.link.url"
                target="_blank"
                rel="noopener"
                class="glass-line hint focus-ring flex flex-col gap-1.5 rounded-xl border bg-surface p-3.5 text-fg"
              >
                <h3 class="text-[15px] font-semibold">
                  {{ $t(`roadmap.items.${item.id}.name`) }}
                </h3>
                <span class="text-[14px] leading-[1.5] text-fg-muted">{{ $t(`roadmap.items.${item.id}.summary`) }}</span>
                <span class="font-mono text-xs text-fg-muted">{{ item.link.label }} <span aria-hidden="true">{{ arrow }}</span><span class="sr-only">{{ ` ${$t('nav.newTab')}` }}</span><template v-if="item.id === 'landing'"> · {{ $t('roadmap.parked') }}</template></span>
              </a>
            </li>
          </ul>
          <button
            v-if="columnOf(items, column).length > COLUMN_CAP"
            type="button"
            class="glass-line press-site focus-ring mt-2.5 min-h-10 w-full rounded-[10px] border px-3.5 text-[14px] font-medium text-fg"
            :aria-expanded="Boolean(openColumns[column])"
            :aria-controls="`column-${column}-items`"
            @click="openColumns[column] = !openColumns[column]"
          >
            {{ openColumns[column] ? $t('roadmap.showFewer') : $t('roadmap.showMore', { n: number(columnView(column).more) }) }}
          </button>
        </section>
      </div>
    </section>

    <section
      id="released"
      class="glass-line relative border-t"
      aria-labelledby="roadmap-released"
    >
      <div class="mx-auto flex max-w-[1180px] flex-wrap gap-x-[72px] gap-y-10 px-6 py-24">
        <div class="min-w-0 flex-[1_1_280px]">
          <h2
            id="roadmap-released"
            class="text-[clamp(34px,4vw,50px)] leading-none font-semibold tracking-[-0.045em]"
          >
            {{ $t('roadmap.horizons.released.name') }}
          </h2>
          <p class="mt-4 text-md leading-[1.6] text-fg-muted">
            {{ $t('roadmap.released.lead') }}
          </p>
        </div>
        <div class="min-w-0 flex-[2.4_1_600px]">
          <ol
            id="roadmap-releases"
            class="relative"
          >
            <li
              v-for="(item, index) in shownReleases.shown"
              :key="item.id"
              class="relative grid grid-cols-[88px_minmax(0,1fr)] gap-5 pb-[34px]"
              :class="index >= RELEASES_SHOWN ? 'enter' : ''"
            >
              <div>
                <span
                  class="inline-block rounded-lg border px-[9px] py-[5px] font-mono text-xs font-medium tabular-nums"
                  :class="index === 0 ? 'border-brand bg-brand text-on-brand' : 'glass-line text-fg'"
                >{{ item.version }}</span>
              </div>
              <div class="glass-line relative border-l pl-6">
                <span
                  aria-hidden="true"
                  class="absolute top-2 -left-[5px] size-[9px] rounded-full"
                  :class="index === 0 ? 'bg-brand' : 'bg-line-strong'"
                />
                <p class="mb-1.5 font-mono text-xs text-fg-muted">
                  {{ shortDate(item.released!) }}
                </p>
                <h3 class="mb-1.5 text-[21px] font-semibold tracking-[-0.02em]">
                  {{ $t(`roadmap.items.${item.id}.name`) }}
                </h3>
                <p class="max-w-[620px] text-md leading-[1.6] text-fg-muted">
                  {{ $t(`roadmap.items.${item.id}.summary`) }}
                </p>
                <a
                  :href="item.link.url"
                  target="_blank"
                  rel="noopener"
                  class="focus-ring mt-2.5 inline-flex items-center gap-1.5 rounded-sm font-mono text-[13px] text-fg underline-offset-4 hover:underline"
                >{{ $t('roadmap.released.notes', { version: item.version }) }} <span aria-hidden="true">{{ arrow }}</span><span class="sr-only">{{ ` ${$t('nav.newTab')}` }}</span></a>
              </div>
            </li>
          </ol>
          <button
            v-if="releases.length > RELEASES_SHOWN"
            type="button"
            class="glass glass-line press-site focus-ring ml-[108px] min-h-[46px] rounded-xl border px-5 text-[15px] font-semibold text-fg"
            :aria-expanded="allReleases"
            aria-controls="roadmap-releases"
            @click="allReleases = !allReleases"
          >
            {{ allReleases ? $t('roadmap.released.fewer') : $t('roadmap.released.all', { n: number(releases.length) }) }}
          </button>
        </div>
      </div>
    </section>

    <section class="relative mx-auto max-w-[1180px] px-6 pb-28">
      <div class="glass flex flex-wrap items-center justify-between gap-6 p-[clamp(28px,4vw,44px)]">
        <div class="min-w-0 flex-[1_1_420px]">
          <h2 class="text-[clamp(28px,3.2vw,38px)] leading-[1.05] font-semibold tracking-[-0.04em]">
            {{ $t('roadmap.closing.h2') }}
          </h2>
          <p class="mt-2.5 text-md leading-[1.6] text-fg-muted">
            {{ $t('roadmap.closing.p') }}
          </p>
        </div>
        <div class="flex flex-wrap gap-3">
          <a
            href="https://github.com/akojif/painfold/issues"
            target="_blank"
            rel="noopener"
            class="lift focus-ring inline-flex min-h-[50px] items-center gap-2 rounded-[14px] bg-brand px-[22px] text-md font-semibold text-on-brand"
          >{{ $t('roadmap.closing.suggest') }} <span aria-hidden="true">{{ arrow }}</span><span class="sr-only">{{ ` ${$t('nav.newTab')}` }}</span></a>
          <a
            :href="ROADMAP_URL"
            target="_blank"
            rel="noopener"
            class="glass-line lift focus-ring inline-flex min-h-[50px] items-center gap-2 rounded-[14px] border px-[22px] text-md font-semibold text-fg"
          >{{ $t('roadmap.full') }} <span aria-hidden="true">{{ arrow }}</span><span class="sr-only">{{ ` ${$t('nav.newTab')}` }}</span></a>
        </div>
      </div>
    </section>
  </div>
</template>
