<script setup lang="ts">
import type { UnitBlockComponent } from '~/types/course-resources'
import { contentText } from '~/utils/block-component-content'
import ContentFields from '../ContentFields.vue'

const props = defineProps<{ component: UnitBlockComponent }>()
const heading = computed(() => contentText(props.component.content?.heading) || contentText(props.component.content?.short_heading))
const introduction = computed(() => contentText(props.component.content?.introduction))
const level = computed(() => {
  const level = String(props.component.content?.heading_level ?? '')
  return /^[2-6]$/.test(level) ? level : '3'
})
</script>

<template>
  <div v-if="heading || introduction">
    <component :is="'h' + level" v-if="heading" class="text-h6">{{ heading }}</component>
    <p v-if="introduction" class="mt-2 text-pre-wrap">{{ introduction }}</p>
  </div>
  <ContentFields v-else :content="component.content" />
</template>
