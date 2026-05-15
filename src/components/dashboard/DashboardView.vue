<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useDashboardStore } from '../../stores/dashboard'
import { useStreamController } from '../../composables/useStreamController'
import PanelCard from '../layout/PanelCard.vue'
import DashboardHeader from './DashboardHeader.vue'
import MetricStrip from '../metrics/MetricStrip.vue'
import ChartInlineControls from '../controls/ChartInlineControls.vue'
import WindowSegmentControl from '../controls/WindowSegmentControl.vue'
import LiveCompositeChart from '../charts/LiveCompositeChart.vue'
import ThroughputHistogram from '../charts/ThroughputHistogram.vue'
import CandlestickPanel from '../charts/CandlestickPanel.vue'
import HeatmapPanel from '../charts/HeatmapPanel.vue'
import RadarPanel from '../charts/RadarPanel.vue'
import ActivityFeed from '../feed/ActivityFeed.vue'

useStreamController()

const store = useDashboardStore()
const {
  candles,
  datasetVisibility,
  heatmap,
  mainChart,
  radarPoint,
  streamSourceLabel,
  theme,
  windowedSeries,
} = storeToRefs(store)

const pointCount = computed(() => windowedSeries.value.length)
</script>

<template>
  <main class="dashboard-shell">
    <DashboardHeader />

    <MetricStrip />

    <section class="dashboard-grid dashboard-grid--primary">
      <PanelCard
        class="dashboard-grid__span-2 panel-card--chart"
        eyebrow="Primary visualization"
        title="Composite telemetry surface"
        :subtitle="`${streamSourceLabel} · 1m klines mapped to telemetry. Controls tune projection and series.`"
      >
        <template #header-center>
          <WindowSegmentControl />
        </template>
        <template #actions>
          <span class="panel-meta panel-meta--tabular">{{ pointCount }} pts</span>
        </template>
        <div class="chart-surface">
          <ChartInlineControls />
          <LiveCompositeChart
            :data="windowedSeries"
            :theme="theme"
            :variant="mainChart"
            :visibility="datasetVisibility"
          />
        </div>
      </PanelCard>

      <PanelCard
        eyebrow="Distribution"
        title="Throughput histogram"
        subtitle="Recent request mass grouped into a compact scanline."
      >
        <ThroughputHistogram :data="windowedSeries" :theme="theme" />
      </PanelCard>
    </section>

    <section class="dashboard-grid dashboard-grid--secondary">
      <PanelCard
        eyebrow="Market proxy"
        title="Latency candles"
        subtitle="Synthetic candlestick representation of pressure swings."
      >
        <CandlestickPanel :candles="candles" :theme="theme" />
      </PanelCard>

      <PanelCard
        eyebrow="Topology stress"
        title="Regional heatmap"
        subtitle="Multi-zone saturation signature fed by CPU, memory, and error pressure."
      >
        <HeatmapPanel :matrix="heatmap" :theme="theme" />
      </PanelCard>

      <PanelCard
        eyebrow="Instant profile"
        title="Cluster radar"
        subtitle="Normalized snapshot of the latest fleet state across five dimensions."
      >
        <RadarPanel :point="radarPoint" :theme="theme" />
      </PanelCard>
    </section>

    <PanelCard
      eyebrow="Live activity"
      title="Streaming event feed"
      subtitle="Newest entries first, virtualized for steady performance during sustained updates."
    >
      <ActivityFeed />
    </PanelCard>
  </main>
</template>
