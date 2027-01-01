<script setup lang="ts" generic="T extends string | number">
// A button that opens a list to choose from: an ARIA listbox. The focus is on the options while it
// is open and returns to the button. The list opens inside the nearest positioned ancestor.
import { nextTick, onBeforeUnmount, ref, useId, useTemplateRef } from 'vue'

export interface MenuOption<V> {
  value: V
  label: string
  /** More about the option, on the right. */
  details?: string[]
  /** Listed, but it cannot be chosen. */
  disabled?: boolean
}

const props = defineProps<{
  /** What is chosen here, such as "Sıra". */
  name: string
  /** On the button. */
  text: string
  options: MenuOption<T>[]
  current?: T | null
  /** The button stays, and keeps the focus, but the list does not open. */
  disabled?: boolean
}>()
const emit = defineEmits<{ choose: [value: T] }>()

/** Letters typed within this time belong together, as in "12". */
const TYPING = 500

const id = useId()
const root = useTemplateRef('root')
const trigger = useTemplateRef('trigger')
const list = useTemplateRef('list')
const open = ref(false)
const active = ref(0)
const left = ref(0)
let typed = ''
let typedAt = 0

const focusTrigger = () => trigger.value?.focus({ preventScroll: true })

function show() {
  if (props.disabled || !props.options.length) return
  const current = props.options.findIndex((option) => option.value === props.current)
  const first = props.options.findIndex((option) => !option.disabled)
  open.value = true
  document.addEventListener('keydown', onKeydown, true)
  document.addEventListener('pointerdown', onPointerdown, true)
  window.addEventListener('popstate', onBack)
  void nextTick(() => {
    place()
    goTo(current >= 0 ? current : Math.max(0, first))
  })
}

/** Under the button, moved to the left when it would leave the box. */
function place() {
  const box = list.value?.offsetParent
  if (!box || !trigger.value) return
  const edge = parseFloat(getComputedStyle(box).paddingLeft) || 0
  const start = trigger.value.getBoundingClientRect().left - box.getBoundingClientRect().left
  left.value = Math.max(edge, Math.min(start, box.clientWidth - edge - list.value!.offsetWidth))
}

function hide() {
  open.value = false
  typed = ''
  document.removeEventListener('keydown', onKeydown, true)
  document.removeEventListener('pointerdown', onPointerdown, true)
  window.removeEventListener('popstate', onBack)
}
onBeforeUnmount(hide)

function goTo(index: number) {
  active.value = Math.min(props.options.length - 1, Math.max(0, index))
  list.value?.querySelectorAll<HTMLElement>('[role=option]')[active.value]?.focus()
}

async function choose(option: MenuOption<T> | undefined) {
  if (!option || option.disabled) return
  hide()
  focusTrigger()
  emit('choose', option.value)
  // The seat panel takes the focus when it opens. Here the next selector is the next step.
  await nextTick()
  focusTrigger()
}

/** One spelling for I, ı, İ and i, so that every keyboard finds "I Blok". */
const plain = (text: string) => text.toLocaleLowerCase('tr').replaceAll('ı', 'i')

/** To the next option that starts with the typed text, or has a word that does, as 7 in "Sıra 7". */
function find(key: string) {
  const now = Date.now()
  typed = now - typedAt < TYPING ? typed + plain(key) : plain(key)
  typedAt = now
  // One letter again and again goes through its options.
  const text =
    [...typed].every((letter) => letter === typed[0]) && !/\d/.test(typed) ? typed[0]! : typed
  const { length } = props.options
  const from = text.length > 1 ? active.value : active.value + 1
  const order = Array.from({ length }, (_, i) => (from + i) % length)
  const label = (index: number) => plain(props.options[index]!.label)
  const match =
    order.find((index) => label(index).startsWith(text)) ??
    order.find((index) =>
      label(index)
        .split(' ')
        .some((word) => word.startsWith(text)),
    )
  if (match !== undefined) goTo(match)
}

// On the document and first, so that Esc closes the menu and no layer under it.
function onKeydown(e: KeyboardEvent) {
  if (e.altKey || e.ctrlKey || e.metaKey) return
  if (e.key === 'Tab') {
    // On from the button, not from the option that disappears.
    hide()
    return focusTrigger()
  }
  const isTyping = !!typed && Date.now() - typedAt < TYPING
  if (e.key === 'Escape') {
    hide()
    focusTrigger()
  } else if (e.key === 'ArrowDown') goTo(active.value + 1)
  else if (e.key === 'ArrowUp') goTo(active.value - 1)
  else if (e.key === 'Home') goTo(0)
  else if (e.key === 'End') goTo(props.options.length - 1)
  else if (e.key === 'Enter' || (e.key === ' ' && !isTyping)) {
    if (!e.repeat) void choose(props.options[active.value])
  } else if (e.key.length === 1) find(e.key)
  else return
  e.preventDefault()
  e.stopPropagation()
}

/** Back takes the list along with the section, also when the button stays (ADR-19). */
function onBack() {
  const hadFocus = !!root.value?.contains(document.activeElement)
  hide()
  if (hadFocus) focusTrigger()
}

function onPointerdown(e: PointerEvent) {
  if (!root.value?.contains(e.target as Node)) hide()
}

function onTriggerKey(e: KeyboardEvent) {
  if (open.value || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return
  e.preventDefault()
  show()
}
</script>

<template>
  <div ref="root" class="select">
    <button
      ref="trigger"
      type="button"
      class="trigger"
      aria-haspopup="listbox"
      :aria-disabled="disabled || undefined"
      :aria-expanded="open"
      :aria-controls="open ? id : undefined"
      :aria-label="text === name ? undefined : `${name}: ${text}`"
      @click="open ? hide() : show()"
      @keydown="onTriggerKey"
    >
      <span class="text">{{ text }}</span>
      <svg class="caret" viewBox="0 0 10 6" aria-hidden="true">
        <path d="m1 1 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" />
      </svg>
    </button>
    <ul
      v-if="open"
      :id="id"
      ref="list"
      class="list"
      role="listbox"
      tabindex="-1"
      :aria-label="name"
      :style="{ left: `${left}px` }"
    >
      <li
        v-for="(option, i) in options"
        :key="option.value"
        role="option"
        :tabindex="i === active ? 0 : -1"
        :aria-selected="option.value === current"
        :aria-disabled="option.disabled || undefined"
        @click="choose(option)"
      >
        <span>{{ option.label }}</span>
        <span v-if="option.details?.length" class="details">
          <span v-for="detail in option.details" :key="detail">{{ detail }}</span>
        </span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.select {
  display: flex;
  min-width: 0;
}
.trigger {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-width: 0;
  height: var(--chip-height);
  padding: 0 var(--space-8);
  border: 0;
  border-radius: var(--radius-chip);
  background: none;
  color: var(--white);
  font: 600 14px / 1 var(--font);
  white-space: nowrap;
  cursor: pointer;
}
.trigger:hover,
.trigger[aria-expanded='true'] {
  background: var(--glass-hover);
}
.trigger[aria-disabled='true'] {
  background: none;
  color: var(--step-off-text);
  cursor: default;
}
.caret {
  flex: none;
  width: 9px;
  height: 6px;
}
.list {
  position: absolute;
  top: calc(100% - var(--space-12));
  width: max-content;
  min-width: 132px;
  max-width: calc(100% - 2 * var(--pad-venue));
  /* Cuts an option in half, as a sign that there are more. */
  max-height: min(380px, 100dvh - 120px);
  margin: 0;
  padding: var(--space-4);
  overflow: auto;
  overscroll-behavior: contain;
  border-radius: var(--radius-button);
  background: var(--night);
  box-shadow:
    inset 0 0 0 1px var(--glass-line),
    var(--shadow-toast);
  color: var(--white);
  font-size: 15px;
  font-weight: 550;
  list-style: none;
}
li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-24);
  min-height: 44px;
  padding: var(--space-4) var(--space-12);
  border-radius: var(--radius-stepper);
  line-height: 1.3;
  white-space: nowrap;
  cursor: pointer;
}
li:hover,
li[aria-selected='true'] {
  background: var(--option);
}
li:focus-visible {
  outline-offset: -3px;
}
li[aria-disabled='true'] {
  background: none;
  color: var(--sold-label);
  cursor: default;
}
.details {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  font-size: 13.5px;
}
.details > :nth-child(2) {
  color: var(--on-dark-secondary);
}
</style>
