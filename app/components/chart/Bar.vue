<script setup lang="ts">
// One horizontal bar for a value between 0 and 1, on a track, with an optional
// target line (#141, Charts). Drawn in SVG, so its length is an attribute: pages
// are prerendered and the Content-Security-Policy allows no style attributes.
// The bar is decoration only (aria-hidden): the number is always written next
// to it, in the same row or table cell, so screen readers and colour-blind
// readers get the value as text. Colours come from the chart tokens, checked
// for contrast in light and dark (tests/unit/design-tokens.test.ts):
// - neutral: a magnitude, such as a theme's share in the report;
// - accent: a measured rate, such as accuracy; below its target it turns to
//   danger, and the page says "below target" in words, never by colour alone;
// - jobs, pains, gains: the category colours (docs/design.md), always next to
//   the category's name;
// - brand and muted: the website's bars (the design of 2026-12-19), the found
//   rate in the brand green and the correct rate in the text colour, dimmed.
// thick: the website's 10 px bar with round ends; the workspace keeps 6 px.
const props = withDefaults(defineProps<{ value: number, target?: number, tone?: 'neutral' | 'accent' | 'jobs' | 'pains' | 'gains' | 'brand' | 'muted', thick?: boolean }>(), { tone: 'neutral', thick: false })
const below = computed(() => props.target !== undefined && props.value < props.target)
const width = computed(() => Math.max(0, Math.min(1, props.value)) * 100)
const TONES = { neutral: 'fill-chart-bar', accent: 'fill-accent', jobs: 'fill-jobs', pains: 'fill-pains', gains: 'fill-gains', brand: 'fill-brand', muted: 'fill-fg-muted opacity-55' } as const
const height = computed(() => (props.thick ? 10 : 6))
const fill = computed(() => (below.value ? 'fill-danger' : TONES[props.tone]))
</script>

<template>
  <svg
    :viewBox="`0 0 100 ${height}`"
    preserveAspectRatio="none"
    aria-hidden="true"
    focusable="false"
    class="block w-full overflow-visible"
    :class="thick ? 'h-2.5' : 'h-1.5'"
    :data-value="value"
  >
    <rect
      width="100"
      :height="height"
      :rx="thick ? 5 : 1"
      class="fill-chart-track"
    />
    <rect
      :width="width"
      :height="height"
      :rx="thick ? 5 : 1"
      :class="fill"
    />
    <line
      v-if="target !== undefined"
      :x1="target * 100"
      :x2="target * 100"
      y1="-2"
      :y2="height + 2"
      vector-effect="non-scaling-stroke"
      class="stroke-fg-muted"
      stroke-width="1"
    />
  </svg>
</template>
