import { computed, onMounted, onUnmounted, ref } from 'vue'
import { formatClockDate, formatClockTime } from '../utils/format'
import {
  getPublicSyncedTime,
  getTimeSyncSource,
  subscribePublicTimeSync,
} from '../services/timeSync'

export function useTimeClock() {
  const now = ref(getPublicSyncedTime())
  const source = ref(getTimeSyncSource())
  let intervalId: number | undefined
  let unsubscribe = () => {}

  onMounted(() => {
    now.value = getPublicSyncedTime()
    source.value = getTimeSyncSource()
    intervalId = window.setInterval(() => {
      now.value = getPublicSyncedTime()
    }, 250)
    unsubscribe = subscribePublicTimeSync(() => {
      source.value = getTimeSyncSource()
      now.value = getPublicSyncedTime()
    })
  })

  onUnmounted(() => {
    if (intervalId) {
      window.clearInterval(intervalId)
    }
    unsubscribe()
  })

  return {
    formattedDate: computed(() => formatClockDate(now.value)),
    formattedTime: computed(() => formatClockTime(now.value)),
    now,
    source,
  }
}
