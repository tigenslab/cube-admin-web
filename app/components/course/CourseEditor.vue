<script setup lang="ts">
import type { Course } from '~/stores/courses'
import type { CourseResourceItem } from '~/types/course-resources'
import { pickApiFormFields, type ApiFormSchema } from '~/types/api-form'
import type { CatalogueBlockTitle, CatalogueCourseContent, CatalogueOutlineRow, CatalogueUnitSnapshot } from '~/stores/catalogue'
import CatalogueOutline from '~/components/CatalogueOutline.vue'
import { shortTitle } from '~/utils/short-title'
const props = defineProps<{ embedded?: boolean; courseId?: string; initialCourse?: Course }>()
const emit = defineEmits<{
  courseUpdated: [course: Course]
  contentUpdated: []
}>()
const route = useRoute()
const coursesStore = useCoursesStore()
const courseEdit = useCourseEditModel()
const courseUnitsApi = useCourseUnitsStore()
const unitsApi = useUnitsStore()
const catalogueApi = useCatalogueStore()
const course = ref<Course | null>(null)
const units = ref<CourseResourceItem[]>([])
const outline = ref<CourseResourceItem[]>([])
const search = ref('')
const loadingUnits = ref(false)
const submitting = ref(false)
const error = ref<string | null>(null)
const detailsDialog = ref(false)
const addDialog = ref(false)
const adding = ref(false)
const addError = ref('')
const addFormLoading = ref(false)
const courseUnitFormSchema = ref<ApiFormSchema | null>(null)
const unitCreateFormSchema = ref<ApiFormSchema | null>(null)
const addKind = ref<'group' | 'unit'>('unit')
const addUnitMode = ref<'existing' | 'create'>('existing')
const groupForm = ref<{ title?: string }>({})
const existingUnitForm = ref<{ unit_id?: string }>({})
const newUnitForm = ref<{ code?: string; title?: string }>({})
const editingGroup = ref<CourseResourceItem | null>(null)
const addParentGroupId = ref<string | null>(null)
const courseId = props.courseId || String(route.params.id)

const outlineTree = computed(() => {
  const unitById = new Map(units.value.map(unit => [unit.id, unit]))
  const nodes = new Map<string, CatalogueOutlineRow>()
  const roots: CatalogueOutlineRow[] = []
  for (const item of outline.value) {
    const isUnit = item.type === 'U' || item.type === 'CourseUnit::Unit' || Boolean(item.unit_id)
    const unit = item.unit_id ? unitById.get(item.unit_id) : undefined
    nodes.set(item.id, {
      ...item,
      type: isUnit ? 'U' : 'G',
      title: isUnit ? unit?.title || item.title || 'Untitled unit' : item.title || item.code || 'Untitled group',
      code: isUnit ? unit?.code || item.code : item.code,
      children: [],
    })
  }
  for (const item of outline.value) {
    const node = nodes.get(item.id)
    if (!node) continue
    const parentId = item.ancestry?.split('/').filter(Boolean).at(-1)
    const parent = parentId ? nodes.get(parentId) : undefined
    if (parent?.type === 'G') parent.children!.push(node)
    else roots.push(node)
  }
  const query = search.value.trim().toLowerCase()
  const filterRows = (rows: CatalogueOutlineRow[]): CatalogueOutlineRow[] => rows.flatMap((row) => {
    if (row.type === 'U') {
      const unit = row.unit_id ? unitById.get(row.unit_id) : undefined
      return !query || `${row.code || unit?.code || ''} ${row.title || unit?.title || ''} ${shortTitle(row) || ''} ${shortTitle(unit) || ''}`.toLowerCase().includes(query) ? [row] : []
    }
    const children = filterRows(row.children || [])
    return !query || children.length || `${row.title || ''} ${shortTitle(row) || ''}`.toLowerCase().includes(query) ? [{ ...row, children }] : []
  })
  return filterRows(roots)
})

const outlineUnits = computed<CatalogueUnitSnapshot[]>(() => units.value.map(unit => ({
  unit_id: unit.id,
  version: 0,
  unit: { id: unit.id, code: unit.code, title: unit.title, short_titles: unit.short_titles, metadata: unit.metadata },
  blocks: (unit as CourseResourceItem & { blocks?: CatalogueBlockTitle[] }).blocks || [],
})))
const catalogueUnitIds = computed(() => new Set(units.value.filter(unit => unit.catalogue_source).map(unit => unit.id)))

function flattenCatalogueOutline(rows: CatalogueOutlineRow[], ancestry = '', result: CourseResourceItem[] = []) {
  for (const row of rows) {
    const type = row.unit_id || row.type === 'CourseUnit::Unit' ? 'U' : row.type === 'CourseUnit::Group' ? 'G' : row.type
    const rowAncestry = String(row.ancestry ?? ancestry)
    result.push({ ...row, type, ancestry: rowAncestry, catalogue_source: true })
    const childAncestry = type === 'G' ? [rowAncestry, row.id].filter(Boolean).join('/') : rowAncestry
    flattenCatalogueOutline(row.children || [], childAncestry, result)
  }
  return result
}
const availableUnits = computed(() => courseUnitFormSchema.value?.properties?.unit_id?.oneOf || [])
const addParentLabel = computed(() => {
  if (!addParentGroupId.value) return 'Course root'
  const parent = outline.value.find(item => item.id === addParentGroupId.value)
  return parent?.title || parent?.code || 'Selected group'
})
const addVjsfSchema = computed<ApiFormSchema | null>(() => {
  if (addKind.value === 'group') return pickApiFormFields(courseUnitFormSchema.value, 'title')
  if (addUnitMode.value === 'existing') {
    return availableUnits.value.length ? pickApiFormFields(courseUnitFormSchema.value, 'unit_id') : null
  }
  return pickApiFormFields(unitCreateFormSchema.value, 'code', 'title')
})
const courseDetailsDraft = computed({
  get: () => courseEdit.form.value?.model,
  set: (model) => { if (courseEdit.form.value && model) courseEdit.form.value.model = model },
})
const addDraft = computed({
  get: () => addKind.value === 'group' ? groupForm.value : addUnitMode.value === 'existing' ? existingUnitForm.value : newUnitForm.value,
  set: (value: { title?: string; unit_id?: string; code?: string }) => {
    if (addKind.value === 'group') groupForm.value = value
    else if (addUnitMode.value === 'existing') existingUnitForm.value = value
    else newUnitForm.value = value
  },
})

async function deleteOutlineItem(item: CourseResourceItem) {
  const isGroup = item.type === 'G'
  const label = isGroup ? item.title || 'this group and its contents' : 'this unit from the course'
  if (!confirm(`Remove ${label}?${isGroup ? ' Its nested groups and unit links will also be removed from this course.' : ''}`)) return
  try {
    if (isGroup) {
      const descendants = outline.value
        .filter(candidate => candidate.ancestry?.split('/').filter(Boolean).includes(item.id))
        .sort((a, b) => (b.ancestry?.split('/').filter(Boolean).length || 0) - (a.ancestry?.split('/').filter(Boolean).length || 0))
      for (const descendant of descendants) await courseUnitsApi.remove(courseId, descendant.id)
    }
    await courseUnitsApi.remove(courseId, item.id)
    await loadUnits()
    emit('contentUpdated')
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to remove this course item.')
  }
}

function deleteGroup(groupId: string) {
  const group = outline.value.find(item => item.id === groupId)
  if (group) return deleteOutlineItem(group)
}

function removeUnitReference(referenceId: string) {
  const reference = outline.value.find(item => item.id === referenceId)
  if (reference) return deleteOutlineItem(reference)
}

async function loadUnits(initialCourse?: Course) {
  loadingUnits.value = true
  try {
    const current = initialCourse?.current_outline ? initialCourse : await coursesStore.show(courseId, true)
    course.value = current
    if (!current.current_outline) throw new Error('The course outline was not returned.')
    const catalogueData = current.catalogue_course_id ? await catalogueApi.course(current.catalogue_course_id) : null
    const localUnits = current.current_outline.units
    const catalogueUnits: CourseResourceItem[] = (catalogueData?.units || []).map(reference => ({
      ...reference.unit,
      id: reference.unit.id || reference.unit_id,
      version: reference.version,
      type: 'U',
      blocks: reference.blocks,
      catalogue_source: true,
    }))
    units.value = [...catalogueUnits, ...localUnits]
    outline.value = [
      ...(catalogueData ? flattenCatalogueOutline(catalogueData.course_units) : []),
      ...current.current_outline.items,
    ]
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to load course units.')
  } finally {
    loadingUnits.value = false
  }
}

onMounted(() => loadUnits(props.initialCourse))

async function openCourseDetails() {
  if (!course.value) return
  detailsDialog.value = true
  error.value = null
  if (!await courseEdit.load(course.value)) error.value = courseEdit.error.value
}

async function submit() {
  if (!course.value || !courseEdit.form.value) return
  submitting.value = true
  error.value = null
  try {
    const updated = await courseEdit.save()
    if (!updated) {
      error.value = courseEdit.error.value
      return
    }
    course.value = updated
    emit('courseUpdated', updated)
    detailsDialog.value = false
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to update course.')
  } finally {
    submitting.value = false
  }
}

async function loadAddFormSchemas() {
  addFormLoading.value = true
  addError.value = ''
  courseUnitFormSchema.value = null
  unitCreateFormSchema.value = null
  try {
    if (editingGroup.value) {
      const { vjsf } = await courseUnitsApi.editForm(courseId, editingGroup.value.id)
      courseUnitFormSchema.value = vjsf.schema
      unitCreateFormSchema.value = null
      groupForm.value.title = String(vjsf.model.title || '')
      return
    }
    const [courseUnitForm, unitForm] = await Promise.all([
      courseUnitsApi.newForm(courseId, true),
      unitsApi.newForm(courseId),
    ])
    courseUnitFormSchema.value = courseUnitForm.vjsf.schema
    unitCreateFormSchema.value = unitForm.vjsf.schema
    groupForm.value.title = String(courseUnitForm.vjsf.model.title || '')
    existingUnitForm.value.unit_id = courseUnitForm.vjsf.model.unit_id || ''
    addUnitMode.value = availableUnits.value.length ? 'existing' : 'create'
    newUnitForm.value.code = String(unitForm.vjsf.model.code || '')
    newUnitForm.value.title = String(unitForm.vjsf.model.title || '')
  } catch (cause) {
    addError.value = getApiErrorMessage(cause, 'Unable to load the create form.')
  } finally {
    addFormLoading.value = false
  }
}

async function openAddDialog() {
  editingGroup.value = null
  addKind.value = 'unit'
  addUnitMode.value = availableUnits.value.length ? 'existing' : 'create'
  Object.assign(groupForm.value, { title: '' })
  Object.assign(existingUnitForm.value, { unit_id: '' })
  Object.assign(newUnitForm.value, { code: '', title: '' })
  addParentGroupId.value = null
  addError.value = ''
  addDialog.value = true
  await loadAddFormSchemas()
}

async function openAddUnitDialog(groupId?: string, kind: 'group' | 'unit' = 'unit') {
  editingGroup.value = null
  const group = groupId ? outline.value.find(item => item.id === groupId) : undefined
  addKind.value = kind
  addUnitMode.value = availableUnits.value.length ? 'existing' : 'create'
  Object.assign(groupForm.value, { title: '' })
  Object.assign(existingUnitForm.value, { unit_id: '' })
  Object.assign(newUnitForm.value, { code: '', title: '' })
  addParentGroupId.value = group?.id || null
  addError.value = ''
  addDialog.value = true
  await loadAddFormSchemas()
}

async function editGroup(groupId: string) {
  editingGroup.value = outline.value.find(item => item.id === groupId) || null
  if (!editingGroup.value) return
  addKind.value = 'group'
  groupForm.value.title = editingGroup.value.title || ''
  addParentGroupId.value = editingGroup.value.ancestry?.split('/').filter(Boolean).at(-1) || null
  addError.value = ''
  addDialog.value = true
  await loadAddFormSchemas()
}

async function addToCourse() {
  if (adding.value || addFormLoading.value || !addVjsfSchema.value) return
  const groupTitle = groupForm.value.title?.trim()
  const { unit_id: existingUnitId } = existingUnitForm.value
  const code = newUnitForm.value.code?.trim()
  const title = newUnitForm.value.title?.trim()
  if (addKind.value === 'group' && !groupTitle) {
    addError.value = 'Enter a group name.'
    return
  }
  if (addKind.value === 'unit' && addUnitMode.value === 'existing' && !existingUnitId) {
    addError.value = 'Select a unit to add.'
    return
  }
  if (addKind.value === 'unit' && addUnitMode.value === 'create' && (!code || !title)) {
    addError.value = 'Enter a code and title for the new unit.'
    return
  }

  adding.value = true
  addError.value = ''
  try {
    if (!course.value?.package_id) throw new Error('This course is not linked to a package.')
    const parentGroup = addParentGroupId.value
      ? outline.value.find(item => item.id === addParentGroupId.value)
      : undefined
    if (addParentGroupId.value && !parentGroup) throw new Error('The parent group could not be found. Reload the course and try again.')
    const ancestry = parentGroup ? [parentGroup.ancestry, parentGroup.id].filter(Boolean).join('/') : ''
    const siblings = outline.value.filter(item => (item.ancestry || '') === ancestry)
    const position = Math.max(0, ...siblings.map(item => item.position || 0)) + 1
    const unitId = addKind.value === 'unit'
      ? addUnitMode.value === 'create'
        ? (await unitsApi.save(courseId, {
            package_id: course.value.package_id,
            code,
            title,
            content: {},
          })).id
        : existingUnitId
      : ''
    const data = addKind.value === 'group'
      ? { ...(!editingGroup.value ? { type: 'G', package_id: course.value.package_id } : {}), title: groupTitle, ancestry, position: editingGroup.value?.position || position }
      : { type: 'U', package_id: course.value.package_id, unit_id: unitId, ancestry, position }
    await courseUnitsApi.save(courseId, data, editingGroup.value?.id)
    addDialog.value = false
    editingGroup.value = null
    await loadUnits()
    emit('contentUpdated')
  } catch (cause) {
    addError.value = getApiErrorMessage(cause, 'Unable to add item to the course.')
  } finally {
    adding.value = false
  }
}

function unitEditPath(unitId: string) {
  if (catalogueUnitIds.value.has(unitId)) {
    return `/courses/${encodeURIComponent(courseId)}/current/units/${encodeURIComponent(unitId)}/view`
  }
  return `/courses/${encodeURIComponent(courseId)}/current/units/${encodeURIComponent(unitId)}/edit`
}

function blockEditPath(unitId: string, blockId: string) {
  if (catalogueUnitIds.value.has(unitId)) {
    return `/courses/${encodeURIComponent(courseId)}/current/units/${encodeURIComponent(unitId)}/view/blocks/${encodeURIComponent(blockId)}`
  }
  return `${unitEditPath(unitId)}/blocks/${encodeURIComponent(blockId)}`
}
</script>

<template>
  <section v-if="!props.embedded" class="page-header mb-8">
    <div>
      <div class="text-overline text-primary font-weight-bold">LEARNING</div>
      <h1 class="text-h4 font-weight-bold mt-1"><CourseTitle :course="course" fallback="Edit course" /></h1>
    </div>
    <div class="d-flex ga-3">
      <VBtn :to="`/courses/${courseId}/dashboard`" variant="text">Back</VBtn>
      <VBtn color="primary" prepend-icon="mdi-pencil-outline" :disabled="!course?.permissions?.update" @click="openCourseDetails">Course details</VBtn>
    </div>
  </section>
  <div v-else class="d-flex justify-end pa-5 pb-0">
    <VBtn color="primary" prepend-icon="mdi-pencil-outline" @click="openCourseDetails">Edit course details</VBtn>
  </div>
  <VAlert v-if="error && !detailsDialog" class="mb-5" color="error" density="compact" variant="tonal">{{ error }}</VAlert>

  <VCard class="mt-6" rounded="xl" variant="flat">
    <div class="d-flex align-center justify-space-between ga-4 bg-grey-lighten-4 px-5 py-2">
      <VTextField v-model="search" class="unit-search" density="compact" hide-details placeholder="Search" prepend-inner-icon="mdi-magnify" rounded="lg" variant="solo" />
      <VBtn v-if="course?.permissions?.update" color="primary" prepend-icon="mdi-plus" variant="text" @click="openAddDialog">Add to course</VBtn>
    </div>
    <VProgressLinear v-if="loadingUnits" color="primary" indeterminate />
    <div v-if="!loadingUnits && !outlineTree.length" class="pa-8 text-center text-medium-emphasis">No units found.</div>
    <CatalogueOutline
      v-if="outlineTree.length"
      :rows="outlineTree"
      :units="outlineUnits"
      :unit-path="unitEditPath"
      :block-path="blockEditPath"
      :show-block-titles="true"
    >
      <template #actions="{ row }">
        <VChip v-if="row.catalogue_source" size="x-small" variant="tonal">Catalogue</VChip>
        <template v-else-if="row.type === 'G'">
          <VBtn v-if="course?.permissions?.update" density="compact" prepend-icon="mdi-plus" size="small" variant="text" @click.stop="openAddUnitDialog(row.id)">Add to group</VBtn>
          <VBtn v-if="course?.permissions?.update" aria-label="Edit group" density="compact" icon="mdi-pencil-outline" size="small" variant="text" @click.stop="editGroup(row.id)" />
          <VBtn v-if="course?.permissions?.delete" aria-label="Delete group" color="error" density="compact" icon="mdi-delete-outline" size="small" variant="text" @click.stop="deleteGroup(row.id)" />
        </template>
        <VBtn v-else-if="row.type === 'U' && course?.permissions?.delete" color="error" density="compact" prepend-icon="mdi-delete-outline" size="small" variant="text" @click.stop="removeUnitReference(row.id)">Remove from course</VBtn>
      </template>
    </CatalogueOutline>
  </VCard>

  <FormsVjsfFormDialog
    v-model="detailsDialog"
    v-model:draft="courseDetailsDraft"
    :schema="courseEdit.form.value?.schema"
    :loading="courseEdit.loading.value"
    :save-form="submit"
    :error="error"
    :busy="submitting"
    title="Course details"
    keep-open
  />

  <FormsVjsfFormDialog
    v-model="addDialog"
    v-model:draft="addDraft"
    :title="editingGroup ? 'Edit group' : 'Add to course'"
    :schema="addVjsfSchema"
    :save-form="addToCourse"
    :error="addError"
    :loading="addFormLoading"
    :busy="adding"
    :save-label="editingGroup ? 'Save group' : 'Add'"
    max-width="600"
    keep-open
  >
    <template #before-fields>
      <VRadioGroup v-model="addKind" inline class="mb-2">
        <VRadio label="Individual unit" value="unit" />
        <VRadio label="Create group" value="group" />
      </VRadioGroup>
      <div class="mb-4 text-body-2 text-medium-emphasis">Adding under: <strong>{{ addParentLabel }}</strong></div>
      <template v-if="addKind === 'unit'">
        <VRadioGroup v-model="addUnitMode" inline class="mb-2">
          <VRadio label="Select existing unit" value="existing" :disabled="!availableUnits.length" />
          <VRadio label="Create new unit" value="create" />
        </VRadioGroup>
        <div v-if="!addFormLoading && addUnitMode === 'existing' && !availableUnits.length" class="text-body-2 text-medium-emphasis">All available units are already in this course.</div>
      </template>
    </template>
  </FormsVjsfFormDialog>
</template>

<style scoped>
.unit-search { max-width: 320px; }
.unit-banner {
  min-height: 100px;
  background: linear-gradient(145deg, #d9987d, #f2c0a3 58%, #c87860);
}
</style>
