<script setup lang="ts">
const store = useEnrolmentsApi()
const route = useRoute()
const id = computed(() => String(route.params.id))
</script>

<template>
  <VContainer>
    <ButtonsBase class="mb-6" to="/enrolments" variant="text">Back to enrolments</ButtonsBase>
    <h1 class="text-h4 font-weight-bold">Assign trainers</h1>
    <FormsVjsfInlineForm
      class="mt-6"
      :load-key="id"
      :load-form="() => store.editForm(id)"
      :save-form="model => store.updateTrainers(id, model.trainer_ids || [])"
      save-label="Save trainers"
      @saved="navigateTo('/enrolments')"
    />
  </VContainer>
</template>
