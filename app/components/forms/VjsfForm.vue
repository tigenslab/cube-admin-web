<script setup lang="ts">
import { apiFormDisplaySchema, type ApiFormSchema } from '~/types/api-form'
import { defineComponent, h } from 'vue'
import { VProgressLinear } from 'vuetify/components'

const props = defineProps<{
  schema: ApiFormSchema
  options?: Record<string, unknown>
}>()

const model = defineModel<Record<string, any>>({ required: true })
const displaySchema = computed(() => apiFormDisplaySchema(props.schema))
const api = useApi()
const config = useRuntimeConfig()
const appOrigin = useRequestURL().origin
function fetchOptions(url: string, options: RequestInit) {
  const requestUrl = new URL(url, appOrigin)
  const apiUrl = requestUrl.origin === appOrigin ? `${requestUrl.pathname}${requestUrl.search}` : url
  return api(apiUrl, options)
}
const formOptions = computed(() => ({
  debounceInputMs: 0,
  fetchBaseURL: config.public.apiBase,
  fetch: fetchOptions,
  ...props.options,
}))
const ready = ref(false)
const loadError = ref('')
const EmptyVjsf = defineComponent({ setup: () => () => h('span') })
const LoadingVjsf = defineComponent({
  setup: () => () => h('div', { class: 'pa-4', role: 'status' }, [
    h(VProgressLinear, { color: 'primary', indeterminate: true }),
    h('div', { class: 'mt-3 text-body-2 text-medium-emphasis' }, 'Loading form…'),
  ]),
})
const Vjsf = defineAsyncComponent({
  loader: () => import('@koumoul/vjsf'),
  loadingComponent: LoadingVjsf,
  errorComponent: EmptyVjsf,
  onError(cause, _retry, fail) {
    loadError.value = cause instanceof Error ? cause.message : 'VJSF could not be loaded.'
    fail()
  },
})
defineExpose({ ready })
</script>

<template>
  <Vjsf v-if="!loadError" v-model="model" :options="formOptions" :schema="displaySchema" @update:state="ready = true" />
  <VAlert v-else class="mb-4" color="error" density="compact" variant="tonal">
    Unable to load the form. {{ loadError }}
  </VAlert>
</template>
