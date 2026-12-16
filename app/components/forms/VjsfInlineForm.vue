<script setup lang="ts" generic="Model extends Record<string, any> = Record<string, any>">
import type { ApiFormSchema, ApiNewForm } from '~/types/api-form'

const props = withDefaults(defineProps<{
  schema?: ApiFormSchema | null
  options?: Record<string, unknown>
  loadForm?: () => Promise<{ vjsf: ApiNewForm<Model> }>
  loadKey?: string | number | null
  saveForm: (model: Model) => unknown
  canSubmit?: (model: Model, schema: ApiFormSchema) => boolean
  validateOnSubmit?: boolean
  loading?: boolean
  busy?: boolean
  error?: string | null
  saveLabel?: string
  cancelLabel?: string
  successMessage?: string
  resetOnCancel?: boolean
  blockAction?: boolean
}>(), { saveLabel: 'Save changes', validateOnSubmit: true })

const model = defineModel<Model>()
const emit = defineEmits<{ saved: [result: unknown]; cancel: [] }>()
const renderer = ref<{ ready: boolean } | null>(null)
const loaded = shallowRef<ApiNewForm<Model> | null>(null)
const loadingForm = ref(Boolean(props.loadForm))
const saving = ref(false)
const saved = ref(false)
const actionError = ref('')
const revision = ref(0)
let request = 0
let savedModel: Model | undefined

const schema = computed(() => props.loadForm ? loaded.value?.schema : props.schema)
const draft = computed<Model | undefined>({
  get: () => props.loadForm ? loaded.value?.model : model.value,
  set: value => {
    if (props.loadForm && loaded.value && value) loaded.value = { ...loaded.value, model: value }
    else model.value = value
  },
})
const locked = computed(() => props.loading || loadingForm.value || props.busy || saving.value)
const disabled = computed(() => locked.value || !schema.value || !draft.value || !renderer.value?.ready ||
  props.canSubmit?.(draft.value, schema.value) === false)
const formOptions = computed(() => ({ ...props.options, ...(locked.value ? { readOnly: true } : {}) }))

function copyModel(value: Model): Model {
  return JSON.parse(JSON.stringify(value))
}

watch(() => props.schema, () => {
  if (props.resetOnCancel && model.value) savedModel = copyModel(model.value)
}, { immediate: true })

watch(() => props.loadKey, async key => {
  if (!props.loadForm) return
  const version = ++request
  loaded.value = null
  saved.value = false
  actionError.value = ''
  loadingForm.value = key !== null
  if (key === null) return
  try {
    const { vjsf } = await props.loadForm()
    if (version !== request) return
    savedModel = copyModel(vjsf.model)
    loaded.value = { ...vjsf, model: copyModel(vjsf.model) }
  } catch (cause) {
    if (version === request) actionError.value = getApiErrorMessage(cause, 'Unable to load the form.')
  } finally {
    if (version === request) loadingForm.value = false
  }
}, { immediate: true })

onBeforeUnmount(() => { request++ })

function cancel() {
  if (saving.value || props.busy) return
  actionError.value = ''
  saved.value = false
  if (props.resetOnCancel && savedModel) {
    draft.value = copyModel(savedModel)
    revision.value++
  }
  emit('cancel')
}

async function submit(event: SubmitEvent & PromiseLike<{ valid: boolean }>) {
  if (disabled.value || !draft.value) return
  const version = request
  saving.value = true
  saved.value = false
  actionError.value = ''
  try {
    const { valid } = await event
    if ((!valid && props.validateOnSubmit) || version !== request || !draft.value) return
    const submitted = copyModel(draft.value)
    const result = await props.saveForm(submitted)
    if (version !== request) return
    if (props.resetOnCancel) {
      savedModel = copyModel(submitted)
      draft.value = copyModel(savedModel)
    }
    saved.value = true
    emit('saved', result)
  } catch (cause) {
    if (version === request) actionError.value = getApiErrorMessage(cause, 'Unable to save changes.')
  } finally {
    saving.value = false
  }
}

defineExpose({ saving })
</script>

<template>
  <VForm :aria-busy="locked" @submit.prevent="submit">
    <VProgressLinear v-if="loading || loadingForm" class="mb-4" color="primary" indeterminate />
    <VAlert v-if="actionError || error" class="mb-4" color="error" density="compact" variant="tonal">
      {{ actionError || error }}
    </VAlert>
    <VAlert v-if="saved && successMessage" class="mb-4" type="success" variant="tonal">{{ successMessage }}</VAlert>
    <fieldset :disabled="locked" class="form-fields">
      <slot name="before-fields" :schema="schema" :model="draft" />
      <FormsVjsfForm v-if="schema && draft" :key="revision" ref="renderer" v-model="draft" :schema="schema" :options="formOptions" />
      <slot name="after-fields" :schema="schema" :model="draft" />
    </fieldset>
    <div class="d-flex ga-3 mt-4" :class="blockAction ? 'flex-column' : 'justify-end'">
      <ButtonsBase v-if="cancelLabel" :disabled="saving || busy" type="button" variant="text" @click="cancel">{{ cancelLabel }}</ButtonsBase>
      <ButtonsBase :block="blockAction" color="primary" :disabled="disabled" :loading="saving || busy" type="submit">{{ saveLabel }}</ButtonsBase>
    </div>
  </VForm>
</template>

<style scoped>
.form-fields { min-inline-size: 0; border: 0; padding: 0; }
</style>
