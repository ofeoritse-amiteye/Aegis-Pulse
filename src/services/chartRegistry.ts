import { use } from 'echarts/core'
import { GridComponent, LegendComponent, TooltipComponent, VisualMapComponent } from 'echarts/components'
import { BarChart, CandlestickChart, HeatmapChart, LineChart, RadarChart } from 'echarts/charts'
import { CanvasRenderer } from 'echarts/renderers'

use([
  GridComponent,
  LegendComponent,
  TooltipComponent,
  VisualMapComponent,
  BarChart,
  CandlestickChart,
  HeatmapChart,
  LineChart,
  RadarChart,
  CanvasRenderer,
])
