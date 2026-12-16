<script setup lang="ts">
const store = useAccountsStore()
</script>

<template>
  <VContainer>
    <ButtonsBase class="mb-6" to="/accounts" variant="text">Back to accounts</ButtonsBase>
    <h1 class="text-h4 font-weight-bold">Create account</h1>
    <FormsVjsfInlineForm
      class="mt-6"
      :load-form="store.newForm"
      :save-form="store.create"
      save-label="Create account"
      @saved="navigateTo('/accounts')"
    />
  </VContainer>
</template>
