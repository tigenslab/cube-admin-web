import type { ApiFormSchema } from '~/types/api-form'

export function useSessionForms() {
  const api = useApi()
  return useAsyncData('session-form-schemas', () =>
    api<{ forms: Record<string, ApiFormSchema> }>('/sessions/forms').then(({ forms }) => forms),
  { server: false })
}
