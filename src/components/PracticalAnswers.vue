<script setup lang="ts">
import { event } from '@/copy'
import PickSeatLink from './PickSeatLink.vue'
</script>

<template>
  <section class="answers" aria-labelledby="answers-title">
    <h2 id="answers-title" class="wide">{{ event.answersTitle }}</h2>
    <dl>
      <div v-for="item in event.answers" :key="item.question" class="row">
        <dt>{{ item.question }}</dt>
        <dd class="answer">{{ item.answer }}</dd>
        <dd class="detail">{{ item.detail }}</dd>
      </div>
    </dl>
    <PickSeatLink />
  </section>
</template>

<style scoped>
.answers {
  padding: var(--pad-answers);
  background: var(--white);
  color: var(--ink);
}
h2 {
  max-width: 12em;
  margin: 0 0 56px;
  font-size: var(--size-section);
  font-weight: 800;
  line-height: 1;
  text-wrap: balance;
}
dl {
  margin: 0 0 var(--space-40);
  border-bottom: 1px solid var(--line);
}
.row {
  display: grid;
  grid-template-columns: 1fr 2fr;
  gap: var(--space-8) var(--space-40);
  padding: var(--space-28) 0;
  border-top: 1px solid var(--line);
}
dt {
  grid-row: span 2;
  font-size: 17px;
  font-weight: 600;
}
dd {
  margin: 0;
}
.answer {
  font-size: var(--size-answer);
  font-weight: 650;
  line-height: 1.28;
  letter-spacing: -0.018em;
}
.detail {
  color: var(--mute);
}
@container app (max-width: 760px) {
  h2 {
    margin-bottom: var(--space-40);
  }
  .row {
    grid-template-columns: 1fr;
    padding: var(--space-20) 0;
  }
  dt {
    grid-row: auto;
    color: var(--mute);
    font-size: 16px;
  }
  .pick {
    display: flex;
  }
}
</style>
