<script setup lang="ts">
import type { ApiFormSchema } from '~/types/api-form'
import type { CourseCreateInput } from '~/stores/courses'

const coursesStore = useCoursesStore()
const session = useSessionStore()
const route = useRoute()
const router = useRouter()
const formSchema = ref<ApiFormSchema | null>(null)
const form = ref<CourseCreateInput>({ package_id: '' })
const loading = ref(true)
const error = ref('')
let request = 0

const programLabel = computed(() => {
  const program = session.programTypes.find(option => option.key === session.currentProgramType)
  return program?.longLabel ?? program?.label
})
const packageOptions = computed(() => formSchema.value?.properties?.package_id?.oneOf || [])

async function load() {
  const currentRequest = ++request
  formSchema.value = null
  loading.value = true
  error.value = ''
  try {
    const { vjsf } = await coursesStore.newForm()
    if (currentRequest !== request) return
    const { schema } = vjsf
    const level = schema.properties?.level
    const properties = level
      ? { ...schema.properties, level: { ...level, layout: 'select' } }
      : schema.properties
    formSchema.value = { ...schema, properties }
    const packageId = packageOptions.value.find(option => option.const === route.query.package_id)?.const
    form.value = { ...vjsf.model, package_id: typeof packageId === 'string' ? packageId : vjsf.model.package_id }
  } catch (cause) {
    if (currentRequest === request) error.value = getApiErrorMessage(cause, 'Unable to load the course form.')
  } finally {
    if (currentRequest === request) loading.value = false
  }
}

onMounted(load)
watch(() => session.currentProgramType, load)
onBeforeUnmount(() => { request++ })

async function submit(model: CourseCreateInput) {
  const course = await coursesStore.create(model)
  await router.push({ path: `/packages/${encodeURIComponent(model.package_id)}`, query: course.import_job ? { curriculum_import: course.import_job.status === 'enqueue_failed' ? 'failed' : 'queued' } : {} })
}
</script>

<template>
  <section class="page-header mb-8">
    <div>
      <div class="text-overline text-primary font-weight-bold">LEARNING</div>
      <h1 class="text-h4 font-weight-bold mt-1">Create course</h1>
      <p class="text-body-1 text-medium-emphasis mt-2">Add a new course to your catalogue.</p>
    </div>
  </section>

  <VCard max-width="720" rounded="xl" variant="flat">
    <VCardItem class="pa-6 pb-2">
      <template #title>Course details</template>
      <template v-if="programLabel" #subtitle>{{ programLabel }}</template>
    </VCardItem>
    <VCardText class="pa-6">
      <FormsVjsfInlineForm
        v-model="form"
        :schema="formSchema"
        :loading="loading"
        :error="error"
        :can-submit="() => packageOptions.length > 0"
        :validate-on-submit="false"
        :save-form="submit"
        save-label="Create course"
        cancel-label="Cancel"
        @cancel="router.push('/courses')"
      >
        <template #before-fields>
          <VAlert v-if="!error && formSchema && !packageOptions.length" class="mb-5" type="info" variant="tonal">No packages are available for the current program type.</VAlert>
        </template>
      </FormsVjsfInlineForm>
    </VCardText>
  </VCard>
</template>
