// Whether an element is on the screen, or within `margin` of it. null until the first report.
import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

export function useInView(element: Ref<HTMLElement | null>, margin = '0px') {
  const inView = ref<boolean | null>(null)
  let observer: IntersectionObserver | null = null
  onMounted(() => {
    observer = new IntersectionObserver(
      (entries) => (inView.value = entries[entries.length - 1]!.isIntersecting),
      { rootMargin: margin },
    )
    observer.observe(element.value!)
  })
  onBeforeUnmount(() => observer?.disconnect())
  return inView
}
