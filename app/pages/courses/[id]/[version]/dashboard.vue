<script setup lang="ts">
import CourseDashboard from '~/components/course/CourseDashboard.vue'

definePageMeta({
  key: route => `course-dashboard:${route.params.id}`,
})
</script>

<template>
  <CourseDashboard />
</template>
