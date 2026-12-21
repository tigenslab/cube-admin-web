import { defineStore } from 'pinia'
import type { ApiFormSchema } from '~/types/api-form'
import type { CourseResourceItem, VersionMetadata } from '~/types/course-resources'
import type { CatalogueBlockTitle, CatalogueCourseContent } from '~/stores/catalogue'
import { useApiActions } from '~/composables/useApiActions'

export interface Course {
  id: string
  title: string
  code: string
  package_id?: string
  catalogue_course_id?: string
  type: string
  status: string
  import_job?: { notification_id?: string; status: string }
  level?: number
  published_version?: number
  versions?: VersionMetadata[]
  permissions?: Record<string, boolean>
  content?: Record<string, unknown>
  created_at?: string
  updated_at?: string
  current_outline?: { items: CourseResourceItem[]; units: (CourseResourceItem & { blocks?: CatalogueBlockTitle[] })[] }
}

export interface CoursePublishJob { job: { notification_id: string; status: string } }
export interface CourseCreateInput { type?: string; package_id: string; level?: number; code?: string; title?: string }

export type CourseOutlineSnapshot = Pick<CatalogueCourseContent, 'version' | 'course_units' | 'units'> & { course: Partial<Course> }

interface CourseDashboardData {
  course: Course
  selection: number | 'current' | null
  snapshot: CourseOutlineSnapshot | null
  catalogue_versions: number[]
}

export const useCoursesStore = defineStore('courses', () => {
  const session = useSessionStore()
  const courses = ref<Course[]>([])
  const { api, loading, actionLoading, error, request } = useApiActions('The course request could not be completed.')

  async function search() {
    const program = session.currentProgramType
    const role = session.currentRole
    const data = await request(() => api<Course[]>('/courses', {
        method: 'POST',
        body: {}
      }), 'Unable to load courses.')
    if (session.currentProgramType !== program || session.currentRole !== role) return []
    courses.value = data
    return courses.value
  }

  watch([() => session.currentProgramType, () => session.currentRole], () => { courses.value = [] }, { flush: 'sync' })

  async function show(id: string, includeOutline = false) {
    return request(() => api<Course>(`/courses/${encodeURIComponent(id)}`, {
      query: includeOutline ? { include: 'outline' } : undefined,
    }), 'Unable to load the course.')
  }

  async function dashboard(id: string, version?: string) {
    return request(() => api<CourseDashboardData>(`/courses/${encodeURIComponent(id)}`, {
      query: { include: 'dashboard', version },
    }), 'Unable to load the course dashboard.')
  }

  async function version(id: string, version: number) {
    return request(() => api<CourseOutlineSnapshot>(`/courses/${encodeURIComponent(id)}/versions/${version}`), 'Unable to load the course version.')
  }

  async function versionUnit(id: string, version: number, unitId: string) {
    return request(() => api<{ course: Partial<Course>; version: number; unit: Record<string, any>; blocks: Record<string, any>[] }>(
      `/courses/${encodeURIComponent(id)}/versions/${version}/units/${encodeURIComponent(unitId)}`,
    ), 'Unable to load the course unit.')
  }

  async function editForm(id: string) {
    return request(() => api<{ vjsf: { schema: ApiFormSchema; model: Partial<Course> } }>(`/courses/${id}/edit`), 'Unable to load the course form.', `edit_${id}`)
  }

  async function newForm(packageId?: string) {
    return request(() => api<{ program_type: string; vjsf: { schema: ApiFormSchema; model: CourseCreateInput } }>('/courses/new', {
      query: packageId ? { package_id: packageId } : undefined,
    }), 'Unable to load the course form.', 'new')
  }

  async function create(course: CourseCreateInput) {
    return request(() => api<Course>('/courses/create', {
      method: 'POST',
      body: { ...course, content: {} }
    }), 'Unable to create the course.', 'create')
  }

  async function changeStatus(id: string, status: string) {
    const updated = await request(() => api<Course | CoursePublishJob>(`/courses/${id}/update_status`, { method: 'POST', body: { status } }), 'Unable to change the course status.')
    if ('job' in updated) return updated
    const index = courses.value.findIndex(course => course.id === id)
    if (index !== -1) courses.value[index] = { ...courses.value[index], ...updated }
    return updated
  }

  async function update(id: string, course: Partial<Omit<Course, 'id'>>) {
    return request(() => api<Course>(`/courses/${id}`, { method: 'PUT', body: course }), 'Unable to update the course.', `update_${id}`)
  }

  async function remove(id: string) {
    await request(() => api(`/courses/${id}`, { method: 'DELETE' }), 'Unable to delete the course.', `destroy_${id}`)
    courses.value = courses.value.filter(course => course.id !== id)
  }

  return {
    courses, loading, actionLoading, error,
    index: search, search, show, dashboard, version, versionUnit, edit: editForm, editForm, new: newForm, newForm,
    create, update, changeStatus, destroy: remove, remove,
  }
})
