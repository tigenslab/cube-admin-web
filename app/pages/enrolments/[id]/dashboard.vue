<script setup lang="ts">
import type { Enrolment, EnrolmentCourseOutline } from '~/stores/enrolments'
import CourseViewer from '~/components/course/CourseViewer.vue'
import { isSchoolV9Type } from '~/utils/course-display'

const route = useRoute()
const enrolmentsApi = useEnrolmentsStore()
const courses = useCoursesStore()
const dashboard = ref<EnrolmentCourseOutline | null>(null)
const enrolment = computed(() => dashboard.value?.enrolment)
const loading = ref(true)
const error = ref('')
const enrolmentId = String(route.params.id)

function personName(person?: Enrolment['learner']) {
  if (!person) return 'Unavailable user'
  return [person.first_name, person.last_name].filter(Boolean).join(' ') || person.username || person.email || 'Unnamed user'
}

onMounted(async () => {
  try {
    const outline = await enrolmentsApi.outline(enrolmentId)
    dashboard.value = outline
    if (isSchoolV9Type(outline.course.type) && outline.course.level == null) {
      const cachedLevel = enrolmentsApi.enrolments.find(item => item.id === enrolmentId)?.course?.level
      const level = cachedLevel ?? (await courses.show(outline.course.id).catch(() => null))?.level
      if (level != null) dashboard.value = { ...outline, course: { ...outline.course, level } }
    }
    void enrolmentsApi.recordActivity(enrolmentId, { activity_type: 'view_course' }).catch(cause => {
      error.value = getApiErrorMessage(cause, 'Unable to record the course view.')
    })
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to load this enrolment.')
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <section class="page-header mb-6">
    <div>
      <div class="text-overline text-primary font-weight-bold">ENROLMENT</div>
      <h1 class="text-h4 font-weight-bold mt-1"><CourseTitle :course="dashboard?.course" fallback="Enrolment dashboard" /></h1>
      <p v-if="enrolment" class="text-body-1 text-medium-emphasis mt-2">
        {{ personName(enrolment.learner) }} · {{ (enrolment.status || 'new').replaceAll('_', ' ') }}
      </p>
    </div>
    <VBtn variant="text" to="/enrolments">Back to enrolments</VBtn>
  </section>

  <VAlert v-if="error" class="mb-4" color="error" variant="tonal">{{ error }}</VAlert>
  <VProgressLinear v-if="loading" class="mb-4" color="primary" indeterminate />
  <template v-else-if="enrolment && dashboard">
    <VCard class="mb-6" rounded="xl" variant="flat">
      <VCardText class="d-flex flex-wrap ga-8">
        <div><div class="text-caption text-medium-emphasis">Learner</div><div class="font-weight-medium">{{ personName(enrolment.learner) }}</div></div>
        <div><div class="text-caption text-medium-emphasis">Course</div><div class="font-weight-medium">{{ dashboard?.course.code || enrolment.course_id }}</div></div>
        <div><div class="text-caption text-medium-emphasis">Enrolled</div><div class="font-weight-medium">{{ enrolment.created_at ? new Date(enrolment.created_at).toLocaleDateString() : '—' }}</div></div>
        <div><div class="text-caption text-medium-emphasis">Status</div><div class="font-weight-medium text-capitalize">{{ (enrolment.status || 'new').replaceAll('_', ' ') }}</div></div>
        <div><div class="text-caption text-medium-emphasis">Units completed</div><div class="font-weight-medium">{{ dashboard.progress.completed_units }} / {{ dashboard.progress.total_units }}</div></div>
        <div><div class="text-caption text-medium-emphasis">Units marked</div><div class="font-weight-medium">{{ dashboard.progress.marked_units }} / {{ dashboard.progress.total_units }}</div></div>
      </VCardText>
    </VCard>
    <CourseViewer :course-id="enrolment.course_id" :enrolment-id="enrolment.id" embedded :selected-version="dashboard.selection" :enrolment-outline="dashboard" />
  </template>
</template>

<style scoped>
.page-header { align-items: flex-end; display: flex; justify-content: space-between; }
@media (max-width: 600px) { .page-header { align-items: flex-start; flex-direction: column; gap: 12px; } }
</style>
