<script setup lang="ts">
import type { UnitBlockComponent } from '~/types/course-resources'
import { contentText } from '~/utils/block-component-content'
import ContentFields from '../ContentFields.vue'

const props = defineProps<{ component: UnitBlockComponent }>()
const active = ref(0)
const tabs = computed(() => {
  const rows = props.component.content?.list
  if (!Array.isArray(rows) || rows.some(row => !contentText(row?.title) && !contentText(row?.content))) return []
  return rows.map((row, index) => ({
    title: contentText(row.title) || `Tab ${index + 1}`,
    content: contentText(row.content),
  }))
})
watch(tabs, rows => {
  if (active.value >= rows.length) active.value = 0
})
</script>

<template>
  <div v-if="tabs.length">
    <VTabs v-model="active" color="primary" density="compact" aria-label="Component tabs">
      <VTab v-for="(tab, index) in tabs" :key="index" :value="index">{{ tab.title }}</VTab>
    </VTabs>
    <VWindow v-model="active" class="mt-3">
      <VWindowItem v-for="(tab, index) in tabs" :key="index" :value="index">
        <p class="text-pre-wrap">{{ tab.content }}</p>
      </VWindowItem>
    </VWindow>
  </div>
  <ContentFields v-else :content="component.content" />
</template>
