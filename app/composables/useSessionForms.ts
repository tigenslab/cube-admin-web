import type { ApiFormSchema } from '~/types/api-form'

export function useSessionForm(path: string, immediate = true) {
  const api = useApi()
  return useAsyncData(`session-form-${path}`, () =>
    api<{ vjsf: { schema: ApiFormSchema } }>(`/sessions${path}`).then(({ vjsf }) => vjsf.schema),
  { server: false, immediate })
}
