<script setup lang="ts">
import type { UnitBlockComponent } from '~/types/course-resources'
import MultipleChoiceQuestion from '../../MultipleChoiceQuestion.vue'

defineProps<{ component: UnitBlockComponent; canAnswer?: boolean; showAnswerKey?: boolean }>()
const answer = defineModel<Record<string, unknown>>('answer', { default: () => ({}) })
</script>

<template>
  <MultipleChoiceQuestion
    v-model:answer="answer"
    :component="component"
    :can-answer="canAnswer"
    :show-answer-key="showAnswerKey"
    assessment
  />
</template>
