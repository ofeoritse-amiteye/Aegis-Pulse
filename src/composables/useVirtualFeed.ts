import { computed, onMounted, onUnmounted, ref, type Ref } from 'vue'

interface VirtualFeedOptions {
  containerRef: Ref<HTMLElement | null>
  count: Ref<number>
  itemHeight: number
  overscan?: number
}

export function useVirtualFeed({
  containerRef,
  count,
  itemHeight,
  overscan = 8,
}: VirtualFeedOptions) {
  const scrollTop = ref(0)
  const containerHeight = ref(0)

  let resizeObserver: ResizeObserver | null = null
  let currentElement: HTMLElement | null = null

  function measure() {
    containerHeight.value = containerRef.value?.clientHeight ?? 0
  }

  function handleScroll() {
    scrollTop.value = containerRef.value?.scrollTop ?? 0
  }

  onMounted(() => {
    currentElement = containerRef.value
    measure()
    handleScroll()

    if (currentElement) {
      currentElement.addEventListener('scroll', handleScroll, { passive: true })
    }

    if (typeof ResizeObserver !== 'undefined' && currentElement) {
      resizeObserver = new ResizeObserver(() => {
        measure()
      })
      resizeObserver.observe(currentElement)
    }

    window.addEventListener('resize', measure)
  })

  onUnmounted(() => {
    if (currentElement) {
      currentElement.removeEventListener('scroll', handleScroll)
    }
    resizeObserver?.disconnect()
    window.removeEventListener('resize', measure)
  })

  const startIndex = computed(() =>
    Math.max(0, Math.floor(scrollTop.value / itemHeight) - overscan),
  )
  const visibleCount = computed(
    () => Math.ceil(containerHeight.value / itemHeight) + overscan * 2 + 1,
  )
  const endIndex = computed(() =>
    Math.min(count.value, startIndex.value + visibleCount.value),
  )
  const offsetY = computed(() => startIndex.value * itemHeight)
  const totalHeight = computed(() => count.value * itemHeight)

  function scrollToTop() {
    containerRef.value?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return {
    containerHeight,
    endIndex,
    measure,
    offsetY,
    scrollToTop,
    scrollTop,
    startIndex,
    totalHeight,
  }
}
