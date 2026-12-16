<script setup lang="ts">
import type { UnitBlockComponent } from '~/types/course-resources'
import { contentText } from '~/utils/block-component-content'

const props = defineProps<{
  component: UnitBlockComponent
  canAnswer?: boolean
  showAnswerKey?: boolean
  answerBusy?: boolean
}>()
const answer = defineModel<Record<string, unknown>>('answer', { default: () => ({}) })
const files = defineModel<File[]>('files', { default: () => [] })
const question = computed(() => contentText(props.component.content?.question_text))
const modelAnswer = computed(() => props.showAnswerKey ? contentText(props.component.content?.model_answer) : '')
const attachmentsAllowed = computed(() => {
  const options = props.component.content?.answer_options
  return !Array.isArray(options) || options.includes('attach_files')
})
const writtenAnswer = computed({
  get: () => typeof answer.value.answer === 'string' ? answer.value.answer : '',
  set: (text: string) => { answer.value = { ...answer.value, answer: text ?? '' } },
})
</script>

<template>
  <section class="essay">
    <div>
      <h3 class="text-subtitle-2 text-medium-emphasis">Essay question</h3>
      <p class="mt-1 text-body-1 essay-copy">{{ question || 'No question has been added yet.' }}</p>
    </div>

    <details v-if="modelAnswer" class="model-answer">
      <summary class="text-subtitle-2 font-weight-medium">Model answer</summary>
      <p class="mt-3 text-body-2 essay-copy">{{ modelAnswer }}</p>
    </details>

    <div v-if="canAnswer" class="essay-response">
      <VTextarea
        v-model="writtenAnswer"
        label="Your written answer"
        rows="5"
        auto-grow
        variant="outlined"
        :disabled="answerBusy"
      />
      <VFileInput
        v-if="attachmentsAllowed"
        v-model="files"
        label="Attach files"
        prepend-icon="mdi-paperclip"
        hint="Up to 5 files, 3 MB total."
        persistent-hint
        multiple
        show-size
        chips
        variant="outlined"
        :disabled="answerBusy"
      />
    </div>
    <div v-else-if="showAnswerKey" class="d-flex flex-wrap ga-2">
      <VChip size="small" variant="tonal" prepend-icon="mdi-text-box-outline">Written answer</VChip>
      <VChip v-if="attachmentsAllowed" size="small" variant="tonal" prepend-icon="mdi-paperclip">File upload</VChip>
    </div>
  </section>
</template>

<style scoped>
.essay, .essay-response { display: grid; gap: 16px; }
.essay-copy { white-space: pre-wrap; overflow-wrap: anywhere; }
.model-answer { border: 1px solid rgba(var(--v-theme-primary), 0.25); background: rgba(var(--v-theme-primary), 0.06); border-radius: 12px; padding: 14px 16px; }
.model-answer summary { cursor: pointer; }
</style>
