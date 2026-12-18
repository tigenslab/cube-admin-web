import { defineStore } from 'pinia'
import type { ApiFormSchema, ApiNewForm } from '~/types/api-form'
import type { Course } from '~/stores/courses'
import type { CatalogueOutlineRow, CatalogueUnitSnapshot } from '~/stores/catalogue'
import { useApiActions } from '~/composables/useApiActions'

export interface EnrolmentPerson {
  id: string
  first_name?: string
  last_name?: string
  username?: string
  email?: string
}

export interface EnrolmentCourse {
  id: string
  type?: Course['type']
  code?: string
  title?: string
  level?: number
}

export interface Enrolment {
  id: string
  account_id: string
  course_id: string
  course_version?: number
  attempt?: number
  learner_id: string
  trainer_ids: string[]
  status: EnrolmentStatus
  status_form?: ApiNewForm<{ status: EnrolmentStatus }> | null
  course?: EnrolmentCourse | null
  learner?: EnrolmentPerson | null
  trainers?: EnrolmentPerson[]
  permissions?: Record<string, boolean>
  created_at?: string
}

export type EnrolmentStatus = 'new' | 'in_progress' | 'submitted' | 'marking_pending' | 'not_yet_competent' | 'not_competent' | 'draft_not_competent' | 'competent' | 'draft_competent' | 'max_attempts_exceeded'
export type EnrolmentActivityType = 'view_course' | 'view_unit' | 'view_block' | 'submission_component' | 'update_enrolment_status' | 'grading_component'

export interface EnrolmentActivity {
  id: string
  enrolment_id: string
  user_id: string
  course_id: string
  unit_id?: string
  block_id?: string
  component_id?: string
  activity_type: EnrolmentActivityType
  attempt?: number
  activity_data?: Record<string, unknown>
  created_at: string
  updated_at?: string
}

export interface EnrolmentForm {
  schema: ApiFormSchema
  model: {
    course_id?: string
    learner_id?: string
    trainer_ids: string[]
    status: 'new'
  }
}

export interface UnitMarkForm {
  schema: ApiFormSchema
  model: { outcome: 'competent' | 'not_yet_competent' | 'not_competent'; draft: boolean; feedback?: string }
}

interface MarkingStatus {
  published?: { outcome: string; feedback?: string; marked_at: string }
  draft?: { outcome: string; feedback?: string; marked_at: string }
}

export interface EnrolmentUnitProgress {
  viewed: boolean
  completed: boolean
  viewed_block_ids: string[]
  answered_component_ids: string[]
  marking: MarkingStatus
  component_marking: Record<string, MarkingStatus>
}

export interface EnrolmentCourseOutline {
  enrolment: Enrolment
  course: Course
  selection: number | 'current'
  outline: { items: CatalogueOutlineRow[]; units: CatalogueUnitSnapshot[] }
  progress: { total_units: number; completed_units: number; marked_units: number; units: Record<string, EnrolmentUnitProgress> }
}

function normalizeTrainerIds(value: unknown): string[] {
  const ids = Array.isArray(value) ? value : value == null || value === '' ? [] : [value]
  return [...new Set(ids.map(String).filter(Boolean))]
}

export const useEnrolmentsStore = defineStore('enrolments', () => {
  const enrolments = ref<Enrolment[]>([])
  const session = useSessionStore()
  const enrolmentProgram = computed(() => session.currentProgramType)
  let scopeVersion = 0
  const { api, loading, actionLoading, error, request } = useApiActions('The enrolment request could not be completed.')

  async function search() {
    const currentScope = scopeVersion
    const items = await request(() => api<Enrolment[]>('/enrolments', { method: 'POST', body: {} }), 'Unable to load enrolments.')
    if (currentScope !== scopeVersion) return []
    enrolments.value = items
    return enrolments.value
  }

  watch([enrolmentProgram, () => session.currentRole], () => {
    scopeVersion++
    enrolments.value = []
  }, { flush: 'sync' })

  function outline(id: string) {
    return request(() => api<EnrolmentCourseOutline>(`/enrolments/${encodeURIComponent(id)}/outline`), 'Unable to load this enrolment outline.')
  }

  async function newForm(courseId?: string) {
    return request(() => api<{ vjsf: EnrolmentForm }>('/enrolments/new', { query: { course_id: courseId } }), 'Unable to load the enrolment form.', 'new')
  }

  async function editForm(id: string) {
    return request(() => api<{ vjsf: EnrolmentForm }>(`/enrolments/${id}/edit`), 'Unable to load trainer assignments.', `edit_${id}`)
  }

  async function create({ course_id, learner_id, trainer_ids }: Pick<EnrolmentForm['model'], 'course_id' | 'learner_id' | 'trainer_ids'>) {
    const body = { course_id, learner_id, trainer_ids: normalizeTrainerIds(trainer_ids), status: 'new' as const }
    return request(() => api<Enrolment>('/enrolments/create', { method: 'POST', body }), 'Unable to enrol the learner.', 'create')
  }

  async function updateTrainers(id: string, trainer_ids: string[]) {
    const body = { trainer_ids: normalizeTrainerIds(trainer_ids) }
    const updated = await request(() => api<Enrolment>(`/enrolments/edit/${id}`, { method: 'PATCH', body }), 'Unable to update trainers.', `update_${id}`)
    const index = enrolments.value.findIndex(item => item.id === id)
    if (index !== -1) enrolments.value[index] = { ...enrolments.value[index], ...updated }
    return updated
  }

  function activities(id: string, filters: Partial<Pick<EnrolmentActivity, 'user_id' | 'course_id' | 'unit_id' | 'block_id' | 'component_id' | 'activity_type'>> = {}) {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(filters)) {
      if (value != null && value !== '') query.set(key, String(value))
    }
    const queryString = query.toString()
    return request(() => api<{ items: EnrolmentActivity[] }>(`/enrolments/${encodeURIComponent(id)}/activities${queryString ? `?${queryString}` : ''}`).then(result => result.items), 'Unable to load activity history.', `activities_${id}`)
  }

  function recordActivity(id: string, data: {
    activity_type: Extract<EnrolmentActivityType, 'view_course' | 'view_unit' | 'view_block' | 'submission_component'>
    course_version?: number
    unit_id?: string
    block_id?: string
    component_id?: string
    activity_data?: Record<string, unknown>
  }, files: File[] = []) {
    const path = `/enrolments/${encodeURIComponent(id)}`
    const form = files.length ? new FormData() : null
    if (form) {
      form.set('activity', JSON.stringify(data))
      for (const file of files) form.append('files', file)
    }
    return request(() => api<{ item: EnrolmentActivity }>(`${path}/${form ? 'essay-answer' : 'activities'}`, {
      method: 'POST', body: form || data,
    }).then(result => result.item), 'Unable to save activity.', `activity_${id}`)
  }

  function downloadAnswerAttachment(id: string, activityId: string, attachmentId: string) {
    const path = `/enrolments/${encodeURIComponent(id)}/activities/${encodeURIComponent(activityId)}/attachments/${encodeURIComponent(attachmentId)}`
    return request(() => api<Blob>(path, { responseType: 'blob' }), 'Unable to download attachment.')
  }

  async function changeStatus(id: string, status: EnrolmentStatus, details: { unit_id?: string; course_version?: number } = {}) {
    const updated = await request(() => api<Enrolment>(`/enrolments/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { status, ...details } }), 'Unable to update enrolment status.', `status_${id}`)
    const index = enrolments.value.findIndex(item => item.id === id)
    if (index !== -1) enrolments.value[index] = { ...enrolments.value[index], ...updated }
    return updated
  }

  function markComponent(id: string, data: Record<string, unknown> & { unit_id: string; block_id: string; component_id: string }) {
    return request(() => api(`/enrolments/${encodeURIComponent(id)}/mark-component`, { method: 'POST', body: data }), 'Unable to save component marking.', `mark_component_${id}`)
  }

  function unitMarkForm(id: string) {
    return request(() => api<{ vjsf: UnitMarkForm }>(`/enrolments/${encodeURIComponent(id)}/mark-unit`), 'Unable to load the marking form.')
  }

  async function markUnit(id: string, data: { unit_id: string; course_version?: number } & UnitMarkForm['model']) {
    const result = await request(() => api<{ status: EnrolmentStatus }>(`/enrolments/${encodeURIComponent(id)}/mark-unit`, { method: 'POST', body: data }), 'Unable to save unit marking.', `mark_unit_${id}`)
    const index = enrolments.value.findIndex(item => item.id === id)
    if (index !== -1) enrolments.value[index] = { ...enrolments.value[index], status: result.status }
    return result
  }

  async function remove(id: string) {
    await request(() => api(`/enrolments/delete/${id}`, { method: 'DELETE' }), 'Unable to remove the enrolment.', `destroy_${id}`)
    enrolments.value = enrolments.value.filter(item => item.id !== id)
  }

  return { enrolments, loading, actionLoading, error, search, outline, newForm, editForm, create, updateTrainers, activities, recordActivity, downloadAnswerAttachment, changeStatus, markComponent, unitMarkForm, markUnit, remove }
})
