<script setup lang="ts">
// The paper of both tickets: the view on top, the place below, and a perforated edge between them.
</script>

<template>
  <div class="paper">
    <div class="view"><slot name="view"></slot></div>
    <div class="stub"><slot></slot></div>
  </div>
</template>

<style scoped>
.paper {
  --notch: 11px;
  border-radius: var(--radius-sheet);
  /* Its shadow is not drawn under the box, so the notches show the page. */
  box-shadow: var(--paper-shadow);
}
/* The masks cut half a notch out of each part. Their colour does not matter, only that it is opaque. */
.view {
  position: relative;
  height: var(--view-height);
  overflow: clip;
  border-radius: var(--radius-sheet) var(--radius-sheet) 0 0;
  background: var(--night);
  mask:
    radial-gradient(
        circle at 0 100%,
        transparent var(--notch),
        var(--ink) calc(var(--notch) + 0.5px)
      )
      left / 51% 100% no-repeat,
    radial-gradient(
        circle at 100% 100%,
        transparent var(--notch),
        var(--ink) calc(var(--notch) + 0.5px)
      )
      right / 51% 100% no-repeat;
}
.stub {
  position: relative;
  /* Over the view by a pixel: on the turned ticket the page would show through the seam. */
  margin-top: -1px;
  padding: var(--pad-ticket);
  border-radius: 0 0 var(--radius-sheet) var(--radius-sheet);
  background: var(--white);
  mask:
    radial-gradient(circle at 0 0, transparent var(--notch), var(--ink) calc(var(--notch) + 0.5px))
      left / 51% 100% no-repeat,
    radial-gradient(
        circle at 100% 0,
        transparent var(--notch),
        var(--ink) calc(var(--notch) + 0.5px)
      )
      right / 51% 100% no-repeat;
}
.stub::before {
  position: absolute;
  top: 0;
  right: calc(var(--notch) + 5px);
  left: calc(var(--notch) + 5px);
  border-top: 2px dashed var(--ticket-dash);
  content: '';
}
</style>
