<script setup lang="ts">
import type { UnitBlockComponent } from '~/types/course-resources'
import { multipleChoiceField, multipleChoiceOptions, selectedMultipleChoiceIds } from '~/utils/multiple-choice'
import { contentText } from '~/utils/block-component-content'

const props = defineProps<{
  component: UnitBlockComponent
  canAnswer?: boolean
  showAnswerKey?: boolean
  assessment?: boolean
}>()

const answer = defineModel<Record<string, unknown>>('answer', { default: () => ({}) })

const answerField = computed(() => multipleChoiceField(props.component))
const submissionSchema = computed(() => {
  const schema = props.component.activity_forms?.submission_component
  const field = answerField.value
  const options = field?.items?.oneOf
  if (!props.canAnswer || props.showAnswerKey || !schema || !field || !options?.length) return
  return {
    ...schema,
    properties: {
      ...schema.properties,
      selected_choice_ids: {
        ...field,
        items: {
          ...field.items,
          oneOf: options.map((option, index) => ({ ...option, title: contentText(option.title) || `Option ${index + 1}` })),
        },
      },
    },
  }
})
const question = computed(() => contentText(props.component.content?.question_text) || 'Multiple choice question')
const authoredChoices = computed(() => {
  const rows = props.component.content?.choices_array
  const values = Array.isArray(rows) ? rows : []
  return values.flatMap((row, index) => typeof row?.choice_text === 'string' && row.choice_text.trim()
    ? [{ id: String(index), label: row.choice_text, correct: row.choice_correct === true }]
    : [])
})
const choices = computed(() => {
  const rows = !props.showAnswerKey && answerField.value
    ? multipleChoiceOptions(props.component)
    : authoredChoices.value
  return rows.map(({ id, label }, index) => ({ id, label: contentText(label) || `Option ${index + 1}` }))
})

const selected = computed(() => props.showAnswerKey
  ? authoredChoices.value.filter(choice => choice.correct).map(choice => choice.id)
  : selectedMultipleChoiceIds(props.component, answer.value))

</script>

<template>
  <fieldset class="mcq" :class="{ 'mcq--assessment': assessment }">
    <legend class="mcq-question text-subtitle-1 font-weight-medium">
      <span v-if="assessment" class="d-block text-subtitle-2 text-medium-emphasis">Question</span>
      {{ question }}
    </legend>
    <p v-if="!choices.length" class="mt-2 text-body-2 text-medium-emphasis">No answer choices have been added.</p>
    <FormsVjsfForm v-else-if="submissionSchema" v-model="answer" class="mcq-form mt-3" :schema="submissionSchema" />
    <div v-else class="mcq-choices">
      <VCheckbox
        v-for="choice in choices"
        :key="choice.id"
        :model-value="selected.includes(choice.id)"
        :label="choice.label"
        disabled
        class="mcq-choice"
        :class="{ 'mcq-choice--selected': selected.includes(choice.id) }"
        density="compact"
        hide-details
        color="primary"
      />
    </div>
    <div v-if="showAnswerKey && selected.length && assessment" class="mcq-answer-key mt-3 text-body-2">
      <VIcon icon="mdi-check-circle-outline" size="18" aria-hidden="true" />
      <span>Checked options are marked correct.</span>
    </div>
    <p v-else-if="showAnswerKey && selected.length" class="mt-2 text-caption text-medium-emphasis">Checked options are marked correct.</p>
  </fieldset>
</template>

<style scoped>
.mcq { min-inline-size: 0; border: 0; padding: 0; }
.mcq-choices { display: grid; gap: 8px; margin-top: 8px; }
.mcq-choice { border: 1px solid rgba(var(--v-theme-on-surface), 0.16); border-radius: 10px; padding: 2px 12px; }
.mcq-choice :deep(.v-label), .mcq-form :deep(.v-label) { white-space: pre-line; overflow-wrap: anywhere; }
.mcq-form :deep(.v-selection-control-group) { display: grid; gap: 8px; margin-top: 8px; }
.mcq-form :deep(.v-checkbox) { border: 1px solid rgba(var(--v-theme-on-surface), 0.16); border-radius: 10px; padding: 2px 12px; }
.mcq-form :deep(.v-selection-control--dirty) { color: rgb(var(--v-theme-primary)); }
.mcq--assessment .mcq-question { white-space: pre-wrap; overflow-wrap: anywhere; }
.mcq--assessment .mcq-choices { gap: 10px; }
.mcq--assessment .mcq-choice { padding: 5px 14px; border-radius: 12px; }
.mcq--assessment .mcq-choice--selected { border-color: rgba(var(--v-theme-primary), 0.5); background: rgba(var(--v-theme-primary), 0.07); }
.mcq-answer-key { display: flex; align-items: center; gap: 8px; color: rgb(var(--v-theme-primary)); }
</style>
