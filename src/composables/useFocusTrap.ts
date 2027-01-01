// Keeps Tab inside a dialog, panel, sheet or overlay, and gives the focus back when it closes.
import { nextTick, onBeforeUnmount, watch, type Ref } from 'vue'

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

/** The open ones, newest last: only that one holds Tab, as with Compare over the suggestions. */
const stack: symbol[] = []

/**
 * Active while `container` is in the DOM. The container needs tabindex="-1".
 * `fallback` gets the focus on close when nothing had it before, as after opening a page.
 * While `isModal` is false, Tab may leave, and the focus only returns on close if it is still inside.
 */
export function useFocusTrap(
  container: Ref<HTMLElement | null>,
  fallback?: () => HTMLElement | null | undefined,
  isModal: () => boolean = () => true,
) {
  let active: HTMLElement | null = null
  let returnTo: HTMLElement | null = null
  const id = Symbol()

  const focusable = () => [...active!.querySelectorAll<HTMLElement>(FOCUSABLE)]

  function onKeydown(e: KeyboardEvent) {
    if (e.key !== 'Tab' || !active || stack.at(-1) !== id || !isModal()) return
    const items = focusable()
    const first = items[0]
    const last = items[items.length - 1]
    if (!first || !last) return e.preventDefault()
    const current = document.activeElement
    const outside = !active.contains(current) || current === active
    if (e.shiftKey && (current === first || outside)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && (current === last || outside)) {
      e.preventDefault()
      first.focus()
    }
  }

  function release() {
    if (!active) return
    document.removeEventListener('keydown', onKeydown)
    const current = document.activeElement
    const isElsewhere = current !== document.body && !active.contains(current)
    active = null
    stack.splice(stack.indexOf(id), 1)
    if (isElsewhere && !isModal()) return
    const hadFocus = returnTo?.isConnected && returnTo !== document.body
    ;(hadFocus ? returnTo : fallback?.())?.focus()
  }

  watch(
    container,
    async (element) => {
      release()
      if (!element) return
      returnTo = document.activeElement as HTMLElement | null
      active = element
      stack.push(id)
      document.addEventListener('keydown', onKeydown)
      await nextTick()
      if (active === element) (focusable()[0] ?? element).focus()
    },
    { immediate: true, flush: 'post' },
  )

  onBeforeUnmount(release)
}
