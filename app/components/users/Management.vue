<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { userManagementPaths, userManagementSubjects, type UserType } from '~/stores/users'

type UserStatus = 'Active' | 'Invited' | 'Suspended'

const usersStore = useUsersApi()
const props = defineProps<{ userType: UserType; title: string }>()
const session = useSessionStore()
const subject = computed(() => userManagementSubjects[props.userType])
const canRead = computed(() => session.navigation.some(item => item.to === userManagementPaths[props.userType]))
const canCreate = computed(() => canRead.value &&
  (session.permissions[subject.value]?.includes('create') || session.permissions.all?.includes('manage')))
const { users, loading, error } = storeToRefs(usersStore)
const search = ref('')
const activeTab = ref('users')
const status = ref<'All' | UserStatus>('All')
onMounted(() => watch(canRead, allowed => {
  if (!allowed) return
  usersStore.index(props.userType).catch(() => {
    // The store exposes request failures through error.
  })
}, { immediate: true }))

const displayUsers = computed(() => users.value.filter(user => user.user_type === props.userType).map((user) => {
  const name = user.name || [user.first_name, user.last_name].filter(Boolean).join(' ') || user.username || 'Unnamed user'
  const normalizedStatus = user.status?.toLowerCase()
  const userStatus: UserStatus = normalizedStatus === 'invited'
    ? 'Invited'
    : normalizedStatus === 'suspended' || user.disabled === 1 || user.is_active === false || user.enabled === false
      ? 'Suspended'
      : 'Active'

  return {
    ...user,
    name,
    email: user.email || user.username || '—',
    role: user.role || user.user_type || 'User',
    roles: Array.isArray(user.roles) && user.roles.length
      ? user.roles
      : [user.role || user.user_type || 'User'],
    team: user.team || '—',
    status: userStatus,
    initials: name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase(),
    color: userStatus === 'Active' ? 'primary' : userStatus === 'Invited' ? 'warning' : 'error',
    lastActive: user.last_active || user.updated_at || '—'
  }
}))

const filteredUsers = computed(() => displayUsers.value.filter((user) => {
  const matchesSearch = `${user.name} ${user.email} ${user.role} ${user.team}`.toLowerCase().includes(search.value.toLowerCase())
  const matchesStatus = status.value === 'All' || user.status === status.value
  return matchesSearch && matchesStatus
}))

const activeUsers = computed(() => displayUsers.value.filter(user => user.status === 'Active').length)
const invitedUsers = computed(() => displayUsers.value.filter(user => user.status === 'Invited').length)

const statusColor: Record<UserStatus, string> = {
  Active: 'success',
  Invited: 'warning',
  Suspended: 'error'
}
</script>

<template>
  <VAlert v-if="!canRead" type="error">You do not have permission to manage these users.</VAlert>
  <template v-else>
  <section class="page-header mb-8">
    <div>
      <div class="text-overline text-primary font-weight-bold">WORKSPACE</div>
      <h1 class="text-h4 font-weight-bold mt-1">{{ activeTab === 'groups' ? 'User groups' : title }}</h1>
      <p class="text-body-1 text-medium-emphasis mt-2">{{ activeTab === 'groups' ? 'Organise users into groups.' : 'Manage access, roles, and invitations for your team.' }}</p>
    </div>
    <ButtonsBase v-if="activeTab === 'users' && canCreate" :store="usersStore" action="new" store-action="newForm" :params="{ user_type: userType }" :dialog-params="{ title: 'Invite user', saveLabel: 'Invite user' }" color="primary" prepend-icon="mdi-account-plus" variant="flat" tooltip-disabled>Invite user</ButtonsBase>
  </section>

  <VTabs v-if="userType === 'normal'" v-model="activeTab" class="mb-6" color="primary">
    <VTab value="users">Users</VTab>
    <VTab value="groups">Groups</VTab>
  </VTabs>

  <VWindow v-model="activeTab">
    <VWindowItem value="users">
  <VRow class="mb-4">
    <VCol cols="12" md="4">
      <VCard rounded="xl" variant="flat">
        <VCardText class="d-flex align-center ga-4 pa-5">
          <VAvatar color="primary" rounded="lg" variant="tonal"><VIcon icon="mdi-account-group-outline" /></VAvatar>
          <div><div class="text-h5 font-weight-bold">{{ displayUsers.length }}</div><div class="text-body-2 text-medium-emphasis">Total users</div></div>
        </VCardText>
      </VCard>
    </VCol>
    <VCol cols="12" md="4">
      <VCard rounded="xl" variant="flat">
        <VCardText class="d-flex align-center ga-4 pa-5">
          <VAvatar color="success" rounded="lg" variant="tonal"><VIcon icon="mdi-account-check-outline" /></VAvatar>
          <div><div class="text-h5 font-weight-bold">{{ activeUsers }}</div><div class="text-body-2 text-medium-emphasis">Active users</div></div>
        </VCardText>
      </VCard>
    </VCol>
    <VCol cols="12" md="4">
      <VCard rounded="xl" variant="flat">
        <VCardText class="d-flex align-center ga-4 pa-5">
          <VAvatar color="warning" rounded="lg" variant="tonal"><VIcon icon="mdi-email-outline" /></VAvatar>
          <div><div class="text-h5 font-weight-bold">{{ invitedUsers }}</div><div class="text-body-2 text-medium-emphasis">Pending invitations</div></div>
        </VCardText>
      </VCard>
    </VCol>
  </VRow>

  <VCard rounded="xl" variant="flat">
    <VProgressLinear v-if="loading" color="primary" indeterminate />
    <VCardItem class="pa-6 pb-3">
      <template #title>All users</template>
      <template #subtitle>{{ filteredUsers.length }} people match your filters</template>
    </VCardItem>

    <VCardText class="pa-6 pt-2">
      <VAlert v-if="error" class="mb-5" color="error" density="compact" variant="tonal">
        {{ error }}
      </VAlert>
      <div class="filters mb-5">
        <VTextField
          v-model="search"
          density="comfortable"
          hide-details
          placeholder="Search name, email, or team"
          prepend-inner-icon="mdi-magnify"
          rounded="lg"
          variant="solo-filled"
        />
        <VSelect
          v-model="status"
          :items="['All', 'Active', 'Invited', 'Suspended']"
          density="comfortable"
          hide-details
          label="Status"
          rounded="lg"
          variant="solo-filled"
        />
      </div>

      <VTable class="users-table">
        <thead>
          <tr>
            <th>User</th>
            <th class="d-none d-md-table-cell">Role</th>
            <th>Status</th>
            <th class="d-none d-md-table-cell">Last active</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          <tr v-for="user in filteredUsers" :key="user.id || user.email">
            <td>
              <div class="d-flex align-center ga-3 py-3">
                <VAvatar :color="user.color" size="40">{{ user.initials }}</VAvatar>
                <div>
                  <NuxtLink class="text-body-2 font-weight-medium" :to="`/users/${user.id}`">{{ user.name }}</NuxtLink>
                  <div class="text-caption text-medium-emphasis">{{ user.email }}</div>
                </div>
              </div>
            </td>
            <td class="d-none d-md-table-cell">
              <div class="d-flex flex-wrap ga-1">
                <VChip v-for="role in user.roles" :key="role" color="primary" size="small" variant="tonal">
                  {{ role }}
                </VChip>
              </div>
            </td>
            <td><VChip :color="statusColor[user.status]" size="small" variant="tonal">{{ user.status }}</VChip></td>
            <td class="d-none d-md-table-cell text-medium-emphasis">{{ user.lastActive }}</td>
            <td>
              <ButtonsBase v-if="user.permissions?.update" :store="usersStore" action="edit" :params="{ id: user.id }" :dialog-params="{ title: `Edit ${user.name}` }" aria-label="Edit user" btn-icon="mdi-pencil-outline" mode="icon" size="small" />
              <ButtonsBase v-if="user.permissions?.delete" :store="usersStore" action="destroy" :params="{ id: user.id }" :dialog-params="{ title: 'Delete user', message: `Delete ${user.name}?` }" aria-label="Delete user" color="error" btn-icon="mdi-delete-outline" mode="icon" size="small" />
            </td>
          </tr>
        </tbody>
      </VTable>

      <div v-if="filteredUsers.length === 0" class="text-center py-12">
        <VIcon color="medium-emphasis" icon="mdi-account-search-outline" size="48" />
        <div class="text-subtitle-1 font-weight-medium mt-3">No users found</div>
        <div class="text-body-2 text-medium-emphasis mt-1">Try a different search or status filter.</div>
      </div>
    </VCardText>
  </VCard>
    </VWindowItem>
    <VWindowItem v-if="userType === 'normal'" value="groups">
      <GroupsGroupManager type="user" :show-header="false" :show-type-tabs="false" />
    </VWindowItem>
  </VWindow>
  </template>
</template>

<style scoped>
.page-header { align-items: flex-end; display: flex; justify-content: space-between; }
.filters { display: grid; gap: 16px; grid-template-columns: minmax(0, 1fr) 180px; }
.users-table th { color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity)); font-size: 0.75rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; }

@media (max-width: 600px) {
  .page-header { align-items: flex-start; flex-direction: column; gap: 20px; }
  .filters { grid-template-columns: 1fr; }
}
</style>
