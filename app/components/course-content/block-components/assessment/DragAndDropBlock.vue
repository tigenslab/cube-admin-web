<script setup lang="ts">
import type { UnitBlockComponent } from '~/types/course-resources'
import { contentText } from '~/utils/block-component-content'
import AssessmentPrompt from './AssessmentPrompt.vue'

const props = defineProps<{ component: UnitBlockComponent }>()
const answers = computed(() => {
  const choices = props.component.content?.choices_array
  return Array.isArray(choices) ? choices.map(row => contentText(row?.choice_text)).filter(Boolean) : []
})
</script>

<template>
  <section class="drag-drop" :class="{ 'drag-drop--side': component.content?.answers_position === 'right' }">
    <AssessmentPrompt :question="component.content?.question_text" />
    <div class="answer-bank">
      <h4 class="text-subtitle-2 font-weight-medium">Answer bank</h4>
      <ul v-if="answers.length" class="answer-bank-list">
        <li v-for="(answer, index) in answers" :key="index" class="answer-bank-option">{{ answer }}</li>
      </ul>
      <p v-else class="mt-2 text-body-2 text-medium-emphasis">No answer options have been added.</p>
    </div>
  </section>
</template>

<style scoped>
.drag-drop { display: grid; align-items: start; gap: 16px; }
.answer-bank { padding: 14px 16px; min-width: 0; border: 1px solid rgba(var(--v-theme-primary), 0.2); border-radius: 12px; background: rgba(var(--v-theme-primary), 0.05); }
.answer-bank-list { display: flex; flex-wrap: wrap; gap: 8px; list-style: none; padding: 0; margin-top: 10px; }
.answer-bank-option { padding: 5px 11px; min-width: 0; max-width: 100%; border: 1px solid rgba(var(--v-theme-primary), 0.22); border-radius: 8px; background: rgb(var(--v-theme-surface)); white-space: pre-wrap; overflow-wrap: anywhere; }
@media (min-width: 960px) {
  .drag-drop--side { grid-template-columns: minmax(0, 1fr) minmax(180px, 35%); }
}
</style>
