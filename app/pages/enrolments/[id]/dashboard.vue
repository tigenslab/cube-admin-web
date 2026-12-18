<script setup lang="ts">
import type { Enrolment, EnrolmentActivity, EnrolmentCourseOutline } from '~/stores/enrolments'
import CourseViewer from '~/components/course/CourseViewer.vue'
import { isSchoolV9Type } from '~/utils/course-display'

const route = useRoute()
const enrolmentsApi = useEnrolmentsStore()
const courses = useCoursesStore()
const session = useSessionStore()
const dashboard = ref<EnrolmentCourseOutline | null>(null)
const enrolment = computed(() => dashboard.value?.enrolment)
const loading = ref(true)
const error = ref('')
const historyError = ref('')
const historyLoading = ref(false)
const activeTab = ref('course')
const submissions = ref<EnrolmentActivity[]>([])
const enrolmentId = String(route.params.id)

function unitTitle(unitId?: string) {
  const unit = dashboard.value?.outline.units.find(item => item.unit_id === unitId)?.unit
  return unit?.title || unit?.code || 'Unit'
}

function submissionPath(activity: EnrolmentActivity) {
  const unit = encodeURIComponent(activity.unit_id || '')
  const base = `/enrolments/${encodeURIComponent(enrolmentId)}/courses/${encodeURIComponent(activity.course_id)}/units/${unit}/view`
  return activity.block_id ? `${base}/blocks/${encodeURIComponent(activity.block_id)}` : base
}

function submissionDetails(activity: EnrolmentActivity) {
  const data = activity.activity_data || {}
  const details: string[] = []
  if (typeof data.answer === 'string' && data.answer.trim()) details.push(data.answer)
  if (Array.isArray(data.selected_choice_ids)) details.push(`${data.selected_choice_ids.length} choices selected`)
  if (Array.isArray(data.attachments)) {
    const names = data.attachments.flatMap(item => item && typeof item === 'object' && typeof item.name === 'string' ? [item.name] : [])
    if (names.length) details.push(names.join(', '))
  }
  return details.join(' · ')
}

function personName(person?: Enrolment['learner']) {
  if (!person) return 'Unavailable user'
  return [person.first_name, person.last_name].filter(Boolean).join(' ') || person.username || person.email || 'Unnamed user'
}

onMounted(async () => {
  try {
    const outline = await enrolmentsApi.outline(enrolmentId)
    dashboard.value = outline
    historyLoading.value = true
    void enrolmentsApi.activities(enrolmentId).then(items => {
      submissions.value = items.filter(item => item.enrolment_id === enrolmentId && item.unit_id && (
        item.activity_type === 'submission_component'
        || (item.activity_type === 'update_enrolment_status' && item.activity_data?.unit_action === 'submitted')
      )).sort((a, b) => (b.updated_at || b.created_at).localeCompare(a.updated_at || a.created_at))
    }).catch(cause => {
      historyError.value = getApiErrorMessage(cause, 'Unable to load submission history.')
    }).finally(() => { historyLoading.value = false })
    if (isSchoolV9Type(outline.course.type) && outline.course.level == null) {
      const cachedLevel = enrolmentsApi.enrolments.find(item => item.id === enrolmentId)?.course?.level
      const level = cachedLevel ?? (await courses.show(outline.course.id).catch(() => null))?.level
      if (level != null) dashboard.value = { ...outline, course: { ...outline.course, level } }
    }
    const role = String(session.currentRole || '').toLowerCase()
    const status = outline.enrolment.status
    if ((role === 'learner' && status === 'in_progress') || (role === 'trainer' && ['submitted', 'marking_pending'].includes(status))) {
      void enrolmentsApi.recordActivity(enrolmentId, { activity_type: 'view_course' }).catch(cause => {
        error.value = getApiErrorMessage(cause, 'Unable to record the course view.')
      })
    }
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
    <VTabs v-model="activeTab" class="mb-6" color="primary">
      <VTab value="course">Course</VTab>
      <VTab value="submissions">Submission history</VTab>
    </VTabs>
    <VWindow v-model="activeTab">
      <VWindowItem value="course">
        <CourseViewer :course-id="enrolment.course_id" :enrolment-id="enrolment.id" embedded :selected-version="dashboard.selection" :enrolment-outline="dashboard" />
      </VWindowItem>
      <VWindowItem value="submissions">
    <VCard class="mb-6" rounded="xl" variant="flat">
      <VCardItem class="px-6 pt-5"><template #title>Submission history</template></VCardItem>
      <VProgressLinear v-if="historyLoading" color="primary" indeterminate />
      <VAlert v-if="historyError" class="ma-4" color="error" variant="tonal">{{ historyError }}</VAlert>
      <VList v-else-if="submissions.length" lines="two">
        <VListItem v-for="activity in submissions" :key="activity.id" :to="submissionPath(activity)" prepend-icon="mdi-file-document-outline">
          <VListItemTitle>{{ unitTitle(activity.unit_id) }}</VListItemTitle>
          <VListItemSubtitle>
            {{ activity.activity_type === 'submission_component' ? 'Answer saved' : 'Unit submitted' }}
            <template v-if="activity.attempt != null"> · Attempt {{ activity.attempt + 1 }}</template>
            · {{ new Date(activity.updated_at || activity.created_at).toLocaleString() }}
          </VListItemSubtitle>
          <div v-if="submissionDetails(activity)" class="text-body-2 text-medium-emphasis mt-1 submission-details">{{ submissionDetails(activity) }}</div>
          <template #append><VIcon icon="mdi-chevron-right" /></template>
        </VListItem>
      </VList>
      <VCardText v-else-if="!historyLoading && !historyError" class="text-medium-emphasis">No submissions yet.</VCardText>
    </VCard>
      </VWindowItem>
    </VWindow>
  </template>
</template>

<style scoped>
.page-header { align-items: flex-end; display: flex; justify-content: space-between; }
.submission-details { white-space: pre-wrap; }
@media (max-width: 600px) { .page-header { align-items: flex-start; flex-direction: column; gap: 12px; } }
</style>
