export type CourseDisplayFields = {
  type?: string
  level?: number
  code?: string
  title?: string
}

const schoolV9Types = ['SCH:V9:PRI', 'SCH:V9:SEC', 'SCH:V9:SEN']

export const isSchoolV9Type = (type?: string) => Boolean(type && schoolV9Types.includes(type))

export function yearLevelLabel(course: CourseDisplayFields, allowUntypedYear = false) {
  const { type, level } = course
  const hasSchoolYear = isSchoolV9Type(type) || (allowUntypedYear && !type)
  return hasSchoolYear && level !== undefined && Number.isInteger(level) && level >= 1 && level <= 12
    ? `Year ${level}` : ''
}

export function displayCourseTitle(course: CourseDisplayFields, fallback = 'Untitled course') {
  return [course.title || fallback, yearLevelLabel(course)].filter(Boolean).join(' - ')
}
