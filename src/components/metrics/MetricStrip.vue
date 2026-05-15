<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useDashboardStore } from '../../stores/dashboard'
import { formatCompactNumber, formatInteger, formatLatency } from '../../utils/format'

const store = useDashboardStore()
const { kpis, liveState } = storeToRefs(store)

const cards = computed(() => [
  {
    label: 'P99 latency',
    value: formatLatency(kpis.value.p99Latency),
    detail: 'Tail response pressure',
    tone:
      kpis.value.p99Latency > 140
        ? 'danger'
        : kpis.value.p99Latency > 95
          ? 'warn'
          : 'ok',
    progress: Math.min(100, (kpis.value.p99Latency / 220) * 100),
  },
  {
    label: 'Effective RPS',
    value: formatCompactNumber(kpis.value.rps),
    detail: 'Derived from throughput',
    tone: 'accent',
    progress: Math.min(100, (kpis.value.rps / 120) * 100),
  },
  {
    label: 'Error budget',
    value: `${kpis.value.errorBudget.toFixed(1)}%`,
    detail: 'Remaining resilience envelope',
    tone:
      kpis.value.errorBudget < 40
        ? 'danger'
        : kpis.value.errorBudget < 70
          ? 'warn'
          : 'ok',
    progress: kpis.value.errorBudget,
  },
  {
    label: 'Active nodes',
    value: formatInteger(kpis.value.activeNodes),
    detail: 'Estimated fleet footprint',
    tone: 'accent',
    progress: Math.min(100, (kpis.value.activeNodes / 220) * 100),
  },
])
</script>

<template>
  <section class="metric-strip">
    <article
      v-for="card in cards"
      :key="card.label"
      class="metric-card"
      :data-tone="card.tone"
    >
      <div class="metric-card__topline">
        <span>{{ card.label }}</span>
        <span v-if="liveState" class="live-pulse" />
      </div>
      <strong class="metric-card__value">{{ card.value }}</strong>
      <p class="metric-card__detail">{{ card.detail }}</p>
      <div class="metric-card__meter">
        <span :style="{ width: `${card.progress}%` }" />
      </div>
    </article>
  </section>
</template>
