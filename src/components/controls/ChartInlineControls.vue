<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { CHART_OPTIONS, METRIC_META } from '../../constants/dashboard'
import { METRIC_KEYS } from '../../types'
import { useDashboardStore } from '../../stores/dashboard'
import { formatTimeRangeLabel } from '../../utils/format'

const store = useDashboardStore()
const {
  connection,
  connectionLabel,
  datasetVisibility,
  mainChart,
  malformedCount,
  streamMeta,
  streamPaused,
  timeRange,
} = storeToRefs(store)

const statusTone = computed(() => {
  if (streamPaused.value) return 'warn'
  if (connection.value === 'open') return 'ok'
  if (connection.value === 'error') return 'danger'
  return 'neutral'
})

const connectionDetail = computed(() => {
  if (connection.value === 'reconnecting') {
    return `Attempt ${streamMeta.value.attempt}`
  }
  if (connection.value === 'error' && streamMeta.value.lastError) {
    return streamMeta.value.lastError
  }
  return formatTimeRangeLabel(timeRange.value)
})
</script>

<template>
  <div class="chart-inline-controls">
    <div class="chart-inline-controls__group">
      <span class="control-label chart-inline-controls__label">Projection</span>
      <div class="segmented-control segmented-control--dense">
        <button
          v-for="chart in CHART_OPTIONS"
          :key="chart.id"
          class="segmented-control__button"
          :class="{ 'is-active': mainChart === chart.id }"
          type="button"
          @click="store.setMainChart(chart.id)"
        >
          {{ chart.label }}
        </button>
      </div>
    </div>

    <div class="chart-inline-controls__group chart-inline-controls__group--datasets">
      <span class="control-label chart-inline-controls__label">Series</span>
      <div class="dataset-grid dataset-grid--dense">
        <button
          v-for="key in METRIC_KEYS"
          :key="key"
          class="dataset-pill dataset-pill--dense"
          :class="{ 'is-hidden': !datasetVisibility[key] }"
          type="button"
          :aria-pressed="datasetVisibility[key]"
          :title="METRIC_META[key].label"
          @click="store.toggleDataset(key)"
        >
          {{ METRIC_META[key].shortLabel }}
        </button>
      </div>
    </div>

    <div class="chart-inline-controls__tail">
      <div class="status-readout status-readout--compact" :data-tone="statusTone">
        <strong>{{ connectionLabel }}</strong>
        <span>{{ connectionDetail }}</span>
      </div>
      <button
        class="pause-button pause-button--icon"
        type="button"
        :aria-label="streamPaused ? 'Resume stream' : 'Pause stream'"
        @click="store.togglePause()"
      >
        <svg
          v-if="streamPaused"
          class="pause-button__glyph"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M8 5v14l11-7L8 5z" />
        </svg>
        <svg
          v-else
          class="pause-button__glyph"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M6 5h4v14H6V5zm8 0h4v14h-4V5z" />
        </svg>
      </button>
      <span
        class="control-footnote control-footnote--compact"
        :title="
          malformedCount
            ? `${malformedCount} malformed frames dropped safely by the parser`
            : 'Inbound frames passed schema validation'
        "
      >
        {{ malformedCount ? `${malformedCount} rejects` : 'Clean feed' }}
      </span>
    </div>
  </div>
</template>
