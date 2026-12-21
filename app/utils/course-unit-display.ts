import { displayShortTitle } from './short-title'

type CourseUnitDisplayFields = {
  code?: string
  title?: string
  short_titles?: unknown
  metadata?: Record<string, unknown>
}

export function displayCourseUnitCode(unit: CourseUnitDisplayFields) {
  return unit.code || ''
}

export function displayCourseUnitTitle(unit: CourseUnitDisplayFields) {
  return displayShortTitle(unit, 'Untitled unit')
}
