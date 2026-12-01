<script setup lang="ts">
// The cleaning visual of the start page: a ticket whose name, phone and email
// are placeholders once `cleaned` is true (the parent decides when, usually when
// the visual scrolls into view; with reduced motion it starts cleaned).
defineProps<{ cleaned: boolean }>()
const VALUES = [
  { key: 'name', type: 'NAME', token: '[NAME_1]' },
  { key: 'phone', type: 'PHONE', token: '[PHONE_1]' },
  { key: 'email', type: 'EMAIL', token: '[EMAIL_1]' },
] as const
</script>

<template>
  <div
    class="self-center rounded-md border border-line bg-surface p-5 text-md leading-7"
  >
    <i18n-t
      keypath="landing.how.clean.ticket"
      tag="p"
    >
      <template
        v-for="item in VALUES"
        :key="item.key"
        #[item.key]
      >
        <RedactionToken
          v-if="cleaned"
          :placeholder="item.token"
          motion="wipe"
        />
        <span
          v-else
          class="rounded-sm bg-pending px-0.5 text-on-pending underline decoration-pending-line decoration-1 underline-offset-4"
        >{{ $t(`example.values.${item.key}`) }}</span>
      </template>
    </i18n-t>
    <p class="mt-4 text-sm text-fg-muted">
      {{ $t('landing.how.clean.found') }}. {{ $t('landing.how.example') }}
    </p>
  </div>
</template>
