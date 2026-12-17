<script setup lang="ts">
const store = useEnrolmentsApi()
const session = useSessionStore()
const canCreateEnrolment = computed(() => Boolean(
  session.permissions.Enrolment?.includes('create') || session.permissions.all?.includes('manage'),
))
onMounted(() => watch(() => session.currentProgramType, () => {
  void store.search().catch(() => { /* The store exposes the request error. */ })
}, { immediate: true }))

function personName(person?: { first_name?: string; last_name?: string; username?: string; email?: string } | null) {
  if (!person) return 'Unavailable user'
  return [person.first_name, person.last_name].filter(Boolean).join(' ') || person.username || person.email || 'Unnamed user'
}

</script>

<template>
  <section class="page-header mb-8">
    <div>
      <div class="text-overline text-primary font-weight-bold">LEARNING</div>
      <h1 class="text-h4 font-weight-bold mt-1">Enrolments</h1>
      <p class="text-body-1 text-medium-emphasis mt-2">View course enrolments and trainer assignments.</p>
    </div>
    <ButtonsBase v-if="canCreateEnrolment" color="primary" prepend-icon="mdi-account-plus" to="/enrolments/create">Enrol learner</ButtonsBase>
  </section>

  <VAlert v-if="store.error" class="mb-4" color="error" variant="tonal">{{ store.error }}</VAlert>
  <VCard rounded="xl" variant="flat">
    <VProgressLinear v-if="store.loading" color="primary" indeterminate />
    <VTable>
      <thead>
        <tr><th>Course</th><th>Enrolled version</th><th>Learner</th><th>Trainers</th><th>Status</th><th>Enrolled</th><th aria-label="Actions" /></tr>
      </thead>
      <tbody>
        <tr v-for="item in store.enrolments" :key="item.id">
          <td>
            <NuxtLink class="font-weight-medium text-decoration-none" :to="`/enrolments/${encodeURIComponent(item.id)}/dashboard`">
              <CourseTitle :course="item.course" fallback="Unavailable course" allow-untyped-year />
            </NuxtLink>
            <div class="text-caption text-medium-emphasis">{{ item.course?.code || item.course_id }}</div>
          </td>
          <td>{{ item.course_version == null ? '—' : item.course_version === 0 ? 'Current' : `V${item.course_version}` }}</td>
          <td>{{ personName(item.learner) }}</td>
          <td>
            <div v-if="item.trainers?.length" class="d-flex flex-wrap ga-1">
              <VChip v-for="trainer in item.trainers" :key="trainer.id" size="small" variant="tonal">{{ personName(trainer) }}</VChip>
            </div>
            <span v-else class="text-medium-emphasis">No trainers assigned</span>
          </td>
          <td><VChip class="text-capitalize" size="small" variant="tonal">{{ (item.status || 'new').replaceAll('_', ' ') }}</VChip></td>
          <td class="text-medium-emphasis">{{ item.created_at ? new Date(item.created_at).toLocaleDateString() : '—' }}</td>
          <td class="text-no-wrap">
            <ButtonsBase v-if="item.permissions?.update" :to="`/enrolments/${item.id}/edit`" aria-label="Assign trainers" icon="mdi-account-multiple-plus-outline" size="small" variant="text" />
            <ButtonsBase v-if="item.permissions?.delete" :store="store" action="destroy" :params="{ id: item.id }" :dialog-params="{ title: 'Remove enrolment', message: 'Remove this enrolment?' }" aria-label="Remove enrolment" color="error" btn-icon="mdi-delete-outline" mode="icon" size="small" />
          </td>
        </tr>
      </tbody>
    </VTable>
    <div v-if="!store.loading && store.enrolments.length === 0" class="text-center py-12 text-medium-emphasis">No enrolments yet.</div>
  </VCard>
</template>

<style scoped>
.page-header { align-items: flex-end; display: flex; justify-content: space-between; }
@media (max-width: 600px) { .page-header { align-items: flex-start; flex-direction: column; gap: 20px; } }
</style>
