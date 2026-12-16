<script setup lang="ts">
import CourseViewer from '~/components/course/CourseViewer.vue'
import CourseEditor from '~/components/course/CourseEditor.vue'
import type { Course, CourseOutlineSnapshot } from '~/stores/courses'
import type { Enrolment, EnrolmentActivity, EnrolmentForm, EnrolmentStatus } from '~/stores/enrolments'
import type { Group } from '~/stores/groups'
import { displayCourseTitle } from '~/utils/course-display'

const route = useRoute()
const dashboardRouteName = route.name
const router = useRouter()
const courses = useCoursesStore()
const enrolmentsApi = useEnrolmentsStore()
const groupsApi = useGroupsStore()
const session = useSessionStore()
const course = ref<Course | null>(null)
const snapshot = ref<CourseOutlineSnapshot | null>(null)
const selectedVersion = ref<number | 'current' | null>(null)
const catalogueVersions = ref<number[]>([])
const activeTab = ref('view-course')
const viewerKey = ref(0)
const error = ref('')
const dashboardLoading = ref(true)
const dashboardFailed = ref(false)
const statusLoading = ref(false)
const courseEnrolments = ref<Enrolment[]>([])
const courseGroups = ref<Group[]>([])
const groupsLoading = ref(false)
const groupsError = ref('')
const loadedGroupsFor = ref('')
const usersLoading = ref(false)
const usersError = ref('')
const loadedEnrolmentsFor = ref('')
let enrolmentsRequest: Promise<void> | null = null
const enrolUserDialog = ref(false)
const loadingLearners = ref(false)
const enrolmentForm = ref<EnrolmentForm | null>(null)
const hasLearnerOptions = computed(() => Boolean(enrolmentForm.value?.schema.properties?.learner_id?.oneOf?.length))
const enrolUserError = ref('')
const trainerDialog = ref(false)
const editingEnrolment = ref<Enrolment | null>(null)
const trainerForm = ref<EnrolmentForm | null>(null)
const hasTrainerOptions = computed(() => Boolean(trainerForm.value?.schema.properties?.trainer_ids?.items?.oneOf?.length))
const loadingTrainerForm = ref(false)
const savingTrainerAssignments = ref(false)
const trainerEditError = ref('')
const activityDialog = ref(false)
const activityTarget = ref<Enrolment | null>(null)
const activityItems = ref<EnrolmentActivity[]>([])
const activityLoading = ref(false)
const activityError = ref('')
const statusFormRevisions = ref<Record<string, number>>({})
const savingEnrolmentStatus = ref<Record<string, boolean>>({})
const canEnrolUser = computed(() => Boolean(
  session.permissions.Enrolment?.includes('create') || session.permissions.all?.includes('manage'),
))
const canReadGroups = computed(() => Boolean(
  session.permissions.Group?.includes('read') || session.permissions.all?.includes('manage'),
))
const canCreateGroups = computed(() => Boolean(
  session.permissions.Group?.includes('create') || session.permissions.all?.includes('manage'),
))
const isCatalogueLinked = computed(() => Boolean(course.value?.catalogue_course_id))
const versionOptions = computed(() => {
  if (isCatalogueLinked.value) return catalogueVersions.value.map(version => ({ value: version, label: `Version ${version}` }))
  const options: { value: number | 'current'; label: string }[] = (course.value?.versions || [])
    .slice()
    .sort((a, b) => b.version - a.version)
    .map(item => ({ value: item.version, label: `Version ${item.version}` })) || []
  if (course.value?.permissions?.change_status || course.value?.permissions?.update) options.unshift({ value: 'current', label: 'Current' })
  return options
})
function dashboardPath(courseId: string, version: number | 'current') {
  return `/courses/${encodeURIComponent(courseId)}/${version}/dashboard`
}
async function switchVersion(value: string | number) {
  const selection = value === 'current' ? 'current' : Number(value)
  if (!selection || selection === selectedVersion.value) return
  if (course.value) await router.push({ path: dashboardPath(course.value.id, selection) })
}

function updateCourse(courseUpdate: Course) {
  course.value = courseUpdate
  viewerKey.value += 1
}

function personName(person?: Enrolment['learner']) {
  if (!person) return 'Unavailable user'
  return [person.first_name, person.last_name].filter(Boolean).join(' ') || person.username || person.email || 'Unnamed user'
}

async function updateEnrolmentStatus(item: Enrolment, form: Record<string, unknown>) {
  const status = form.status as EnrolmentStatus | undefined
  if (!status || status === (item.status || 'new') || savingEnrolmentStatus.value[item.id]) return
  savingEnrolmentStatus.value[item.id] = true
  usersError.value = ''
  try {
    const updated = await enrolmentsApi.changeStatus(item.id, status)
    courseEnrolments.value = courseEnrolments.value.map(current => current.id === updated.id ? { ...current, ...updated } : current)
  } catch (cause) {
    usersError.value = getApiErrorMessage(cause, 'Unable to update enrolment status.')
    statusFormRevisions.value[item.id] = (statusFormRevisions.value[item.id] || 0) + 1
  } finally {
    savingEnrolmentStatus.value[item.id] = false
  }
}

async function showActivityHistory(item: Enrolment) {
  activityTarget.value = item
  activityDialog.value = true
  activityLoading.value = true
  activityError.value = ''
  try {
    activityItems.value = await enrolmentsApi.activities(item.id)
  } catch (cause) {
    activityError.value = getApiErrorMessage(cause, 'Unable to load enrolment activity history.')
  } finally {
    activityLoading.value = false
  }
}

async function trackCourseView(courseId: string) {
  try {
    const role = String(session.currentRole || '').toLowerCase()
    const userId = String(session.user?.id || '')
    if (!userId || !['learner', 'trainer'].includes(role)) return
    await loadCourseEnrolments()
    const enrolment = courseEnrolments.value.find(item => String(item.course_id) === String(courseId)
      && (role === 'learner' ? String(item.learner_id) === userId : item.trainer_ids.some(id => String(id) === userId)))
    if (enrolment) await enrolmentsApi.recordActivity(enrolment.id, { activity_type: 'view_course' })
  } catch {
    // Course browsing should not fail if optional activity tracking is unavailable.
  }
}

async function loadCourseEnrolments(force = false) {
  const courseId = course.value?.id
  if (!courseId || (!force && loadedEnrolmentsFor.value === courseId)) return
  if (enrolmentsRequest) return enrolmentsRequest
  usersLoading.value = true
  usersError.value = ''
  enrolmentsRequest = enrolmentsApi.search().then(enrolments => {
    courseEnrolments.value = enrolments.filter(item => String(item.course_id) === String(courseId))
    loadedEnrolmentsFor.value = courseId
  }).catch(cause => {
    usersError.value = getApiErrorMessage(cause, 'Unable to load course users.')
  }).finally(() => {
    usersLoading.value = false
    enrolmentsRequest = null
  })
  return enrolmentsRequest
}

async function loadCourseGroups(force = false) {
  const courseId = course.value?.id
  if (!courseId || !canReadGroups.value || groupsLoading.value || (!force && loadedGroupsFor.value === courseId)) return
  groupsLoading.value = true
  groupsError.value = ''
  try {
    const groups = await groupsApi.search({ type: 'course' })
    courseGroups.value = groups.filter(group => group.group_items.some(id => String(id) === String(courseId)))
    loadedGroupsFor.value = courseId
  } catch (cause) {
    groupsError.value = getApiErrorMessage(cause, 'Unable to load course groups.')
  } finally {
    groupsLoading.value = false
  }
}

async function openEnrolUserDialog() {
  enrolUserDialog.value = true
  loadingLearners.value = true
  enrolUserError.value = ''
  enrolmentForm.value = null
  try {
    const courseId = course.value?.id
    if (courseId) enrolmentForm.value = (await enrolmentsApi.newForm(courseId)).vjsf
  } catch (cause) {
    enrolUserError.value = getApiErrorMessage(cause, 'Unable to load available learners.')
  } finally {
    loadingLearners.value = false
  }
}

async function enrolUser() {
  const learnerId = enrolmentForm.value?.model.learner_id
  if (!course.value || !enrolmentForm.value || !learnerId || !hasLearnerOptions.value) return
  enrolUserError.value = ''
  try {
    await enrolmentsApi.create({
      course_id: String(course.value.id),
      learner_id: learnerId,
      trainer_ids: enrolmentForm.value.model.trainer_ids || [],
    })
    enrolUserDialog.value = false
    await loadCourseEnrolments(true)
  } catch (cause) {
    enrolUserError.value = getApiErrorMessage(cause, 'Unable to enrol the user.')
  }
}

async function deleteEnrolment(item: Enrolment) {
  if (!item.permissions?.delete || !confirm('Remove this enrolment?')) return
  usersError.value = ''
  try {
    await enrolmentsApi.remove(item.id)
    courseEnrolments.value = courseEnrolments.value.filter(enrolment => enrolment.id !== item.id)
  } catch (cause) {
    usersError.value = getApiErrorMessage(cause, 'Unable to remove the enrolment.')
  }
}

async function openTrainerAssignment(item: Enrolment) {
  if (!item.permissions?.update) return
  editingEnrolment.value = item
  trainerDialog.value = true
  loadingTrainerForm.value = true
  trainerEditError.value = ''
  trainerForm.value = null
  try {
    trainerForm.value = (await enrolmentsApi.editForm(item.id)).vjsf
  } catch (cause) {
    trainerEditError.value = getApiErrorMessage(cause, 'Unable to load trainer assignments.')
  } finally {
    loadingTrainerForm.value = false
  }
}

async function saveTrainerAssignments() {
  if (!editingEnrolment.value || !trainerForm.value) return
  savingTrainerAssignments.value = true
  trainerEditError.value = ''
  try {
    await enrolmentsApi.updateTrainers(editingEnrolment.value.id, trainerForm.value.model.trainer_ids || [])
    trainerDialog.value = false
    await loadCourseEnrolments(true)
  } catch (cause) {
    trainerEditError.value = getApiErrorMessage(cause, 'Unable to update trainers.')
  } finally {
    savingTrainerAssignments.value = false
  }
}

watch([activeTab, () => course.value?.id], ([tab, courseId]) => {
  if (tab === 'users' && courseId) void loadCourseEnrolments()
  if (tab === 'groups' && courseId) void loadCourseGroups()
})

async function refreshCourse() {
  if (!course.value) return
  statusLoading.value = true
  try {
    course.value = { ...course.value, ...await courses.show(course.value.id) }
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to refresh course status.')
  } finally {
    statusLoading.value = false
  }
}

async function changeStatus(status: string) {
  if (!course.value) return
  error.value = ''
  statusLoading.value = true
  try {
    const updated = await courses.changeStatus(course.value.id, status)
    if ('job' in updated) {
      course.value.status = 'publishing'
      return
    }
    course.value = { ...course.value, ...await courses.show(updated.id) }
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to change course status.')
  } finally {
    statusLoading.value = false
  }
}

let dashboardRequest = 0
async function loadDashboard() {
  if (route.name !== dashboardRouteName) return
  const request = ++dashboardRequest
  const path = route.path
  if (course.value && path === dashboardPath(course.value.id, selectedVersion.value ?? 'current')) {
    dashboardLoading.value = false
    dashboardFailed.value = false
    error.value = ''
    return
  }
  const requested = route.params.version ? String(route.params.version) : undefined
  dashboardLoading.value = true
  dashboardFailed.value = false
  error.value = ''
  try {
    const data = await courses.dashboard(String(route.params.id), requested)
    if (request !== dashboardRequest || path !== router.currentRoute.value.path) return
    course.value = data.course
    snapshot.value = data.snapshot
    selectedVersion.value = data.selection
    catalogueVersions.value = data.catalogue_versions
    activeTab.value = 'view-course'
    void trackCourseView(data.course.id)
    const canonicalPath = dashboardPath(data.course.id, data.selection ?? 'current')
    if (path !== canonicalPath) await router.replace({ path: canonicalPath, query: route.query, hash: route.hash })
  } catch (cause) {
    if (request === dashboardRequest) {
      dashboardFailed.value = true
      error.value = getApiErrorMessage(cause, 'Unable to load course.')
    }
  } finally {
    if (request === dashboardRequest) dashboardLoading.value = false
  }
}

onMounted(loadDashboard)
watch(() => route.path, loadDashboard)
onBeforeUnmount(() => { dashboardRequest++ })
</script>

<template>
  <VCard rounded="xl" variant="flat">
    <div class="d-flex flex-wrap align-center justify-space-between ga-4 px-6 py-4">
      <div class="d-flex align-center ga-3">
        <VBtn aria-label="Back to courses" icon="mdi-arrow-left" to="/courses" variant="text" />
        <h1 class="text-h5 font-weight-bold">{{ course ? displayCourseTitle(course) : '' }}<span v-if="course && !isCatalogueLinked"> ({{ course.status || 'new' }})</span></h1>
      </div>
      <div class="d-flex flex-wrap align-center ga-2">
        <VSelect
          v-if="course?.permissions?.read && versionOptions.length"
          :model-value="selectedVersion"
          class="version-select"
          density="compact"
          hide-details
          item-title="label"
          item-value="value"
          :items="versionOptions"
          :loading="dashboardLoading"
          label="Version"
          variant="outlined"
          @update:model-value="switchVersion($event)"
        />
        <template v-if="!isCatalogueLinked">
          <VBtn v-if="course?.permissions?.change_status && selectedVersion === 'current' && course.status === 'new'" color="primary" prepend-icon="mdi-file-edit-outline" variant="flat" :loading="statusLoading" @click="changeStatus('draft')">Move to draft</VBtn>
          <VBtn v-if="course?.permissions?.change_status && selectedVersion === 'current' && course.status === 'draft'" color="primary" prepend-icon="mdi-check" variant="flat" :loading="statusLoading" @click="changeStatus('ready')">Mark as ready</VBtn>
          <VBtn v-if="course?.permissions?.change_status && selectedVersion === 'current' && course.status === 'ready'" color="primary" prepend-icon="mdi-publish" variant="flat" :loading="statusLoading" @click="changeStatus('published')">Publish</VBtn>
          <VBtn v-if="course?.permissions?.change_status && selectedVersion === 'current' && ['ready', 'published'].includes(course.status)" prepend-icon="mdi-file-edit-outline" variant="outlined" :loading="statusLoading" @click="changeStatus('draft')">Move to draft</VBtn>
          <VBtn v-if="selectedVersion === 'current' && course?.status === 'publishing'" color="info" prepend-icon="mdi-progress-clock" variant="tonal" disabled>Publishing…</VBtn>
          <VBtn v-if="selectedVersion === 'current' && course?.status === 'publishing' && course.permissions?.read" aria-label="Refresh course status" icon="mdi-refresh" variant="text" :loading="statusLoading" @click="refreshCourse" />
        </template>
      </div>
    </div>

    <VAlert v-if="error" class="mx-6 mb-4" color="error" variant="tonal">{{ error }}</VAlert>
    <VProgressLinear v-if="dashboardLoading && !course" color="primary" indeterminate />

    <template v-if="course && selectedVersion !== null && !dashboardFailed">
      <VTabs v-model="activeTab" color="primary">
        <VTab v-if="course.permissions?.read && !(course.permissions?.update && selectedVersion === 'current')" prepend-icon="mdi-eye-outline" value="view-course">View course</VTab>
        <VTab v-if="course.permissions?.update && selectedVersion === 'current'" prepend-icon="mdi-pencil-outline" value="view-course">View course</VTab>
        <VTab value="users">Users</VTab>
        <VTab v-if="canReadGroups" value="groups">Groups</VTab>
        <VTab value="files">Files</VTab>
      </VTabs>

      <VWindow v-model="activeTab">
        <VWindowItem v-if="course.permissions?.read && !(course.permissions?.update && selectedVersion === 'current')" value="view-course">
          <CourseViewer :key="`${selectedVersion}:${viewerKey}`" :course-id="course.id" :initial-course="course" :initial-snapshot="snapshot" embedded :selected-version="selectedVersion" />
        </VWindowItem>
        <VWindowItem v-if="course.permissions?.update && selectedVersion === 'current'" value="view-course">
          <CourseEditor :course-id="course.id" :initial-course="course" embedded @content-updated="viewerKey++" @course-updated="updateCourse" />
        </VWindowItem>
        <VWindowItem value="users">
          <VCardText class="pa-6">
            <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-4">
              <div class="text-h6">Enrolled users</div>
              <VBtn v-if="canEnrolUser" color="primary" prepend-icon="mdi-account-plus" @click="openEnrolUserDialog">Enrol user</VBtn>
            </div>
            <VAlert v-if="usersError" class="mb-4" color="error" variant="tonal">{{ usersError }}</VAlert>
            <VProgressLinear v-if="usersLoading" class="mb-3" color="primary" indeterminate />
            <VTable v-if="courseEnrolments.length" density="comfortable">
              <thead><tr><th>Learner</th><th>Email</th><th>Trainers</th><th>Enrolled</th><th>Status</th><th aria-label="Actions" /></tr></thead>
              <tbody>
                <tr v-for="item in courseEnrolments" :key="item.id">
                  <td>{{ personName(item.learner) }}</td>
                  <td>{{ item.learner?.email || '—' }}</td>
                  <td>
                    <div v-if="item.trainers?.length" class="d-flex flex-wrap ga-1">
                      <VChip v-for="trainer in item.trainers" :key="trainer.id" size="small" variant="tonal">{{ personName(trainer) }}</VChip>
                    </div>
                    <span v-else class="text-medium-emphasis">No trainers assigned</span>
                  </td>
                  <td>{{ item.created_at ? new Date(item.created_at).toLocaleDateString() : '—' }}</td>
                  <td>
                    <FormsVjsfForm
                      v-if="item.status_form"
                      :key="`${item.status}:${statusFormRevisions[item.id] || 0}`"
                      :model-value="item.status_form.model"
                      :schema="item.status_form.schema"
                      :options="{ readOnly: savingEnrolmentStatus[item.id] }"
                      class="enrolment-status-select"
                      @update:model-value="updateEnrolmentStatus(item, $event)"
                    />
                    <VChip v-else size="small" variant="tonal">{{ (item.status || 'new').replaceAll('_', ' ') }}</VChip>
                  </td>
                  <td class="text-no-wrap">
                    <VBtn aria-label="View activity history" icon="mdi-history" size="small" variant="text" @click="showActivityHistory(item)" />
                    <VBtn
                      v-if="item.permissions?.update"
                      aria-label="Assign trainers"
                      icon="mdi-account-multiple-plus-outline"
                      size="small"
                      variant="text"
                      @click="openTrainerAssignment(item)"
                    />
                    <VBtn
                      v-if="item.permissions?.delete"
                      aria-label="Remove enrolment"
                      color="error"
                      icon="mdi-delete-outline"
                      size="small"
                      variant="text"
                      @click="deleteEnrolment(item)"
                    />
                  </td>
                </tr>
              </tbody>
            </VTable>
            <div v-else-if="!usersLoading && !usersError" class="py-8 text-center text-body-2 text-medium-emphasis">No users are enrolled in this course yet.</div>
          </VCardText>
        </VWindowItem>
        <VWindowItem v-if="canReadGroups" value="groups">
          <VCardText class="pa-6">
            <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-4">
              <div class="text-h6">Groups containing this course</div>
              <div class="d-flex ga-2">
                <VBtn v-if="canCreateGroups" color="primary" prepend-icon="mdi-account-multiple-plus-outline" :to="{ path: '/groups/create', query: { type: 'course', course_id: course.id } }">Create group</VBtn>
                <VBtn prepend-icon="mdi-open-in-new" to="/groups" variant="outlined">Manage groups</VBtn>
              </div>
            </div>
            <VAlert v-if="groupsError" class="mb-4" color="error" variant="tonal">{{ groupsError }}</VAlert>
            <VProgressLinear v-if="groupsLoading" class="mb-3" color="primary" indeterminate />
            <VList v-if="courseGroups.length" lines="two">
              <VListItem v-for="group in courseGroups" :key="group.id" :to="`/groups/${encodeURIComponent(group.id)}`" :title="group.title" :subtitle="group.description || `${group.group_items.length} courses in this group`" prepend-icon="mdi-account-multiple-outline">
                <template #append>
                  <VBtn v-if="group.permissions?.update" :to="`/groups/${encodeURIComponent(group.id)}/edit`" aria-label="Edit group" icon="mdi-pencil-outline" size="small" variant="text" />
                </template>
              </VListItem>
            </VList>
            <div v-else-if="!groupsLoading && !groupsError" class="py-8 text-center text-body-2 text-medium-emphasis">This course is not in any groups yet.</div>
          </VCardText>
        </VWindowItem>
        <VWindowItem value="files">
          <VCardText class="pa-6"><div class="text-body-2 text-medium-emphasis">Course files will appear here.</div></VCardText>
        </VWindowItem>
      </VWindow>

      <VDialog v-model="enrolUserDialog" max-width="520">
        <VCard rounded="xl">
          <VCardTitle class="pa-6 pb-2">Enrol user</VCardTitle>
          <VCardText class="pa-6 pt-2">
            <VAlert v-if="enrolUserError" class="mb-4" color="error" variant="tonal">{{ enrolUserError }}</VAlert>
            <VProgressLinear v-if="loadingLearners" class="mb-4" color="primary" indeterminate />
            <FormsVjsfForm v-else-if="enrolmentForm && hasLearnerOptions" v-model="enrolmentForm.model" :schema="enrolmentForm.schema" />
            <div v-else-if="!enrolUserError" class="text-body-2 text-medium-emphasis">There are no eligible learners available to enrol.</div>
          </VCardText>
          <VCardActions class="px-6 pb-6">
            <VSpacer />
            <VBtn variant="text" @click="enrolUserDialog = false">Cancel</VBtn>
            <VBtn color="primary" :disabled="loadingLearners || !hasLearnerOptions || !enrolmentForm?.model.learner_id" :loading="enrolmentsApi.actionLoading.create" @click="enrolUser">Enrol</VBtn>
          </VCardActions>
        </VCard>
      </VDialog>

      <VDialog v-model="trainerDialog" max-width="520">
        <VCard rounded="xl">
          <VCardTitle class="pa-6 pb-2">Assign trainers</VCardTitle>
          <VCardText class="pa-6 pt-2">
            <VAlert v-if="trainerEditError" class="mb-4" color="error" variant="tonal">{{ trainerEditError }}</VAlert>
            <VProgressLinear v-if="loadingTrainerForm" class="mb-4" color="primary" indeterminate />
            <FormsVjsfForm v-else-if="trainerForm && hasTrainerOptions" v-model="trainerForm.model" :schema="trainerForm.schema" />
            <div v-else-if="!trainerEditError" class="text-body-2 text-medium-emphasis">No trainers are available to assign.</div>
          </VCardText>
          <VCardActions class="px-6 pb-6">
            <VSpacer />
            <VBtn variant="text" @click="trainerDialog = false">Cancel</VBtn>
            <VBtn color="primary" :disabled="loadingTrainerForm || !hasTrainerOptions || Boolean(trainerEditError)" :loading="savingTrainerAssignments" @click="saveTrainerAssignments">Save</VBtn>
          </VCardActions>
        </VCard>
      </VDialog>

      <VDialog v-model="activityDialog" max-width="720">
        <VCard rounded="xl">
          <VCardTitle class="pa-6 pb-2">Activity history · {{ personName(activityTarget?.learner) }}</VCardTitle>
          <VCardText class="pa-6 pt-2">
            <VAlert v-if="activityError" class="mb-4" color="error" variant="tonal">{{ activityError }}</VAlert>
            <VProgressLinear v-if="activityLoading" class="mb-4" color="primary" indeterminate />
            <VList v-else-if="activityItems.length" lines="two">
              <VListItem v-for="activity in activityItems" :key="activity.id" :title="activity.activity_type.replaceAll('_', ' ')">
                <template #subtitle>
                  {{ new Date(activity.created_at).toLocaleString() }} · {{ activity.user_id }}<span v-if="activity.activity_data?.feedback || activity.activity_data?.answer"> · {{ String(activity.activity_data.feedback || activity.activity_data.answer) }}</span>
                </template>
                <template #append>
                  <span v-if="activity.activity_data?.outcome" class="text-body-2">{{ String(activity.activity_data.outcome).replaceAll('_', ' ') }}{{ activity.activity_data.draft ? ' · Draft' : '' }}</span>
                  <span v-else-if="activity.activity_data?.new_status" class="text-body-2">{{ String(activity.activity_data.previous_status || '—').replaceAll('_', ' ') }} → {{ String(activity.activity_data.new_status).replaceAll('_', ' ') }}</span>
                </template>
              </VListItem>
            </VList>
            <div v-else-if="!activityError" class="py-8 text-center text-body-2 text-medium-emphasis">No activity has been recorded yet.</div>
          </VCardText>
          <VCardActions class="px-6 pb-6"><VSpacer /><VBtn variant="text" @click="activityDialog = false">Close</VBtn></VCardActions>
        </VCard>
      </VDialog>
    </template>
  </VCard>
</template>

<style scoped>
.version-select { min-width: 180px; }
.enrolment-status-select { min-width: 175px; }
</style>
