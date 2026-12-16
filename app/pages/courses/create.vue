<script setup lang="ts">
import type { ApiFormSchema } from '~/types/api-form'

const coursesStore = useCoursesStore()
const route = useRoute()
const router = useRouter()
const packagesLoading = ref(true)
const formLoading = ref(false)
const formSchema = ref<ApiFormSchema | null>(null)
const packageSelectionSchema = ref<ApiFormSchema | null>(null)
const formPackageId = ref('')
const packageType = ref<string>()
const form = ref<{ package_id: string; title: string; code: string; level?: number }>({ package_id: '', title: '', code: '' })
const submitting = ref(false)
const error = ref<string | null>(null)

const packageOptions = computed(() => packageSelectionSchema.value?.properties?.package_id?.oneOf || [])

let formRequest = 0
watch(() => form.value.package_id, async (id) => {
  if (id && formPackageId.value === id) return
  const request = ++formRequest
  formPackageId.value = ''
  packageType.value = undefined
  if (!id || !packageOptions.value.some(option => option.const === id)) {
    formSchema.value = packageSelectionSchema.value
    formLoading.value = false
    return
  }

  formLoading.value = true
  error.value = null
  try {
    const result = await coursesStore.newForm(id)
    if (request !== formRequest) return
    const { vjsf } = result
    packageType.value = result.packageType
    formSchema.value = vjsf.schema
    formPackageId.value = id
    form.value = {
      package_id: id,
      title: '',
      code: '',
      ...vjsf.model,
    }
  } catch (cause) {
    if (request === formRequest) error.value = getApiErrorMessage(cause, 'Unable to load the course form.')
  } finally {
    if (request === formRequest) formLoading.value = false
  }
})

onMounted(async () => {
  packagesLoading.value = true
  try {
    const { vjsf } = await coursesStore.newForm()
    packageSelectionSchema.value = vjsf.schema
    formSchema.value = vjsf.schema
    form.value = { package_id: '', title: '', code: '', ...vjsf.model }
    const requestedPackageId = String(route.query.package_id || '')
    if (packageOptions.value.some(option => option.const === requestedPackageId)) form.value.package_id = requestedPackageId
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to load packages.')
  } finally {
    packagesLoading.value = false
  }
})

async function submit() {
  const packageId = String(form.value?.package_id ?? '').trim()
  const title = String(form.value?.title ?? '').trim()
  const code = String(form.value?.code ?? '').trim()
  const level = Number(form.value?.level)
  if (!packageId || !packageType.value || formPackageId.value !== packageId) {
    error.value = 'Select a package.'
    return
  }

  submitting.value = true
  error.value = null
  try {
    await coursesStore.create({
      package_id: packageId,
      ...(packageType.value.startsWith('SCH:') ? { level } : { title, code }),
    })
    await router.push(`/packages/${encodeURIComponent(packageId)}`)
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to create course.')
  } finally {
    submitting.value = false
  }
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
    </VCardItem>
    <VCardText class="pa-6">
      <VAlert v-if="error" class="mb-5" color="error" density="compact" variant="tonal">{{ error }}</VAlert>
      <VAlert v-else-if="packageSelectionSchema && !packageOptions.length" class="mb-5" type="info" variant="tonal">No packages are available for this course.</VAlert>
      <VForm @submit.prevent="submit">
        <FormsVjsfForm v-if="formSchema" v-model="form" :schema="formSchema" />
        <div class="d-flex justify-end ga-3">
          <VBtn to="/courses" variant="text">Cancel</VBtn>
          <VBtn color="primary" :disabled="packagesLoading || formLoading || !packageType" :loading="submitting || formLoading" type="submit">Create course</VBtn>
        </div>
      </VForm>
    </VCardText>
  </VCard>
</template>
