// The size of a panel or card over the map, for the map camera and the controls around it.
import { onBeforeUnmount, onMounted, type Ref } from 'vue'

export interface Box {
  width: number
  height: number
}

/** Reports the box at once and after each change, and null when the component goes. */
export function useBox(root: Readonly<Ref<HTMLElement | null>>, report: (box: Box | null) => void) {
  let observer: ResizeObserver | null = null
  onMounted(() => {
    const element = root.value!
    // offsetWidth and not the bounding box: the element may still be sliding in.
    // Hidden behind the suggestions it has no size, and the map must not move for that.
    const measure = () => {
      const { offsetWidth: width, offsetHeight: height } = element
      if (width) report({ width, height })
    }
    observer = new ResizeObserver(measure)
    observer.observe(element)
    measure()
  })
  onBeforeUnmount(() => {
    observer?.disconnect()
    report(null)
  })
}
