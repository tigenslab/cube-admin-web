<script setup lang="ts">
import { contentText } from '~/utils/block-component-content'

const props = defineProps<{ content?: Record<string, unknown> }>()

const fields = computed(() => {
  const values: { label: string; value: string }[] = []
  function visit(value: unknown, label: string) {
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      const text = typeof value === 'string' ? contentText(value) : String(value)
      if (text) values.push({ label, value: text })
    } else if (Array.isArray(value)) {
      value.forEach((item, index) => visit(item, `${label} ${index + 1}`))
    } else if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) {
        if (['id', 'uid', 'type', 'component_id', 'choice_correct'].includes(key)) continue
        const name = key.replaceAll('_', ' ')
        visit(item, label ? `${label} · ${name}` : name)
      }
    }
  }
  visit(props.content, '')
  return values
})
</script>

<template>
  <dl v-if="fields.length" class="content-fields">
    <div v-for="(field, index) in fields" :key="index">
      <dt class="text-caption font-weight-medium text-capitalize">{{ field.label }}</dt>
      <dd>{{ field.value }}</dd>
    </div>
  </dl>
  <p v-else class="text-body-2 text-medium-emphasis">No displayable content in this component.</p>
</template>

<style scoped>
.content-fields { display: grid; gap: 12px; }
.content-fields dd { white-space: pre-line; overflow-wrap: anywhere; }
</style>
