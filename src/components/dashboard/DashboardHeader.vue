<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useTimeClock } from '../../composables/useTimeClock'
import { useDashboardStore } from '../../stores/dashboard'
import {
  formatCompactNumber,
  formatMetricValue,
  formatRelativeTick,
  formatTimeRangeLabel,
} from '../../utils/format'

const store = useDashboardStore()
const { connectionLabel, lastTickAt, latestPoint, malformedCount, streamPaused, theme, timeRange } =
  storeToRefs(store)
const { formattedDate, formattedTime, now, source } = useTimeClock()

const liveBadges = computed(() => [
  connectionLabel.value,
  formatTimeRangeLabel(timeRange.value),
  malformedCount.value
    ? `${malformedCount.value} rejects (safe)`
    : 'Schema validation healthy',
])

const heroMetrics = computed(() => {
  if (!latestPoint.value) {
    return [
      { label: 'Latency', value: 'Awaiting' },
      { label: 'Throughput', value: 'Awaiting' },
      { label: 'Error rate', value: 'Awaiting' },
      { label: 'Fleet load', value: 'Awaiting' },
    ]
  }

  return [
    {
      label: 'Latency',
      value: formatMetricValue('latency', latestPoint.value.latency),
    },
    {
      label: 'Throughput',
      value: formatCompactNumber(latestPoint.value.throughput),
    },
    {
      label: 'Error rate',
      value: formatMetricValue('errorRate', latestPoint.value.errorRate),
    },
    {
      label: 'Fleet load',
      value: formatMetricValue('fleetLoad', latestPoint.value.fleetLoad * 100),
    },
  ]
})

const timeSourceLabel = computed(() => {
  if (source.value === 'public') return 'Clock synced to public UTC'
  if (source.value === 'local') return 'Local clock fallback'
  return 'Clock sync warming up'
})

const freshness = computed(() => formatRelativeTick(lastTickAt.value, now.value))
</script>

<template>
  <header class="hero-grid">
    <section class="hero-copy">
      <p class="hero-kicker">Aegis Pulse / real-time observability platform</p>
      <h1 class="hero-title">Streaming telemetry command center</h1>
      <p class="hero-description">
        A production-style analytics surface for synthetic edge telemetry, built
        to feel alive under load with validated frames, resilient transport
        behavior, and high-frequency chart updates.
      </p>

      <div class="hero-badges">
        <span v-for="badge in liveBadges" :key="badge" class="hero-badge">
          {{ badge }}
        </span>
      </div>

      <div class="hero-snapshot">
        <div v-for="item in heroMetrics" :key="item.label" class="hero-snapshot__item">
          <span>{{ item.label }}</span>
          <strong>{{ item.value }}</strong>
        </div>
      </div>
    </section>

    <aside class="hero-console">
      <div class="hero-console__topline">
        <div>
          <span class="control-label">Local operator clock</span>
          <strong class="hero-console__time">{{ formattedTime }}</strong>
          <span class="hero-console__date">{{ formattedDate }}</span>
        </div>
        <button class="theme-switch" type="button" @click="store.toggleTheme()">
          {{ theme === 'dark' ? 'Switch to light' : 'Switch to dark' }}
        </button>
      </div>

      <div class="hero-console__stack">
        <div class="hero-console__signal">
          <span class="control-label">Transport status</span>
          <strong>{{ connectionLabel }}</strong>
          <small>{{ streamPaused ? 'User paused ingestion while keeping the transport open.' : freshness }}</small>
        </div>
        <div class="hero-console__signal">
          <span class="control-label">Time source</span>
          <strong>{{ timeSourceLabel }}</strong>
          <small>Used to keep timestamps coherent during reconnects.</small>
        </div>
      </div>
    </aside>
  </header>
</template>
