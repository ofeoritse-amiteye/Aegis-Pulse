<script setup lang="ts">
import ChartInlineControls from './ChartInlineControls.vue'
import WindowSegmentControl from './WindowSegmentControl.vue'
</script>

<template>
  <div class="control-strip">
    <div class="control-group">
      <span class="control-label">Window</span>
      <WindowSegmentControl />
    </div>
    <ChartInlineControls />
  </div>
</template>
