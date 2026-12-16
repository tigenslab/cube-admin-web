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
const formOptions = computed(() => ({ debounceInputMs: 0, ...props.options }))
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
</script>

<template>
  <Vjsf v-if="!loadError" v-model="model" :options="formOptions" :schema="displaySchema" />
  <VAlert v-else class="mb-4" color="error" density="compact" variant="tonal">
    Unable to load the form. {{ loadError }}
  </VAlert>
</template>
