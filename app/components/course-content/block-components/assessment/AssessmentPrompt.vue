<script setup lang="ts">
import { contentText } from '~/utils/block-component-content'

defineProps<{ question?: unknown }>()
</script>

<template>
  <div>
    <h3 class="text-subtitle-2 text-medium-emphasis">Question</h3>
    <p class="assessment-prompt mt-1 text-body-1">{{ contentText(question) || 'No question has been added yet.' }}</p>
  </div>
</template>

<style scoped>
.assessment-prompt { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
