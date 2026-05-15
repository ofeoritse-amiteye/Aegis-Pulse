# Aegis Pulse

A production-style real-time data visualization platform built with Vue 3, TypeScript, Vite, Pinia, ECharts, and Zod. By default it streams **live BTC/USDT market data** from the public [Binance API](https://binance-docs.github.io/apidocs/spot/en/) (REST bootstrap + WebSocket, no API key). An optional mock simulator is available for offline demos.

## Highlights

- Live Binance public feed (1m klines + trades) with reconnect backoff; optional mock simulator via `VITE_DATA_SOURCE=mock`
- Smooth live charts for line, area, bar, candlestick, heatmap, and radar views
- Live KPI cards, searchable activity feed, dataset toggles, pause and resume, and time-range switching
- Defensive payload validation and sanitization before any frame reaches UI state
- Responsive layout for desktop, tablet, and mobile
- Dark and light themes with a more premium command-center visual treatment

## Setup

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal, usually `http://localhost:5173`.

### Other scripts

```bash
npm run build
npm run preview
npm run lint
```

## Architecture

### Core flow

`BinanceMarketStream (or StreamSimulator) -> parseTickPayload -> useStreamController -> Pinia store -> computed slices -> Vue components -> ECharts panels`

### Folder structure

| Path | Responsibility |
| --- | --- |
| `src/services/streamSimulator.ts` | Mock real-time transport with heartbeat frames, malformed message injection, reconnect attempts, jitter, and packet drops |
| `src/services/schemas.ts` | Zod validation for stream envelopes and tick payloads |
| `src/services/sanitize.ts` | Sanitizes string content before it enters the activity feed |
| `src/services/timeSync.ts` | Syncs the display clock to public UTC with graceful local fallback |
| `src/stores/dashboard.ts` | Central Pinia store for series buffers, feed state, controls, theme, connection metadata, and KPI rollups |
| `src/composables/useStreamController.ts` | Lifecycle wiring, requestAnimationFrame batching, stream cleanup, and status mapping |
| `src/composables/useVirtualFeed.ts` | Lightweight virtualization for the activity feed |
| `src/components/charts/*` | Reusable chart wrappers and chart-specific visualizations powered by ECharts |
| `src/components/controls/*` | Dashboard controls for time range, chart mode, dataset visibility, and stream pause or resume |
| `src/components/feed/*` | Searchable and filtered live activity feed |

## State management strategy

- Pinia is used as the single source of truth for streaming data, feed items, chart controls, connection state, and theme.
- Ring buffers cap `series`, `candles`, and `activity` so memory usage does not grow without bound.
- Derived slices such as `windowedSeries`, `latestPoint`, `radarPoint`, and `connectionLabel` are exposed as computed store values to keep component logic small and reusable.
- Theme preference is persisted in `localStorage` so the operator experience carries across reloads.

## Real-time streaming approach

This project uses a mocked streaming generator instead of a real backend socket so the entire platform can be demoed locally with production-like behavior.

### Why this approach

- It satisfies the requirement for real-time data without needing external infrastructure
- It still exercises the parts that matter most for frontend engineering:
  - streaming ingestion
  - reconnection behavior
  - payload validation
  - malformed data handling
  - continuous chart rendering

### Transport behavior

- Tick interval: about every `420ms`
- Heartbeat interval: every `15s`
- Random drop rate: `3%`
- Random malformed frame injection to validate resilience
- Exponential reconnect backoff capped at `30s`

## Rendering optimization decisions

- Incoming validated ticks are buffered in `useStreamController` and flushed into the store with `requestAnimationFrame` to avoid noisy state churn.
- Series, candle, and feed buffers are capped to prevent memory leaks and long-session slowdowns.
- The main time-series chart uses ECharts with animation disabled and sampling-friendly line settings to keep updates smooth under continuous ingestion.
- The activity feed uses manual virtualization with fixed row heights, overscan, and scroll anchoring so new items can arrive without re-rendering hundreds of DOM nodes.
- Heavy chart work is isolated in reusable chart components, and the chart wrapper owns its own resize lifecycle to avoid leaking observers or chart instances.

## Error handling and resilience

- All envelopes and tick payloads are validated with Zod before ingestion
- Malformed frames are counted and dropped safely
- Feed messages are sanitized before rendering
- Connection states are surfaced as `connecting`, `open`, `reconnecting`, `error`, and `closed`
- Time sync falls back to the local clock if the public UTC endpoint is unavailable
- Stream and timer cleanup happens on component unmount to avoid leaked intervals, animation frames, and observers

## UX notes

- The dashboard supports dark and light themes
- Charts resize for tablet and mobile layouts
- The feed is searchable and filterable by severity
- Dataset toggles let operators reduce visual noise during inspection
- Pause freezes ingestion without destroying the underlying transport simulation

## Trade-offs

- The stream is simulated rather than backed by an actual WebSocket server. This keeps the repo self-contained, but a real backend would still be needed for production.
- ECharts is used for every visualization to keep the chart stack consistent. That simplifies the architecture, though it trades away some library diversity.
- The activity feed uses a custom virtualizer instead of a table library. This reduces dependencies and gives tighter control over scroll behavior, but it means more handcrafted UI logic.

## Requirement mapping

- Real-time updates: streaming simulator plus live KPI, chart, and feed updates
- Line, bar, and area charts: main composite telemetry chart
- Real-time metric cards: KPI strip with live indicators
- Activity feed: searchable virtualized event feed with severity filters
- Interactive controls: time windows, chart mode switching, dataset toggles, pause and resume
- Error resilience: Zod validation, sanitization, malformed frame dropping, reconnect states, and clock fallback
- Responsive UI: dashboard grids collapse cleanly for tablet and mobile

## License

MIT
