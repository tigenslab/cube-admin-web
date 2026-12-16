<script setup lang="ts">
import { userManagementPaths } from '~/stores/users'

const store = useUsersApi()
const route = useRoute()
const id = computed(() => String(route.params.id))
const listPath = computed(() => route.query.user_type === 'master' ? userManagementPaths.master
  : route.query.user_type === 'admin' ? userManagementPaths.admin : userManagementPaths.normal)
</script>

<template>
  <VContainer>
    <ButtonsBase class="mb-6" :to="listPath" variant="text">Back to users</ButtonsBase>
    <h1 class="text-h4 font-weight-bold">Edit user</h1>
    <FormsVjsfInlineForm
      class="mt-6"
      :load-key="id"
      :load-form="() => store.editForm(id)"
      :save-form="model => store.update(id, model)"
      @saved="navigateTo(listPath)"
    />
  </VContainer>
</template>
