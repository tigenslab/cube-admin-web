<script setup lang="ts">
import type { UnitBlockComponent } from '~/types/course-resources'
import ContentFields from '../ContentFields.vue'

defineProps<{ component: UnitBlockComponent }>()
</script>

<template>
  <ContentFields :content="{
    caption: component.content?.image_caption,
    image: component.content?.image,
    alt_text: component.content?.image_alt_text,
    citations: component.content?.citations,
  }" />
</template>
