<script setup lang="ts">
import type { ApiFormSchema } from '~/types/api-form'
import type { GroupInput, GroupType } from '~/stores/groups'

const props = withDefaults(defineProps<{
  groupId?: string
  modelValue?: Partial<GroupInput>
  loading?: boolean
  submitLabel?: string
}>(), { loading: false, submitLabel: 'Save group' })
const emit = defineEmits<{ submit: [value: GroupInput]; cancel: [] }>()

const groups = useGroupsStore()
const form = ref<GroupInput>({ title: '', description: '', type: 'user', group_items: [] })
const schema = ref<ApiFormSchema | null>(null)
const schemaType = ref<GroupType>()
const loadingOptions = ref(true)
const optionsError = ref('')
const validationError = ref('')
let formRequest = 0

async function loadSchema(type?: GroupType, initialize = false) {
  const request = ++formRequest
  loadingOptions.value = true
  optionsError.value = ''
  try {
    const { vjsf } = props.groupId ? await groups.editForm(props.groupId, type) : await groups.newForm(type)
    if (request !== formRequest) return
    schemaType.value = type || vjsf.model.type
    schema.value = vjsf.schema
    if (initialize) form.value = { ...vjsf.model, ...props.modelValue }
  } catch (cause) {
    if (request === formRequest) optionsError.value = getApiErrorMessage(cause, 'Unable to load the group form.')
  } finally {
    if (request === formRequest) loadingOptions.value = false
  }
}
onMounted(() => loadSchema(props.modelValue?.type, true))
watch(() => form.value.type, type => {
  if (type === schemaType.value) {
    optionsError.value = ''
    if (loadingOptions.value) {
      formRequest++
      loadingOptions.value = false
    }
    return
  }
  if (!type) return
  form.value.group_items = []
  void loadSchema(type)
})

function submit() {
  if (!schema.value || loadingOptions.value || optionsError.value || props.loading) return
  validationError.value = ''
  if (!form.value.title?.trim()) {
    validationError.value = 'Enter a group title.'
    return
  }
  emit('submit', {
    title: form.value.title.trim(),
    description: (form.value.description || '').trim(),
    type: form.value.type,
    group_items: [...new Set((form.value.group_items || []).map(String).filter(Boolean))],
  })
}
</script>

<template>
  <VForm @submit.prevent="submit">
    <VAlert v-if="validationError" class="mb-4" color="error" variant="tonal">{{ validationError }}</VAlert>
    <VAlert v-if="optionsError" class="mb-4" color="error" variant="tonal">{{ optionsError }}</VAlert>
    <FormsVjsfForm v-if="schema" v-model="form" :schema="schema" />
    <div class="d-flex justify-end ga-2 mt-4">
      <VBtn variant="text" @click="emit('cancel')">Cancel</VBtn>
      <VBtn color="primary" :loading="loading" :disabled="!schema || loading || loadingOptions || Boolean(optionsError)" type="submit">{{ submitLabel }}</VBtn>
    </div>
  </VForm>
</template>
