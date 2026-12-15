<script setup lang="ts">
definePageMeta({
  redirect: to => ({
    path: `/courses/${encodeURIComponent(String(to.params.id))}/current/dashboard`,
    query: to.query,
    hash: to.hash,
  }),
})
</script>

<template>
  <div />
</template>
