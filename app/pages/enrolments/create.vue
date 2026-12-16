<script setup lang="ts">
import type { ApiFormSchema } from '~/types/api-form'

const store = useEnrolmentsApi()
const router = useRouter()
const form = ref({ course_id: '', learner_id: '', trainer_ids: [] as string[] })
const schema = ref<ApiFormSchema | null>(null)
const loadingForm = ref(true)
const error = ref('')

const canSubmit = computed(() => (
  schema.value?.properties?.course_id?.oneOf?.some(option => option.const === form.value.course_id && Boolean(form.value.course_id))
  && schema.value?.properties?.learner_id?.oneOf?.some(option => option.const === form.value.learner_id && Boolean(form.value.learner_id))
))

onMounted(async () => {
  try {
    const { vjsf } = await store.newForm()
    schema.value = vjsf.schema
    form.value.course_id = vjsf.model.course_id || ''
    form.value.learner_id = vjsf.model.learner_id || ''
    form.value.trainer_ids = vjsf.model.trainer_ids || []
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to load the enrolment form.')
  } finally {
    loadingForm.value = false
  }
})

async function submit() {
  if (!canSubmit.value || store.actionLoading.create) return
  error.value = ''
  try {
    await store.create({
      course_id: form.value.course_id,
      learner_id: form.value.learner_id,
      trainer_ids: form.value.trainer_ids,
    })
    await router.push('/enrolments')
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to enrol the learner.')
  }
}
</script>

<template>
  <VContainer>
    <VBtn class="mb-6" to="/enrolments" variant="text">Back to enrolments</VBtn>
    <h1 class="text-h4 font-weight-bold">Enrol learner</h1>
    <VAlert v-if="error" class="mt-4" color="error" variant="tonal">{{ error }}</VAlert>
    <VProgressLinear v-if="loadingForm" class="mt-6" color="primary" indeterminate />
    <VAlert v-if="schema && !schema.properties?.course_id?.oneOf?.length" class="mt-4" type="info" variant="tonal">No courses are available for enrolment.</VAlert>
    <VAlert v-if="schema && !schema.properties?.learner_id?.oneOf?.length" class="mt-4" type="info" variant="tonal">No learners are available for enrolment.</VAlert>
    <VForm class="mt-6" @submit.prevent="submit">
      <FormsVjsfForm v-if="schema" v-model="form" :schema="schema" />
      <VBtn class="mt-4" color="primary" :disabled="loadingForm || !canSubmit" :loading="store.actionLoading.create" type="submit">Create enrolment</VBtn>
    </VForm>
  </VContainer>
</template>
