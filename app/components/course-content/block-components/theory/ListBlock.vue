<script setup lang="ts">
import type { UnitBlockComponent } from '~/types/course-resources'
import { contentText } from '~/utils/block-component-content'
import ContentFields from '../ContentFields.vue'

const props = defineProps<{ component: UnitBlockComponent }>()
const items = computed(() => {
  const rows = props.component.content?.list
  if (!Array.isArray(rows)) return []
  const text = rows.map(row => contentText(typeof row === 'string' ? row : row?.text))
  return text.every(Boolean) ? text : []
})
</script>

<template>
  <ul v-if="items.length" class="ps-5">
    <li v-for="(item, index) in items" :key="index" class="text-pre-wrap">{{ item }}</li>
  </ul>
  <ContentFields v-else :content="component.content" />
</template>
