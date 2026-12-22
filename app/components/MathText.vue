<script setup lang="ts">
import { renderMathParts } from '~/utils/math-text'

const props = defineProps<{ text: string }>()
const parts = computed(() => renderMathParts(props.text))
</script>

<template>
  <span><template v-for="(part, index) in parts" :key="index"><span v-if="part.kind === 'math'" v-html="part.html" /><template v-else>{{ part.value }}</template></template></span>
</template>
