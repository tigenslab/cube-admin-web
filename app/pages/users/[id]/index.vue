<script setup lang="ts">
import { userManagementPaths } from '~/stores/users'

const route = useRoute()
const users = useUsersApi()
const user = ref<Awaited<ReturnType<typeof users.show>> | null>(null)
const error = ref('')
const deleting = ref(false)
const listPath = computed(() => userManagementPaths[user.value?.user_type ?? 'normal'])
onMounted(async () => {
  try { user.value = await users.show(String(route.params.id)) }
  catch (cause) { error.value = getApiErrorMessage(cause, 'Unable to load user.') }
})

async function deleteUser() {
  if (!user.value?.id || !window.confirm(`Delete ${user.value.first_name || user.value.username || 'this user'}?`)) return

  deleting.value = true
  try {
    await users.destroy(user.value.id)
    await navigateTo(listPath.value)
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to delete user.')
  } finally {
    deleting.value = false
  }
}
</script>
<template>
  <VBtn class="mb-6" :to="listPath" variant="text">Back to users</VBtn>
  <VAlert v-if="error" class="mb-4" type="error">{{ error }}</VAlert>
  <VCard v-if="user" max-width="720" rounded="xl" variant="flat">
    <VCardItem><template #title>{{ user.first_name }} {{ user.last_name }}</template><template #subtitle>{{ user.email || user.username }}</template></VCardItem>
    <VCardText><div>Username: {{ user.username }}</div><div>Phone: {{ user.phone || '—' }}</div><div class="mt-3">Roles: {{ user.roles?.join(', ') || '—' }}</div></VCardText>
    <VCardActions>
      <VBtn v-if="user.permissions?.update" :to="{ path: `/users/${user.id}/edit`, query: { user_type: user.user_type } }" color="primary">Edit user</VBtn>
      <VBtn v-if="user.permissions?.delete" :loading="deleting" color="error" variant="tonal" @click="deleteUser">Delete user</VBtn>
    </VCardActions>
  </VCard>
</template>
