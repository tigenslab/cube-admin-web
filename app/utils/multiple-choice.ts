import type { UnitBlockComponent } from '~/types/course-resources'

export function isMultipleChoice(component: UnitBlockComponent) {
  return component.type === 'T:MCQ' || component.type === 'A:MCQ'
}

export function multipleChoiceField(component: UnitBlockComponent) {
  return component.activity_forms?.submission_component?.properties?.selected_choice_ids
}

export function multipleChoiceOptions(component: UnitBlockComponent) {
  return (multipleChoiceField(component)?.items?.oneOf || []).flatMap(option =>
    typeof option.const === 'string' && typeof option.title === 'string'
      ? [{ id: option.const, label: option.title }]
      : [])
}

export function selectedMultipleChoiceIds(component: UnitBlockComponent, answer?: Record<string, unknown>) {
  const selection = answer?.selected_choice_ids
  if (!Array.isArray(selection)) return []
  const validIds = new Set(multipleChoiceOptions(component).map(({ id }) => id))
  return [...new Set(selection.filter((id): id is string => typeof id === 'string' && validIds.has(id)))]
}
