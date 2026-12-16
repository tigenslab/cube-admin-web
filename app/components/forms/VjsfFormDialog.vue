<script setup lang="ts" generic="Model extends Record<string, any> = Record<string, any>">
import type { ApiFormSchema, ApiNewForm } from '~/types/api-form'

const props = withDefaults(defineProps<{
  modelValue: boolean
  title: string
  loadKey?: string | number | null
  loadForm?: () => Promise<{ vjsf: ApiNewForm<Model> }>
  saveForm: (model: Model) => unknown
  schema?: ApiFormSchema | null
  canSubmit?: (model: Model, schema: ApiFormSchema) => boolean
  validateOnSubmit?: boolean
  loading?: boolean
  busy?: boolean
  error?: string | null
  saveLabel?: string
  maxWidth?: string | number
  keepOpen?: boolean
}>(), { maxWidth: 640, saveLabel: 'Save changes', validateOnSubmit: true })

const draft = defineModel<Model>('draft')
const emit = defineEmits<{ 'update:modelValue': [value: boolean]; saved: [result: unknown] }>()
const inlineForm = ref<{ saving: boolean } | null>(null)
const saving = computed(() => Boolean(props.busy || inlineForm.value?.saving))

function close() {
  if (!saving.value) emit('update:modelValue', false)
}

function saved(result: unknown) {
  emit('saved', result)
  if (!props.keepOpen) emit('update:modelValue', false)
}
</script>

<template>
  <VDialog :model-value="modelValue" :max-width="maxWidth" :persistent="saving" @update:model-value="!$event && close()">
    <VCard rounded="xl">
      <VCardTitle class="pa-6 pb-2">{{ title }}</VCardTitle>
      <VCardText class="pa-6 pt-2">
        <FormsVjsfInlineForm
          v-if="modelValue"
          ref="inlineForm"
          v-model="draft"
          :schema="schema"
          :load-form="loadForm"
          :load-key="loadKey"
          :save-form="saveForm"
          :save-label="saveLabel"
          :can-submit="canSubmit"
          :validate-on-submit="validateOnSubmit"
          :loading="loading"
          :busy="busy"
          :error="error"
          cancel-label="Cancel"
          @cancel="close"
          @saved="saved"
        >
          <template #before-fields="fields"><slot name="before-fields" v-bind="fields" /></template>
          <template #after-fields="fields"><slot name="after-fields" v-bind="fields" /></template>
        </FormsVjsfInlineForm>
      </VCardText>
    </VCard>
  </VDialog>
</template>
