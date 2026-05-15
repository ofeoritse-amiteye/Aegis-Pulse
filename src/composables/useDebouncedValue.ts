import { onUnmounted, ref, watch, type Ref } from 'vue'

export function useDebouncedValue<T>(source: Ref<T>, delay = 160) {
  const debounced = ref(source.value) as Ref<T>
  let timer: number | undefined

  watch(
    source,
    (value) => {
      if (timer) {
        window.clearTimeout(timer)
      }
      timer = window.setTimeout(() => {
        debounced.value = value
      }, delay)
    },
    { immediate: true },
  )

  onUnmounted(() => {
    if (timer) {
      window.clearTimeout(timer)
    }
  })

  return debounced
}
