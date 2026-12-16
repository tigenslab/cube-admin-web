<script setup lang="ts">
import type { UnitBlockComponent } from '~/types/course-resources'
import { contentText } from '~/utils/block-component-content'
import ContentFields from '../ContentFields.vue'

const props = defineProps<{ component: UnitBlockComponent }>()
const heading = computed(() => contentText(props.component.content?.heading) || contentText(props.component.content?.short_heading))
const introduction = computed(() => contentText(props.component.content?.introduction))
const citations = computed(() => contentText(props.component.content?.citations))
</script>

<template>
  <section v-if="heading || introduction || citations">
    <h3 v-if="heading" class="text-subtitle-1 font-weight-medium">{{ heading }}</h3>
    <p v-if="introduction" class="mt-2 text-pre-wrap">{{ introduction }}</p>
    <p v-if="citations" class="mt-2 text-caption text-medium-emphasis text-pre-wrap">{{ citations }}</p>
  </section>
  <ContentFields v-else :content="component.content" />
</template>
