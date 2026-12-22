<script setup lang="ts">
import type { CourseResourceItem, UnitBlockComponent } from '~/types/course-resources'
import type { Course } from '~/stores/courses'
import type { ApiFormSchema } from '~/types/api-form'
import type { UnitViewerTreeNode } from '~/components/course-content/UnitViewerTree.vue'
import type { CourseUnitNavigationRow } from '~/components/course-content/CourseUnitNavigation.vue'
import UnitViewerTree from '~/components/course-content/UnitViewerTree.vue'
import CourseUnitNavigation from '~/components/course-content/CourseUnitNavigation.vue'
import BlockComponentContent from '~/components/course-content/BlockComponentContent.vue'
import { componentIcon, componentLabel } from '~/components/course-content/block-components/registry'
import { isMultipleChoice, multipleChoiceField, selectedMultipleChoiceIds } from '~/utils/multiple-choice'
import { displayCourseUnitCode, displayCourseUnitTitle } from '~/utils/course-unit-display'
import { shortTitle } from '~/utils/short-title'
import { compareBlockPosition, firstRootBlock } from '~/utils/block-order'
import type { Enrolment, EnrolmentActivity, EnrolmentStatus, UnitMarkForm } from '~/stores/enrolments'

const route = useRoute()
const router = useRouter()
const enrolmentId = route.path.startsWith('/enrolments/') && typeof route.params.id === 'string' ? route.params.id : ''
const courseId = String(route.params.courseId || route.params.id)
const unitId = String(route.params.unitId)
const courses = useCoursesStore()
const unitsApi = useUnitsStore()
const unitBlocksApi = useUnitBlocksStore()
const courseUnitsApi = useCourseUnitsStore()
const unitBlockComponentsApi = useUnitBlockComponentsStore()
const catalogueApi = useCatalogueStore()
const enrolmentsApi = useEnrolmentsStore()
const session = useSessionStore()
const course = ref<Course | null>(null)
const courseUnits = ref<CourseUnitNavigationRow[]>([])
const catalogueCourseId = ref<string | null>(null)
const unit = ref<CourseResourceItem | null>(null)
const blocks = ref<CourseResourceItem[]>([])
const blockComponents = ref<UnitBlockComponent[]>([])
const activeBlockId = ref<string | null>(null)
const componentsLoading = ref(false)
const activeEnrolment = ref<Enrolment | null>(null)
const activityHistory = ref<EnrolmentActivity[]>([])
const activityError = ref('')
const answerDrafts = ref<Record<string, Record<string, unknown>>>({})
const answerFiles = ref<Record<string, File[]>>({})
const answerSaving = ref<Record<string, boolean>>({})
const downloadingAttachment = ref('')
const unitMarkDialog = ref(false)
const unitMarkForm = shallowRef<{ id: string; vjsf: UnitMarkForm } | null>(null)
const componentMarkFields = ref<Record<string, Record<string, unknown>>>({})
const componentMarkSaving = ref<Record<string, boolean>>({})
const isLearner = computed(() => String(session.currentRole || '').toLowerCase() === 'learner')
const canAnswer = computed(() => Boolean(activeEnrolment.value && isLearner.value && activeEnrolment.value.status === 'in_progress'))
const canStart = computed(() => Boolean(activeEnrolment.value && isLearner.value && activeEnrolment.value.status === 'new'))
const canRetry = computed(() => Boolean(activeEnrolment.value && isLearner.value && activeEnrolment.value.status === 'not_yet_competent'))
const canMark = computed(() => Boolean(activeEnrolment.value
  && String(session.currentRole || '').toLowerCase() === 'trainer'
  && ['submitted', 'marking_pending'].includes(activeEnrolment.value.status || 'new')))
const canRecordActivity = computed(() => canAnswer.value || canMark.value)
const unitActivityHistory = computed(() => activityHistory.value.filter(activity =>
  String(activity.enrolment_id) === enrolmentId && String(activity.unit_id || '') === unitId,
).slice().reverse())
const openGroups = ref<string[]>([])
const openCourseUnitGroups = ref<string[]>([])
const loading = ref(true)
const error = ref('')
const enrolledVersion = ref<number | 'current' | null>(null)
const selectedVersion = computed(() => {
  if (enrolmentId) return typeof enrolledVersion.value === 'number' ? enrolledVersion.value : null
  const value = Number(route.params.version || route.query.version)
  return Number.isInteger(value) && value > 0 ? value : null
})
const isCatalogueUnit = computed(() => Boolean(catalogueCourseId.value))
const selectedCatalogueVersion = ref<number | null>(null)
const catalogueCourseVersion = ref<number | null>(null)
const activityCourseVersion = computed(() => isCatalogueUnit.value ? catalogueCourseVersion.value : selectedVersion.value)
const versionSegment = computed(() => selectedVersion.value ? String(selectedVersion.value) : 'current')
const courseDashboardPath = computed(() => enrolmentId
  ? `/enrolments/${encodeURIComponent(enrolmentId)}/dashboard`
  : `/courses/${courseId}/${versionSegment.value}/dashboard`)
const courseUnitCount = computed(() => {
  const count = (rows: CourseUnitNavigationRow[]): number => rows.reduce((sum, row) => sum + (row.type === 'U' ? 1 : count(row.children)), 0)
  return count(courseUnits.value)
})
const flatCourseUnits = computed(() => {
  const units: CourseUnitNavigationRow[] = []
  const visit = (rows: CourseUnitNavigationRow[]) => {
    for (const row of rows) {
      if (row.type === 'U' && row.unit_id) units.push(row)
      visit(row.children)
    }
  }
  visit(courseUnits.value)
  return units
})
const activeBlock = computed(() => blocks.value.find(block => block.id === activeBlockId.value) || null)
let componentsRequest = 0

async function loadEnrolmentActivity() {
  const enrolment = activeEnrolment.value
  if (!enrolment) return
  try {
    const history = await enrolmentsApi.activities(enrolment.id)
    activityHistory.value = history
    answerDrafts.value = {}
    answerFiles.value = {}
    for (const activity of history) {
      const version = activity.activity_data?.course_version
      if (activity.activity_type === 'submission_component' && activity.attempt === enrolment.attempt && activity.component_id && activity.activity_data
        && (version === undefined || version === activityCourseVersion.value)) {
        answerDrafts.value[activity.component_id] = { ...activity.activity_data }
      }
    }
    if (!canRecordActivity.value) return
    await enrolmentsApi.recordActivity(enrolment.id, { activity_type: 'view_course' })
    await recordView('view_unit')
    if (activeBlockId.value) await recordView('view_block', activeBlockId.value)
  } catch (cause) {
    activityError.value = getApiErrorMessage(cause, 'Unable to load enrolment activity.')
  }
}

async function recordView(activity_type: 'view_unit' | 'view_block', blockId?: string) {
  if (!activeEnrolment.value || !canRecordActivity.value) return
  try {
    await enrolmentsApi.recordActivity(activeEnrolment.value.id, {
      activity_type,
      unit_id: unitId,
      course_version: activityCourseVersion.value ?? undefined,
      ...(blockId ? { block_id: blockId } : {}),
    })
    activityHistory.value = await enrolmentsApi.activities(activeEnrolment.value.id, { unit_id: unitId })
  } catch (cause) {
    activityError.value = getApiErrorMessage(cause, 'Unable to record course activity.')
  }
}

async function saveAnswer(component: UnitBlockComponent) {
  const enrolment = activeEnrolment.value
  if (!enrolment || answerSaving.value[component.id] || !canSaveAnswer(component)) return
  answerSaving.value[component.id] = true
  activityError.value = ''
  try {
    const files = component.type === 'A:ESS' ? answerFiles.value[component.id] || [] : []
    const saved = await enrolmentsApi.recordActivity(enrolment.id, {
      activity_type: 'submission_component', unit_id: unitId, block_id: activeBlockId.value || undefined,
      component_id: component.id,
      course_version: activityCourseVersion.value ?? undefined,
      activity_data: isMultipleChoice(component)
        ? { selected_choice_ids: selectedMultipleChoiceIds(component, answerDrafts.value[component.id]) }
        : answerDrafts.value[component.id] || {},
    }, files)
    if (files.length) answerFiles.value[component.id] = []
    activityHistory.value = [...activityHistory.value.filter(item => item.id !== saved.id), saved]
    const history = await enrolmentsApi.activities(enrolment.id, { unit_id: unitId })
    activityHistory.value = history.some(item => item.id === saved.id) ? history : [...history, saved]
  } catch (cause) {
    activityError.value = getApiErrorMessage(cause, 'Unable to save your answer.')
  } finally {
    answerSaving.value[component.id] = false
  }
}

async function submitUnit() {
  if (!activeEnrolment.value || !canAnswer.value) return
  activityError.value = ''
  try {
    activeEnrolment.value = await enrolmentsApi.changeStatus(activeEnrolment.value.id, 'submitted', {
      unit_id: unitId, course_version: activityCourseVersion.value ?? undefined,
    })
    activityHistory.value = await enrolmentsApi.activities(activeEnrolment.value.id, { unit_id: unitId })
  } catch (cause) {
    activityError.value = getApiErrorMessage(cause, 'Unable to submit this unit for marking.')
  }
}

async function startAnotherAttempt() {
  if (!activeEnrolment.value || (!canRetry.value && !canStart.value)) return
  activityError.value = ''
  try {
    activeEnrolment.value = await enrolmentsApi.changeStatus(activeEnrolment.value.id, 'in_progress')
    answerDrafts.value = {}
    answerFiles.value = {}
    for (const component of blockComponents.value) {
      if (component.activity_forms?.submission_component) {
        answerDrafts.value[component.id] = formDefaults(component.activity_forms.submission_component)
      }
    }
  } catch (cause) {
    activityError.value = getApiErrorMessage(cause, 'Unable to start another attempt.')
  }
}

async function markComponent(component: UnitBlockComponent) {
  if (!activeEnrolment.value || !activeBlockId.value || !canMark.value || !component.activity_forms?.grading_component) return
  componentMarkSaving.value[component.id] = true
  activityError.value = ''
  try {
    await enrolmentsApi.markComponent(activeEnrolment.value.id, {
      ...componentMarkFields.value[component.id],
      unit_id: unitId, block_id: activeBlockId.value, component_id: component.id,
      course_version: activityCourseVersion.value ?? undefined,
    })
    activityHistory.value = await enrolmentsApi.activities(activeEnrolment.value.id, { unit_id: unitId })
  } catch (cause) {
    activityError.value = getApiErrorMessage(cause, 'Unable to save component marking.')
  } finally {
    componentMarkSaving.value[component.id] = false
  }
}

async function loadUnitMarkForm() {
  const id = activeEnrolment.value?.id
  if (!id || !canMark.value) throw new Error('Unit marking is unavailable.')
  if (unitMarkForm.value?.id === id) return unitMarkForm.value
  const { vjsf } = await enrolmentsApi.unitMarkForm(id)
  return unitMarkForm.value = { id, vjsf }
}

async function markUnit(model: UnitMarkForm['model']) {
  const enrolment = activeEnrolment.value
  if (!enrolment || !canMark.value) throw new Error('Unit marking is unavailable.')
  const result = await enrolmentsApi.markUnit(enrolment.id, {
    ...model, unit_id: unitId, course_version: activityCourseVersion.value ?? undefined,
  })
  enrolment.status = result.status
  if (unitMarkForm.value?.id === enrolment.id) {
    unitMarkForm.value = { id: enrolment.id, vjsf: { ...unitMarkForm.value.vjsf, model } }
  }
}

async function refreshUnitActivity() {
  if (!activeEnrolment.value) return
  try {
    activityHistory.value = await enrolmentsApi.activities(activeEnrolment.value.id, { unit_id: unitId })
  } catch (cause) {
    activityError.value = getApiErrorMessage(cause, 'Unable to load unit activity.')
  }
}

function formDefaults(form: ApiFormSchema) {
  return Object.fromEntries(Object.entries(form.properties || {}).flatMap(([key, field]) =>
    field.default === undefined ? [] : [[key, structuredClone(toRaw(field.default))]],
  ))
}

watch(blockComponents, components => {
  for (const { id, activity_forms: forms } of components) {
    if (forms?.submission_component) answerDrafts.value[id] ??= formDefaults(forms.submission_component)
    if (forms?.grading_component) componentMarkFields.value[id] ??= formDefaults(forms.grading_component)
  }
})

watch(activeBlockId, async (blockId) => {
  const request = ++componentsRequest
  blockComponents.value = []
  error.value = ''
  if (!blockId) {
    componentsLoading.value = false
    return
  }
  void recordView('view_block', blockId)
  if (selectedVersion.value || isCatalogueUnit.value) {
    const block = activeBlock.value as (CourseResourceItem & { components?: UnitBlockComponent[] }) | null
    blockComponents.value = block?.components || []
    componentsLoading.value = false
    return
  }
  componentsLoading.value = true
  try {
    const result = await unitBlockComponentsApi.list(courseId, unitId, blockId)
    if (request === componentsRequest) blockComponents.value = result.items
  } catch (cause) {
    if (request === componentsRequest) error.value = getApiErrorMessage(cause, 'Unable to load block components.')
  } finally {
    if (request === componentsRequest) componentsLoading.value = false
  }
})
const tree = computed(() => {
  const nodes = new Map<string, UnitViewerTreeNode>()
  for (const block of blocks.value) nodes.set(block.id, { ...block, children: [] })
  const roots: UnitViewerTreeNode[] = []
  for (const node of nodes.values()) {
    const parentId = node.ancestry?.split('/').filter(Boolean).at(-1)
    const parent = parentId ? nodes.get(parentId) : undefined
    if (parent) parent.children.push(node)
    else roots.push(node)
  }
  const sort = (items: UnitViewerTreeNode[]) => {
    items.sort(compareBlockPosition)
    items.forEach(node => sort(node.children))
  }
  sort(roots)
  return roots
})

function blockTitle(block: CourseResourceItem) {
  return shortTitle(block) || block.title || String(block.content?.title || block.metadata?.title || 'Untitled block')
}

function originalBlockTitle(block: CourseResourceItem) {
  if (!shortTitle(block)) return ''
  const original = block.content?.title || block.metadata?.title || block.title
  return typeof original === 'string' && original.trim() && original.trim() !== blockTitle(block).trim() ? original : ''
}

const originalUnitTitle = computed(() => {
  if (!shortTitle(unit.value)) return ''
  const original = unit.value?.title
  return original?.trim() && original.trim() !== displayCourseUnitTitle(unit.value || {}).trim() ? original : ''
})

function canSaveAnswer(component: UnitBlockComponent) {
  if (component.type === 'A:ESS') {
    const answer = answerDrafts.value[component.id]?.answer
    return canAnswer.value && Boolean(component.activity_forms?.submission_component)
      && Boolean((typeof answer === 'string' && answer.trim()) || answerFiles.value[component.id]?.length)
  }
  return canAnswer.value && Boolean(component.activity_forms?.submission_component)
    && (!isMultipleChoice(component) || selectedMultipleChoiceIds(component, answerDrafts.value[component.id]).length > 0)
}

function activityAttachments(activity: EnrolmentActivity) {
  const files = activity.activity_data?.attachments
  if (!Array.isArray(files)) return []
  return files.filter((file): file is { id: string; name: string } =>
    typeof file?.id === 'string' && typeof file?.name === 'string')
}

async function downloadAttachment(activity: EnrolmentActivity, attachment: { id: string; name: string }) {
  if (!activeEnrolment.value || downloadingAttachment.value) return
  downloadingAttachment.value = attachment.id
  activityError.value = ''
  try {
    const file = await enrolmentsApi.downloadAnswerAttachment(activeEnrolment.value.id, activity.id, attachment.id)
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = attachment.name
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (cause) {
    activityError.value = getApiErrorMessage(cause, 'Unable to download attachment.')
  } finally {
    downloadingAttachment.value = ''
  }
}

function blockPath(blockId: string) {
  if (enrolmentId) {
    return `${enrolmentUnitPath(unitId)}/blocks/${encodeURIComponent(blockId)}`
  }
  return `/courses/${encodeURIComponent(courseId)}/${versionSegment.value}/units/${encodeURIComponent(unitId)}/view/blocks/${encodeURIComponent(blockId)}`
}

function enrolmentUnitPath(targetUnitId: string) {
  return `/enrolments/${encodeURIComponent(enrolmentId)}/courses/${encodeURIComponent(courseId)}/units/${encodeURIComponent(targetUnitId)}/view`
}

function setCourseUnits(rows: unknown[], unitItems: unknown[] = []) {
  const flattened: Record<string, any>[] = []
  const flatten = (items: unknown[], ancestry = '') => {
    for (const item of items) {
      const row = item as Record<string, any>
      const rowAncestry = String(row.ancestry ?? ancestry)
      flattened.push({ ...row, ancestry: rowAncestry })
      const childAncestry = [rowAncestry, row.id].filter(Boolean).join('/')
      flatten(Array.isArray(row.children) ? row.children : [], childAncestry)
    }
  }
  flatten(rows)
  const unitsById = new Map(unitItems.map(item => {
    const unit = item as Record<string, any>
    return [String(unit.unit_id || unit.id || unit.unit?.id || ''), unit] as const
  }))
  const nodes = new Map<string, CourseUnitNavigationRow>()
  for (const row of flattened) {
    const unitId = row.unit_id ? String(row.unit_id) : undefined
    const isUnit = Boolean(unitId) || row.type === 'U' || row.type === 'CourseUnit::Unit'
    const id = String(row.id || unitId || '')
    if (!id) continue
    const unit = unitId ? unitsById.get(unitId) : undefined
    const info = unit?.unit || unit
    nodes.set(id, {
      id,
      type: isUnit ? 'U' : 'G',
      ...(isUnit ? { unit_id: unitId || id } : {}),
      title: isUnit ? info?.title || row.title : row.title,
      short_titles: [shortTitle(isUnit ? info : row) || shortTitle(row)].filter((value): value is string => Boolean(value)),
      code: isUnit ? info?.code || row.code : row.code,
      children: [],
    })
  }
  const roots: CourseUnitNavigationRow[] = []
  for (const row of flattened) {
    const node = nodes.get(String(row.id || row.unit_id || ''))
    if (!node) continue
    const parentId = String(row.ancestry || '').split('/').filter(Boolean).at(-1)
    const parent = parentId ? nodes.get(parentId) : undefined
    if (parent) parent.children.push(node)
    else roots.push(node)
  }
  courseUnits.value = roots
  const groupIds: string[] = []
  const collectGroups = (items: CourseUnitNavigationRow[]) => {
    for (const item of items) {
      if (item.type !== 'U') groupIds.push(item.id)
      collectGroups(item.children)
    }
  }
  collectGroups(roots)
  openCourseUnitGroups.value = groupIds
}

async function navigateToUnit(nextUnitId: string) {
  if (!nextUnitId || nextUnitId === unitId) return
  await router.push(enrolmentId
    ? enrolmentUnitPath(nextUnitId)
    : `/courses/${encodeURIComponent(courseId)}/${versionSegment.value}/units/${encodeURIComponent(nextUnitId)}/view`)
}

function selectCourseUnit(nextUnitId: string, collapse: () => void) {
  if (nextUnitId !== unitId) navigateToUnit(nextUnitId)
  collapse()
}

function selectBlock(blockId: string) {
  activeBlockId.value = blockId
  if (route.params.blockId !== blockId) router.push(blockPath(blockId))
}

watch(() => route.params.blockId, (value) => {
  if (typeof value === 'string' && blocks.value.some(block => block.id === value)) activeBlockId.value = value
})

async function load() {
  loading.value = true
  error.value = ''
  activeBlockId.value = null
  blockComponents.value = []
  activeEnrolment.value = null
  activityHistory.value = []
  try {
    const enrolled = enrolmentId ? await enrolmentsApi.outline(enrolmentId) : null
    if (enrolled) {
      if (String(enrolled.course.id) !== courseId || !enrolled.outline.units.some(item => String(item.unit_id) === unitId)) {
        throw new Error('This unit is not part of the enrolled course.')
      }
      enrolledVersion.value = enrolled.selection
      activeEnrolment.value = enrolled.enrolment
      setCourseUnits(enrolled.outline.items, enrolled.outline.units)
    }
    const courseData = enrolled?.course ?? await courses.show(courseId)
    course.value = courseData
    catalogueCourseId.value = courseData.catalogue_course_id || null
    if (isCatalogueUnit.value) {
      if (!enrolled) {
        const courseSnapshot = await catalogueApi.course(catalogueCourseId.value!, selectedVersion.value || undefined)
        setCourseUnits(courseSnapshot.course_units, courseSnapshot.units)
      }
      const snapshot = await catalogueApi.courseUnit(catalogueCourseId.value!, selectedVersion.value || undefined, unitId)
      unit.value = { id: unitId, ...snapshot.unit } as CourseResourceItem
      blocks.value = flattenSnapshotBlocks(snapshot.blocks)
      selectedCatalogueVersion.value = snapshot.unit_version
      catalogueCourseVersion.value = snapshot.course_version
    } else if (selectedVersion.value) {
      const [courseSnapshot, snapshot] = await Promise.all([
        enrolled ? null : courses.version(courseId, selectedVersion.value),
        courses.versionUnit(courseId, selectedVersion.value, unitId),
      ])
      if (courseSnapshot) setCourseUnits(courseSnapshot.course_units || [], courseSnapshot.units || [])
      unit.value = { id: unitId, ...snapshot.unit } as CourseResourceItem
      blocks.value = flattenSnapshotBlocks(snapshot.blocks)
    } else {
      const [unitData, blockData, courseUnitData] = await Promise.all([
        unitsApi.list(courseId),
        unitBlocksApi.list(courseId, unitId),
        enrolled ? null : courseUnitsApi.list(courseId),
      ])
      unit.value = unitData.items.find(item => item.id === unitId) || null
      blocks.value = blockData.items
      if (courseUnitData) setCourseUnits(courseUnitData.items, courseUnitData.units)
    }
    if (!unit.value) throw new Error('Unit not found.')
    await loadEnrolmentActivity()
    openGroups.value = blocks.value
      .filter(block => ['T:G', 'A:G'].includes(block.type))
      .map(block => block.id)
    const requestedId = typeof route.params.blockId === 'string' ? route.params.blockId : null
    if (requestedId && blocks.value.some(block => block.id === requestedId)) {
      activeBlockId.value = requestedId
    } else if (!blocks.value.some(block => block.id === activeBlockId.value)) {
      activeBlockId.value = firstRootBlock(blocks.value)?.id || null
    }
    if (activeBlockId.value && route.params.blockId !== activeBlockId.value) {
      await router.replace(blockPath(activeBlockId.value))
    } else if (!activeBlockId.value && route.params.blockId) {
      await router.replace(enrolmentId
        ? enrolmentUnitPath(unitId)
        : `/courses/${courseId}/${versionSegment.value}/units/${unitId}/view`)
    }
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to load unit content.')
  } finally {
    loading.value = false
  }
}

function flattenSnapshotBlocks(rows: Record<string, any>[], ancestry = '', result: CourseResourceItem[] = []) {
  for (const block of rows) {
    const blockAncestry = String(block.ancestry ?? ancestry)
    result.push({ ...block, ancestry: blockAncestry })
    flattenSnapshotBlocks(block.children || [], [blockAncestry, block.id].filter(Boolean).join('/'), result)
  }
  return result
}

onMounted(load)
watch(selectedVersion, () => {
  if (!enrolmentId) load()
})
</script>

<template>
  <NuxtLayout name="unit-builder">
    <template #course-title>
      <div class="course-title-bar">
        <VBtn aria-label="Back to course dashboard" icon="mdi-arrow-left" :to="courseDashboardPath" variant="text" />
        <div class="course-title-text">
          <div class="course-title-name"><CourseTitle :course="course" fallback="Course" /></div>
          <div v-if="course?.code" class="text-caption text-medium-emphasis">{{ course.code }}</div>
        </div>
        <VSpacer />
      </div>
    </template>

    <template #course-unit-count>{{ courseUnitCount }}</template>

    <template #course-units="{ collapse }">
      <VList v-if="courseUnitCount" v-model:opened="openCourseUnitGroups" class="course-unit-tree" density="compact" nav>
        <CourseUnitNavigation :rows="courseUnits" :selected-unit-id="unitId" @select="selectCourseUnit($event, collapse)" />
      </VList>
      <VList v-else class="course-unit-tree" density="compact" nav>
        <VListItem disabled prepend-icon="mdi-information-outline" title="No units in this course" />
      </VList>
    </template>

    <template #course-units-rail>
      <VListItem
        v-for="row in flatCourseUnits"
        :key="row.id"
        :active="row.unit_id === unitId"
        :aria-label="`${displayCourseUnitCode(row)}: ${displayCourseUnitTitle(row)}`"
        :title="displayCourseUnitTitle(row)"
        :subtitle="displayCourseUnitCode(row)"
        prepend-icon="mdi-book-open-page-variant-outline"
        @click="navigateToUnit(row.unit_id!)"
      />
    </template>

    <template #sidebar>
    <aside class="viewer-sidebar">
      <div class="unit-heading">
        <VIcon color="primary" icon="mdi-book-open-page-variant-outline" size="22" />
        <div class="unit-heading-text">
          <div class="text-caption text-medium-emphasis">{{ displayCourseUnitCode(unit || {}) || 'Unit' }}</div>
          <div class="d-flex align-center flex-wrap ga-2">
            <strong><MathText :text="displayCourseUnitTitle(unit || {})" /></strong>
            <VChip v-if="enrolmentId && enrolledVersion !== null" size="x-small" variant="tonal">
              {{ enrolledVersion === 'current' ? 'Current version' : `Enrolled version ${enrolledVersion}` }}
            </VChip>
          </div>
          <small v-if="originalUnitTitle" class="original-title text-medium-emphasis"><MathText :text="originalUnitTitle" /></small>
        </div>
        <VMenu location="end">
          <template #activator="{ props }">
            <VBtn v-bind="props" aria-label="Unit view actions" icon="mdi-dots-vertical" variant="text" />
          </template>
          <VList>
            <VListItem v-if="!enrolmentId && !loading && !selectedVersion && !isCatalogueUnit" prepend-icon="mdi-pencil-outline" title="Edit unit" :to="`/courses/${courseId}/current/units/${unitId}/edit`" />
            <VDivider class="my-1" />
            <VListItem prepend-icon="mdi-arrow-left" title="Course dashboard" :to="courseDashboardPath" />
          </VList>
        </VMenu>
      </div>
      <VChip v-if="isCatalogueUnit && selectedCatalogueVersion" class="mx-4 mb-2 align-self-start" color="primary" size="x-small" variant="tonal">Source version {{ selectedCatalogueVersion }}</VChip>

      <VProgressLinear v-if="loading" color="primary" indeterminate />
      <div class="viewer-tree">
        <div v-if="!loading && !tree.length && !error" class="ma-3 pa-4 rounded-lg text-body-2 text-medium-emphasis bg-grey-lighten-4">No blocks in this unit yet.</div>
        <VList v-else v-model:opened="openGroups" class="unit-block-list" density="comfortable" nav>
          <UnitViewerTree :nodes="tree" :active-id="activeBlockId" :title="blockTitle" @select="selectBlock" />
        </VList>
      </div>
      <div class="viewer-account"><SessionAccountMenu /></div>
    </aside>
    </template>

    <div class="viewer-shell">
    <main class="viewer-main">
      <section class="viewer-content">
        <VAlert v-if="activityError" class="mb-4" color="error" variant="tonal">{{ activityError }}</VAlert>
        <div v-if="canAnswer || canStart || canRetry || canMark" class="d-flex flex-wrap align-center justify-end ga-2 mb-5">
          <VChip v-if="activeEnrolment" size="small" variant="tonal">{{ (activeEnrolment.status || 'new').replaceAll('_', ' ') }}</VChip>
          <VBtn v-if="canAnswer" color="primary" prepend-icon="mdi-send-outline" variant="flat" @click="submitUnit">Submit unit</VBtn>
          <VBtn v-if="canStart" color="primary" prepend-icon="mdi-play" variant="flat" @click="startAnotherAttempt">Start learning</VBtn>
          <VBtn v-if="canRetry" color="primary" prepend-icon="mdi-refresh" variant="flat" @click="startAnotherAttempt">Start another attempt</VBtn>
          <VBtn v-if="canMark" prepend-icon="mdi-clipboard-check-outline" variant="outlined" @click="unitMarkDialog = true">Mark unit</VBtn>
        </div>
        <template v-if="activeBlock">
          <div class="workspace-heading">
            <div>
              <div class="text-overline text-medium-emphasis">{{ displayCourseUnitCode(unit || {}) || 'Course unit' }}</div>
              <h1 class="text-h4 font-weight-bold"><MathText :text="blockTitle(activeBlock)" /></h1>
              <small v-if="originalBlockTitle(activeBlock)" class="original-title text-medium-emphasis"><MathText :text="originalBlockTitle(activeBlock)" /></small>
            </div>
            <VChip color="primary" prepend-icon="mdi-shape-outline" variant="tonal">{{ activeBlock.type }}</VChip>
          </div>
          <VCard class="block-summary-card mb-6" rounded="xl" variant="flat">
            <VCardText class="pa-6">
              <div class="d-flex align-center ga-3 mb-3">
                <VAvatar color="primary" rounded="lg" variant="tonal"><VIcon icon="mdi-file-document-outline" /></VAvatar>
                <div>
                  <div class="text-subtitle-1 font-weight-medium">Block overview</div>
                  <div class="text-caption text-medium-emphasis">{{ displayCourseUnitTitle(unit || {}) }}</div>
                </div>
              </div>
              <p v-if="activeBlock.content?.description" class="block-description text-body-1">
                {{ activeBlock.content.description }}
              </p>
              <div v-else class="text-body-2 text-medium-emphasis">This block has no overview text.</div>
            </VCardText>
          </VCard>
          <div class="components-section">
            <div class="d-flex align-end justify-space-between mb-4">
              <div>
                <h2 class="text-h6 font-weight-bold">Block content</h2>
                <div class="text-body-2 text-medium-emphasis">{{ blockComponents.length }} {{ blockComponents.length === 1 ? 'component' : 'components' }}</div>
              </div>
            </div>
            <div v-if="componentsLoading" class="component-loading"><VProgressCircular color="primary" indeterminate size="24" /><span>Loading content…</span></div>
            <VCard v-else-if="!blockComponents.length" class="empty-components pa-8 text-center" rounded="xl" variant="flat">
              <VAvatar class="mb-3" color="grey" size="48" variant="tonal"><VIcon icon="mdi-text-box-outline" /></VAvatar>
              <div class="text-subtitle-1 font-weight-medium">No content yet</div>
              <div class="text-body-2 text-medium-emphasis mt-1">This block does not contain any components.</div>
            </VCard>
            <div v-else class="component-grid">
              <VCard v-for="(component, index) in blockComponents" :key="component.id" class="component-card" rounded="xl" variant="flat">
                <VCardTitle class="d-flex align-center ga-3 px-5 pt-5 pb-2 text-subtitle-1">
                  <VAvatar color="primary" rounded="lg" size="38" variant="tonal"><VIcon :icon="componentIcon(component.type)" size="20" /></VAvatar>
                  <span>{{ componentLabel(component.type) }}</span>
                  <VSpacer />
                  <span class="text-caption text-medium-emphasis">{{ String(index + 1).padStart(2, '0') }}</span>
                </VCardTitle>
                <VCardText class="component-card-content px-5 pb-5 pt-3">
                  <BlockComponentContent
                    v-model:answer="answerDrafts[component.id]"
                    v-model:files="answerFiles[component.id]"
                    :component="component"
                    :can-answer="canAnswer && Boolean(component.activity_forms?.submission_component)"
                    :show-answer-key="component.type === 'A:ESS' && Boolean(activeEnrolment) && !isLearner"
                    :answer-busy="answerSaving[component.id]"
                  />
                  <div v-if="canAnswer && component.activity_forms?.submission_component && (!isMultipleChoice(component) || multipleChoiceField(component))" class="mt-5">
                    <FormsVjsfForm v-if="!isMultipleChoice(component) && component.type !== 'A:ESS'" v-model="answerDrafts[component.id]" :schema="component.activity_forms.submission_component" />
                    <ButtonsBase color="primary" :disabled="!canSaveAnswer(component)" :loading="answerSaving[component.id]" @click="saveAnswer(component)">Save answer</ButtonsBase>
                  </div>
                  <div v-if="canMark && component.activity_forms?.grading_component" class="component-marking mt-5">
                    <div class="text-subtitle-2 mb-3">Trainer marking</div>
                    <FormsVjsfInlineForm
                      v-model="componentMarkFields[component.id]"
                      :schema="component.activity_forms.grading_component"
                      :save-form="() => markComponent(component)"
                      :busy="componentMarkSaving[component.id]"
                      save-label="Save marking"
                    />
                  </div>
                </VCardText>
              </VCard>
            </div>
          </div>
          <VCard v-if="activeEnrolment && unitActivityHistory.length" class="activity-history mt-8" rounded="xl" variant="flat">
            <VCardTitle class="px-5 pt-5">Activity and marking history</VCardTitle>
            <VList density="compact">
              <VListItem v-for="activity in unitActivityHistory" :key="activity.id" :title="activity.activity_type.replaceAll('_', ' ')">
                <template #subtitle>
                  {{ new Date(activity.updated_at || activity.created_at).toLocaleString() }} · {{ activity.user_id }}<span v-if="activity.activity_data?.feedback || activity.activity_data?.answer"> · {{ String(activity.activity_data.feedback || activity.activity_data.answer) }}</span>
                </template>
                <div v-if="activityAttachments(activity).length" class="d-flex flex-wrap ga-2 py-2">
                  <VBtn
                    v-for="attachment in activityAttachments(activity)"
                    :key="attachment.id"
                    prepend-icon="mdi-paperclip"
                    size="small"
                    variant="tonal"
                    :loading="downloadingAttachment === attachment.id"
                    :disabled="Boolean(downloadingAttachment)"
                    @click="downloadAttachment(activity, attachment)"
                  >{{ attachment.name }}</VBtn>
                </div>
                <template #append>
                  <span v-if="activity.activity_data?.outcome" class="text-body-2 font-weight-medium">{{ String(activity.activity_data.outcome).replaceAll('_', ' ') }}{{ activity.activity_data.draft ? ' · Draft' : '' }}</span>
                  <span v-else-if="activity.activity_data?.new_status" class="text-body-2">{{ String(activity.activity_data.new_status).replaceAll('_', ' ') }}</span>
                </template>
              </VListItem>
            </VList>
          </VCard>
        </template>
        <VCard v-else-if="loading" class="workspace-empty mx-auto pa-10 text-center" max-width="560" rounded="xl" variant="flat">
          <VProgressCircular class="mb-4" color="primary" indeterminate />
          <div class="text-h6 font-weight-bold">Loading course content</div>
          <div class="text-body-2 text-medium-emphasis mt-2">The unit structure and blocks are on their way.</div>
        </VCard>
        <VCard v-else-if="!tree.length" class="workspace-empty mx-auto pa-10 text-center" max-width="560" rounded="xl" variant="flat">
          <VAvatar class="mb-4" color="grey" size="56" variant="tonal"><VIcon icon="mdi-text-box-outline" size="28" /></VAvatar>
          <div class="text-h6 font-weight-bold">No blocks in this unit</div>
          <div class="text-body-2 text-medium-emphasis mt-2">There is no block content available to display.</div>
        </VCard>
        <VCard v-else class="workspace-empty mx-auto pa-10 text-center" max-width="560" rounded="xl" variant="flat">
          <VAvatar class="mb-4" color="primary" size="56" variant="tonal"><VIcon icon="mdi-cursor-default-click-outline" size="28" /></VAvatar>
          <div class="text-h6 font-weight-bold">Select a block to get started</div>
          <div class="text-body-2 text-medium-emphasis mt-2">Choose an item from the Unit Blocks sidebar to view its content.</div>
        </VCard>
      </section>
    </main>
    </div>
    <FormsVjsfFormDialog
      v-model="unitMarkDialog"
      :load-key="activeEnrolment?.id ?? null"
      :load-form="loadUnitMarkForm"
      :save-form="markUnit"
      :can-submit="model => Boolean(model.outcome)"
      title="Mark unit"
      save-label="Save marking"
      max-width="560"
      @saved="refreshUnitActivity"
    />
    <template #footer>
      <VAlert v-if="error" class="footer-error" color="error" density="compact" variant="tonal">{{ error }}</VAlert>
    </template>
  </NuxtLayout>
</template>

<style scoped>
.viewer-shell { width: 100%; height: 100%; min-width: 0; min-height: 0; background: #f6f7fb; }
.viewer-sidebar { display: flex; width: 100%; height: 100%; min-height: 0; flex-direction: column; }
.course-title-bar { display: flex; width: 100%; min-width: 0; align-items: center; gap: 14px; padding: 0 24px; }
.course-title-text { min-width: 0; line-height: 1.25; }
.course-title-name { overflow: hidden; font-size: 1rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.course-unit-tree { max-height: calc(100vh - 180px); overflow-y: auto; padding: 4px 8px 8px; }
.course-unit-tree :deep(.v-list-item) { min-height: 42px; border-radius: 8px; }
.course-unit-tree :deep(.v-list-item--active) { color: rgb(var(--v-theme-primary)); background: rgba(var(--v-theme-primary), .08); }
.unit-heading { display: flex; min-width: 0; align-items: center; gap: 12px; margin: 12px; padding: 14px; border: 1px solid #e7e9ef; border-radius: 12px; background: rgb(var(--v-theme-surface)); }
.unit-heading-text { flex: 1; min-width: 0; font-size: 14px; }
.unit-heading-text strong { display: block; overflow: hidden; font-size: .9rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.original-title { display: block; margin-top: 4px; overflow-wrap: anywhere; }
.viewer-tree { flex: 1; min-height: 0; overflow: auto; padding: 0 8px 8px; }
.unit-block-list { padding: 4px; }
.unit-block-list :deep(.v-list-item) { min-height: 44px; margin-block: 2px; border-radius: 9px; }
.unit-block-list :deep(.v-list-item--active) { color: rgb(var(--v-theme-primary)); background: rgba(var(--v-theme-primary), .1); }
.viewer-account { display: flex; min-height: 56px; align-items: center; border-top: 1px solid #e7e9ef; padding: 4px 8px; }
.viewer-account :deep(.account-button) { justify-content: flex-start; width: 100%; }
.viewer-main { display: flex; width: 100%; height: 100%; min-width: 0; min-height: 0; flex-direction: column; }
.viewer-content { width: min(100%, 1180px); flex: 1; overflow: auto; margin-inline: auto; padding: 32px clamp(20px, 4vw, 56px) 48px; }
.workspace-heading { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-bottom: 24px; }
.block-summary-card, .component-card, .empty-components, .workspace-empty { border: 1px solid #e7e9ef; background: rgb(var(--v-theme-surface)); box-shadow: 0 2px 8px #10182808; }
.block-description { max-width: 850px; margin: 0; color: #475467; line-height: 1.7; white-space: pre-line; }
.components-section { margin-top: 28px; }
.component-grid { display: grid; gap: 16px; }
.component-card { overflow: hidden; }
.component-marking, .activity-history { border-top: 1px solid #e7e9ef; }
.component-card-content { display: grid; gap: 14px; }
.component-loading { display: flex; align-items: center; gap: 12px; padding: 24px; color: #667085; }
.empty-components { color: #344054; }
.workspace-empty { margin-top: 10vh; }

@media (max-width: 900px) {
  .course-title-bar { gap: 8px; padding-inline: 8px; }
  .viewer-content { padding: 24px 18px 36px; }
}

@media (max-width: 600px) {
  .course-title-bar { gap: 4px; }
  .course-title-name { max-width: 32vw; font-size: .875rem; }
  .course-title-bar :deep(.v-btn) { min-width: 0; padding-inline: 8px; font-size: .75rem; }
  .workspace-heading { align-items: flex-start; flex-direction: column; }
}
</style>
