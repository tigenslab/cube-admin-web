<script setup lang="ts">
import { yearLevelLabel, type CourseDisplayFields } from '~/utils/course-display'

const props = withDefaults(defineProps<{
  course?: CourseDisplayFields | null
  fallback?: string
  showCode?: boolean
  allowUntypedYear?: boolean
}>(), { fallback: 'Untitled course' })

const title = computed(() => {
  const course = props.course
  return [props.showCode ? course?.code : '', course?.title].filter(Boolean).join(' — ') || props.fallback
})
const year = computed(() => props.course ? yearLevelLabel(props.course, props.allowUntypedYear) : '')
</script>

<template>
  <span class="course-title">
    <span class="course-title__text">{{ title }}</span>
    <VChip v-if="year" color="primary" size="x-small" variant="tonal">{{ year }}</VChip>
  </span>
</template>

<style scoped>
.course-title { display: inline-flex; align-items: center; gap: 0.5rem; max-inline-size: 100%; min-inline-size: 0; vertical-align: middle; }
.course-title__text { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; }
.course-title :deep(.v-chip) { flex-shrink: 0; }
</style>
