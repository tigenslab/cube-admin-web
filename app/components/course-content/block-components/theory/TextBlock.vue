<script setup lang="ts">
import type { UnitBlockComponent } from '~/types/course-resources'
import { contentText } from '~/utils/block-component-content'
import ContentFields from '../ContentFields.vue'

const props = defineProps<{ component: UnitBlockComponent }>()
const text = computed(() => contentText(props.component.content?.main_content))
const citations = computed(() => contentText(props.component.content?.citations))
</script>

<template>
  <div v-if="text || citations">
    <p v-if="text" class="text-pre-wrap"><MathText :text="text" /></p>
    <p v-if="citations" class="mt-2 text-caption text-medium-emphasis text-pre-wrap"><MathText :text="citations" /></p>
  </div>
  <ContentFields v-else :content="component.content" />
</template>
