<script setup lang="ts">
const store = useUsersApi()
</script>

<template>
  <VContainer>
    <ButtonsBase class="mb-6" to="/users" variant="text">Back to users</ButtonsBase>
    <h1 class="text-h4 font-weight-bold">Create user</h1>
    <FormsVjsfInlineForm
      class="mt-6"
      :load-form="store.newForm"
      :save-form="store.create"
      save-label="Create user"
      @saved="navigateTo('/users')"
    />
  </VContainer>
</template>
