<script setup lang="ts">
import type { UnitBlockComponent } from '~/types/course-resources'
import { isMultipleChoice } from '~/utils/multiple-choice'
import ContentFields from './block-components/ContentFields.vue'
import { blockComponentType } from './block-components/registry'

const props = defineProps<{
  component: UnitBlockComponent
  canAnswer?: boolean
  showAnswerKey?: boolean
  answerBusy?: boolean
}>()
const answer = defineModel<Record<string, unknown>>('answer', { default: () => ({}) })
const files = defineModel<File[]>('files', { default: () => [] })
const definition = computed(() => blockComponentType(props.component.type))
</script>

<template>
  <component
    :is="definition.view"
    v-if="definition?.view && isMultipleChoice(component)"
    v-model:answer="answer"
    :component="component"
    :can-answer="canAnswer"
    :show-answer-key="showAnswerKey"
  />
  <component
    :is="definition.view"
    v-else-if="definition?.view && component.type === 'A:ESS'"
    v-model:answer="answer"
    v-model:files="files"
    :component="component"
    :can-answer="canAnswer"
    :show-answer-key="showAnswerKey"
    :answer-busy="answerBusy"
  />
  <component
    :is="definition.view"
    v-else-if="definition?.view"
    :component="component"
    v-bind="definition.hasAnswerKey ? { showAnswerKey } : {}"
  />
  <ContentFields v-else :content="component.content" />
</template>
