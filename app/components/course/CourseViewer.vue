<script setup lang="ts">
import type { Course, CourseOutlineSnapshot } from '~/stores/courses'
import type { CatalogueOutlineRow, CatalogueUnitSnapshot } from '~/stores/catalogue'
import type { EnrolmentCourseOutline } from '~/stores/enrolments'
import CatalogueOutline from '~/components/CatalogueOutline.vue'
import { shortTitle } from '~/utils/short-title'

const props = defineProps<{
  embedded?: boolean
  courseId?: string
  initialCourse?: Course
  enrolmentOutline?: EnrolmentCourseOutline
  initialSnapshot?: CourseOutlineSnapshot | null
  enrolmentId?: string
  selectedVersion?: number | 'current' | null
}>()

const route = useRoute()
const router = useRouter()
const courses = useCoursesStore()
const catalogue = useCatalogueStore()
const courseId = computed(() => props.courseId || String(route.params.id))
const course = ref<Course | null>(null)
const outline = ref<{ rows: CatalogueOutlineRow[]; units: CatalogueUnitSnapshot[] } | null>(null)
const selectedVersion = ref<number | null>(null)
const search = ref('')
const loading = ref(true)
const error = ref('')
let loadRequest = 0

const isCurrentView = computed(() => props.embedded ? props.selectedVersion === 'current' : route.query.current === 'true')
const isVersionView = computed(() => props.embedded
  ? typeof props.selectedVersion === 'number'
  : Boolean(course.value && course.value.status !== 'draft' && !isCurrentView.value))
const versionOptions = computed(() => (course.value?.versions || [])
  .map(({ version }) => ({ version, label: `Version ${version}` }))
  .sort((a, b) => b.version - a.version))
const versionSegment = computed(() => isCurrentView.value ? 'current' : selectedVersion.value || 'current')
const enrolmentPath = computed(() => props.enrolmentId ? `/enrolments/${encodeURIComponent(props.enrolmentId)}` : '')
const coursePath = computed(() => `/courses/${encodeURIComponent(courseId.value)}`)
const dashboardPath = computed(() => enrolmentPath.value
  ? `${enrolmentPath.value}/dashboard`
  : `${coursePath.value}/${versionSegment.value}/dashboard`)

function buildOutline(rows: CatalogueOutlineRow[]) {
  const nodes = new Map<string, { row: CatalogueOutlineRow; parentId?: string }>()
  function indexRows(entries: CatalogueOutlineRow[], groupId?: string) {
    for (const row of entries) {
      const type = row.unit_id || row.type === 'CourseUnit::Unit' ? 'U'
        : row.type === 'CourseUnit::Group' ? 'G' : row.type
      const parentId = row.ancestry == null ? groupId : row.ancestry.split('/').filter(Boolean).at(-1)
      nodes.set(row.id, { row: { ...row, type, children: [] }, parentId })
      if (row.children?.length) indexRows(row.children, type === 'G' ? row.id : parentId)
    }
  }
  indexRows(rows)

  const roots: CatalogueOutlineRow[] = []
  for (const { row, parentId } of nodes.values()) {
    const parent = parentId && nodes.get(parentId)?.row
    if (parent && parent.type === 'G') parent.children!.push(row)
    else roots.push(row)
  }
  return roots
}

const visibleRows = computed(() => {
  const rows = outline.value?.rows || []
  const query = search.value.trim().toLowerCase()
  if (!query) return rows

  const unitsById = new Map(outline.value?.units.map(({ unit_id, unit }) => [unit_id, unit]))
  function filterRows(entries: CatalogueOutlineRow[]): CatalogueOutlineRow[] {
    return entries.flatMap(row => {
      if (row.type === 'U') {
        const unit = row.unit_id ? unitsById.get(row.unit_id) : undefined
        const label = `${row.code || unit?.code || ''} ${row.title || unit?.title || ''} ${shortTitle(row) || ''} ${shortTitle(unit) || ''}`
        return label.toLowerCase().includes(query) ? [row] : []
      }
      const children = filterRows(row.children || [])
      return children.length || `${row.title || ''} ${shortTitle(row) || ''}`.toLowerCase().includes(query) ? [{ ...row, children }] : []
    })
  }
  return filterRows(rows)
})

function savedVersion(courseData: Course) {
  const versions = courseData.versions || []
  const requested = Number(route.query.version)
  if (versions.some(({ version }) => version === requested)) return requested
  if (versions.some(({ version }) => version === selectedVersion.value)) return selectedVersion.value
  return Math.max(0, ...versions.map(({ version }) => version)) || courseData.published_version || null
}

async function replaceVersionQuery(version: number | null) {
  const value = version ? String(version) : undefined
  if (route.query.version === value) return
  const query = { ...route.query }
  if (value) query.version = value
  else delete query.version
  await router.replace({ query })
}

async function load(requestedVersion?: number) {
  if (requestedVersion && requestedVersion === selectedVersion.value && !error.value) return
  const request = ++loadRequest
  const id = courseId.value
  const selection = props.selectedVersion
  const version = typeof selection === 'number' ? selection : undefined
  const suppliedCourse = props.initialCourse?.id === id ? props.initialCourse : undefined
  loading.value = true
  error.value = ''
  try {
    if (props.enrolmentOutline) {
      const { course: enrolledCourse, outline: enrolledOutline, selection } = props.enrolmentOutline
      course.value = enrolledCourse
      selectedVersion.value = typeof selection === 'number' ? selection : null
      outline.value = { rows: buildOutline(enrolledOutline.items), units: enrolledOutline.units }
      return
    }
    const base = requestedVersion && course.value?.id === id ? course.value
      : suppliedCourse ?? await courses.show(id, version === undefined)
    if (request !== loadRequest) return
    course.value = base

    let snapshot: CourseOutlineSnapshot | undefined
    if (requestedVersion) {
      await replaceVersionQuery(requestedVersion)
      if (request !== loadRequest) return
      snapshot = base.catalogue_course_id ? await catalogue.course(base.catalogue_course_id, requestedVersion)
        : await courses.version(id, requestedVersion)
    } else if (suppliedCourse && props.initialSnapshot && props.initialSnapshot.version === selection) {
      snapshot = props.initialSnapshot
    } else if (base.catalogue_course_id) {
      snapshot = await catalogue.course(base.catalogue_course_id, version)
    } else if (props.embedded && version !== undefined) {
      snapshot = await courses.version(id, version)
    } else if (base.status !== 'draft' && !isCurrentView.value) {
      const saved = props.embedded ? null : savedVersion(base)
      if (!saved) throw new Error('No saved course version is available yet.')
      await replaceVersionQuery(saved)
      if (request !== loadRequest) return
      snapshot = await courses.version(id, saved)
    }

    if (request !== loadRequest) return
    if (snapshot) {
      course.value = { ...base, ...snapshot.course, id }
      selectedVersion.value = snapshot.version
      outline.value = {
        rows: buildOutline(snapshot.course_units || []),
        units: (snapshot.units || []).map(unit => ({
          ...unit,
          unit: unit.unit || {},
          unit_id: unit.unit?.id || unit.unit_id,
          blocks: unit.blocks || unit.unit?.blocks || [],
        })),
      }
      return
    }

    await replaceVersionQuery(null)
    const current = base.current_outline ? base : await courses.show(id, true)
    if (request !== loadRequest) return
    if (!current.current_outline) throw new Error('The course outline was not returned.')
    course.value = current
    selectedVersion.value = null
    outline.value = {
      rows: buildOutline(current.current_outline.items),
      units: current.current_outline.units.map(unit => ({
        unit_id: unit.id,
        unit: { id: unit.id, code: unit.code, title: unit.title, short_titles: unit.short_titles, metadata: unit.metadata },
        version: unit.version || 0,
        blocks: unit.blocks || [],
      })),
    }
  } catch (cause) {
    if (request !== loadRequest) return
    outline.value = null
    error.value = getApiErrorMessage(cause, 'Unable to load course units.')
  } finally {
    if (request === loadRequest) loading.value = false
  }
}

function unitViewPath(unitId: string) {
  const mode = !enrolmentPath.value && props.embedded && isCurrentView.value && course.value?.permissions?.update ? 'edit' : 'view'
  const base = enrolmentPath.value ? enrolmentPath.value + coursePath.value : `${coursePath.value}/${versionSegment.value}`
  return `${base}/units/${encodeURIComponent(unitId)}/${mode}`
}

function blockViewPath(unitId: string, blockId: string) {
  return `${unitViewPath(unitId)}/blocks/${encodeURIComponent(blockId)}`
}

onMounted(() => load())
watch([courseId, () => props.selectedVersion, () => props.enrolmentOutline], () => load())
onBeforeUnmount(() => { loadRequest++ })
</script>

<template>
  <div v-if="!embedded" class="d-flex align-center ga-3 mb-5">
    <VBtn aria-label="Back to course dashboard" icon="mdi-arrow-left" :to="dashboardPath" variant="text" />
    <h1 class="text-h5 font-weight-bold"><CourseTitle :course="course" fallback="Course" /></h1>
  </div>

  <VAlert v-if="error" class="mb-4" color="error" variant="tonal">
    {{ error }} <VBtn size="small" variant="text" @click="load()">Retry</VBtn>
  </VAlert>

  <VCard rounded="xl" variant="flat">
    <div class="d-flex align-center justify-space-between ga-4 bg-grey-lighten-4 px-5 py-2">
      <VTextField v-model="search" class="unit-search" density="compact" hide-details placeholder="Search" prepend-inner-icon="mdi-magnify" rounded="lg" variant="solo" />
      <div class="d-flex align-center ga-3">
        <VSelect
          v-if="!embedded && isVersionView && versionOptions.length"
          :model-value="selectedVersion"
          class="version-select"
          density="compact"
          hide-details
          item-title="label"
          item-value="version"
          :items="versionOptions"
          label="Course version"
          variant="outlined"
          @update:model-value="load($event)"
        />
        <span class="text-body-2">{{ isCurrentView ? 'Current' : isVersionView ? `Version ${selectedVersion ?? '—'}` : 'View only' }}</span>
      </div>
    </div>

    <VProgressLinear v-if="loading" color="primary" indeterminate />
    <div v-if="!loading && !error && !visibleRows.length" class="pa-8 text-center text-medium-emphasis">No units found.</div>
    <CatalogueOutline
      v-else-if="!loading && visibleRows.length"
      :rows="visibleRows"
      :units="outline?.units ?? []"
      :progress="enrolmentOutline?.progress.units"
      :unit-path="unitViewPath"
      :block-path="blockViewPath"
      :show-block-titles="true"
    />
  </VCard>
</template>

<style scoped>
.unit-search { max-width: 320px; }
.version-select { width: 180px; }
</style>
