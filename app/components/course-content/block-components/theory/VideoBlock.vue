<script setup lang="ts">
import type { UnitBlockComponent } from '~/types/course-resources'
import ContentFields from '../ContentFields.vue'

defineProps<{ component: UnitBlockComponent }>()
</script>

<template>
  <ContentFields :content="{
    title: component.content?.title,
    video: component.content?.video,
    citations: component.content?.citations,
  }" />
</template>
