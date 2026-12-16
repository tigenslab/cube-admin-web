<script setup lang="ts">
const store = useNotificationsStore()
</script>

<template>
  <VContainer>
    <ButtonsBase class="mb-6" to="/" variant="text">Back to dashboard</ButtonsBase>
    <h1 class="text-h4 font-weight-bold">Create notification</h1>
    <FormsVjsfInlineForm
      class="mt-6"
      :load-form="store.createForm"
      :save-form="store.createFromForm"
      save-label="Create notification"
      success-message="Notification created."
    />
  </VContainer>
</template>
