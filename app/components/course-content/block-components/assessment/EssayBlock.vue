<script setup lang="ts">
import { h } from 'vue'
import { VFileInput } from 'vuetify/components'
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
const formOptions = computed(() => ({
  readOnly: props.answerBusy,
  vjsfSlots: {
    essayFiles: ({ label, hint }: { label: string; hint: string }) => h(VFileInput, {
      modelValue: files.value,
      'onUpdate:modelValue': (selection: File | File[] | null) => {
        files.value = Array.isArray(selection) ? selection : selection ? [selection] : []
      },
      label,
      hint,
      prependIcon: 'mdi-paperclip',
      persistentHint: true,
      multiple: true,
      showSize: true,
      chips: true,
      variant: 'outlined',
      disabled: props.answerBusy,
    }),
  },
}))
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

    <FormsVjsfForm
      v-if="canAnswer && component.activity_forms?.submission_component"
      v-model="answer"
      :schema="component.activity_forms.submission_component"
      :options="formOptions"
    />
    <div v-else-if="showAnswerKey" class="d-flex flex-wrap ga-2">
      <VChip size="small" variant="tonal" prepend-icon="mdi-text-box-outline">Written answer</VChip>
      <VChip v-if="attachmentsAllowed" size="small" variant="tonal" prepend-icon="mdi-paperclip">File upload</VChip>
    </div>
  </section>
</template>

<style scoped>
.essay { display: grid; gap: 16px; }
.essay-copy { white-space: pre-wrap; overflow-wrap: anywhere; }
.model-answer { border: 1px solid rgba(var(--v-theme-primary), 0.25); background: rgba(var(--v-theme-primary), 0.06); border-radius: 12px; padding: 14px 16px; }
.model-answer summary { cursor: pointer; }
</style>
