<script setup lang="ts">
import type { UnitBlockComponent } from '~/types/course-resources'
import { contentText } from '~/utils/block-component-content'
import AssessmentPrompt from './AssessmentPrompt.vue'

const props = defineProps<{ component: UnitBlockComponent; showAnswerKey?: boolean }>()
const statements = computed(() => {
  const choices = props.component.content?.choices_array
  return Array.isArray(choices) ? choices.flatMap(row => {
    const text = contentText(row?.choice_text)
    return text ? [{ text, correct: row?.choice_correct }] : []
  }) : []
})
</script>

<template>
  <section class="true-false">
    <AssessmentPrompt :question="component.content?.question_text" />
    <ol v-if="statements.length" class="statement-list" aria-label="Statements">
      <li v-for="(statement, index) in statements" :key="index" class="statement-row">
        <span class="statement-text">{{ statement.text }}</span>
        <VChip
          v-if="showAnswerKey && typeof statement.correct === 'boolean'"
          :color="statement.correct ? 'success' : 'error'"
          :prepend-icon="statement.correct ? 'mdi-check' : 'mdi-close'"
          :aria-label="statement.correct ? 'Answer: True' : 'Answer: False'"
          variant="tonal"
          size="small"
        >{{ statement.correct ? 'True' : 'False' }}</VChip>
      </li>
    </ol>
    <p v-else class="text-body-2 text-medium-emphasis">No statements have been added.</p>
  </section>
</template>

<style scoped>
.true-false, .statement-list { display: grid; gap: 12px; }
.statement-list { padding-inline-start: 1.75rem; }
.statement-row { border: 1px solid rgba(var(--v-theme-on-surface), 0.16); border-radius: 12px; padding: 10px 14px; }
.statement-row::marker { color: rgba(var(--v-theme-on-surface), 0.65); font-weight: 600; }
.statement-text { white-space: pre-wrap; overflow-wrap: anywhere; }
.statement-row > :deep(.v-chip) { margin-inline-start: 10px; }
</style>
