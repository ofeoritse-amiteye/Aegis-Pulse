<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useDebouncedValue } from '../../composables/useDebouncedValue'
import { useVirtualFeed } from '../../composables/useVirtualFeed'
import { useDashboardStore } from '../../stores/dashboard'
import type { Severity } from '../../types'
import { formatFeedTimestamp } from '../../utils/format'

const ROW_HEIGHT = 72

const store = useDashboardStore()
const { activity, activitySearch, activitySeverity, malformedCount } = storeToRefs(store)

const searchModel = computed({
  get: () => activitySearch.value,
  set: (value: string) => store.setActivitySearch(value),
})

const severityModel = computed({
  get: () => activitySeverity.value,
  set: (value: Severity | 'all') => store.setActivitySeverity(value),
})

const debouncedSearch = useDebouncedValue(activitySearch, 140)
const containerRef = ref<HTMLElement | null>(null)

const filteredRows = computed(() => {
  const query = debouncedSearch.value.trim().toLowerCase()
  return activity.value.filter((row) => {
    if (activitySeverity.value !== 'all' && row.severity !== activitySeverity.value) {
      return false
    }
    if (!query) return true
    return (
      row.message.toLowerCase().includes(query) ||
      row.source.toLowerCase().includes(query)
    )
  })
})

const rowCount = computed(() => filteredRows.value.length)
const virtual = useVirtualFeed({
  containerRef,
  count: rowCount,
  itemHeight: ROW_HEIGHT,
  overscan: 10,
})

const visibleRows = computed(() =>
  filteredRows.value.slice(virtual.startIndex.value, virtual.endIndex.value),
)
const totalHeight = computed(() => virtual.totalHeight.value)
const offsetY = computed(() => virtual.offsetY.value)

const showBackToTop = computed(() => virtual.scrollTop.value > 80)
const isNearTop = computed(() => virtual.scrollTop.value < 40)

let lastSearch = activitySearch.value
let lastSeverity = activitySeverity.value

watch(rowCount, (next, previous) => {
  const container = containerRef.value
  const filtersChanged =
    lastSearch !== activitySearch.value || lastSeverity !== activitySeverity.value

  if (container && next > previous && !filtersChanged && !isNearTop.value) {
    container.scrollTop += (next - previous) * ROW_HEIGHT
  }

  lastSearch = activitySearch.value
  lastSeverity = activitySeverity.value
})

watch([activitySearch, activitySeverity], () => {
  lastSearch = activitySearch.value
  lastSeverity = activitySeverity.value
  virtual.scrollToTop()
})

function severityClass(severity: Severity) {
  return `severity-pill severity-pill--${severity}`
}
</script>

<template>
  <div class="activity-feed">
    <div class="activity-toolbar">
      <input
        v-model="searchModel"
        class="activity-input"
        type="search"
        placeholder="Search source or event message"
      />

      <select v-model="severityModel" class="activity-select">
        <option value="all">All severities</option>
        <option value="info">Info</option>
        <option value="warn">Warn</option>
        <option value="error">Error</option>
        <option value="critical">Critical</option>
      </select>

      <div class="activity-meta">
        <span>{{ filteredRows.length }} visible</span>
        <span>
          {{
            malformedCount
              ? `${malformedCount} malformed frames removed`
              : 'No malformed frames in current session'
          }}
        </span>
      </div>
    </div>

    <div class="activity-table">
      <div class="activity-table__header">
        <span>Time</span>
        <span>Severity</span>
        <span>Source</span>
        <span>Event</span>
      </div>

      <div ref="containerRef" class="activity-table__viewport">
        <div
          class="activity-table__spacer"
          :style="{ height: `${totalHeight}px` }"
        >
          <div v-if="!filteredRows.length" class="activity-table__empty">
            No activity matches the current filter.
          </div>

          <div
            v-for="(row, index) in visibleRows"
            :key="row.id"
            class="activity-row"
            :style="{
              transform: `translateY(${offsetY + index * ROW_HEIGHT}px)`,
            }"
          >
            <span class="activity-row__time">{{ formatFeedTimestamp(row.ts) }}</span>
            <span :class="severityClass(row.severity)">{{ row.severity }}</span>
            <span class="activity-row__source">{{ row.source }}</span>
            <span class="activity-row__message">{{ row.message }}</span>
          </div>
        </div>

        <button
          v-if="showBackToTop"
          class="activity-jump"
          type="button"
          @click="virtual.scrollToTop()"
        >
          Jump to latest
        </button>
      </div>
    </div>
  </div>
</template>
