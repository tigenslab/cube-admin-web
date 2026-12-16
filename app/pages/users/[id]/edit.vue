<script setup lang="ts">
const store = useUsersApi()
const route = useRoute()
const id = computed(() => String(route.params.id))
</script>

<template>
  <VContainer>
    <ButtonsBase class="mb-6" to="/users" variant="text">Back to users</ButtonsBase>
    <h1 class="text-h4 font-weight-bold">Edit user</h1>
    <FormsVjsfInlineForm
      class="mt-6"
      :load-key="id"
      :load-form="() => store.editForm(id)"
      :save-form="model => store.update(id, model)"
      @saved="navigateTo('/users')"
    />
  </VContainer>
</template>
