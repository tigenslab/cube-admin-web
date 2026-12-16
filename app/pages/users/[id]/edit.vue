<script setup lang="ts">
import type { UserEditForm } from '~/stores/users'

const route = useRoute()
const store = useUsersApi()
const form = ref<UserEditForm | null>(null)
const error = ref('')
const id = String(route.params.id)
onMounted(async () => {
  try {
    form.value = (await store.editForm(id)).vjsf
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to load the user form.')
  }
})
async function submit() {
  if (!form.value || store.actionLoading[`update_${id}`]) return
  try {
    await store.update(id, form.value.model)
    await navigateTo('/users')
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to update user.')
  }
}
</script>

<template>
  <VContainer>
    <VBtn class="mb-6" to="/users" variant="text">Back to users</VBtn>
    <h1 class="text-h4 font-weight-bold">Edit user</h1>
    <VAlert v-if="error" class="mt-4" color="error">{{ error }}</VAlert>
    <VForm v-if="form" class="mt-6" @submit.prevent="submit">
      <FormsVjsfForm v-model="form.model" :schema="form.schema" />
      <VBtn class="mt-4" color="primary" :loading="store.actionLoading[`update_${id}`]" type="submit">Save changes</VBtn>
    </VForm>
  </VContainer>
</template>
