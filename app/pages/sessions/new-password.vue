<script setup lang="ts">
import { storeToRefs } from 'pinia'

definePageMeta({ layout: 'auth' })

const session = useSessionStore()
const { error } = storeToRefs(session)
const { data: formSchema, error: formError } = useSessionForm('/new-password/new')
const form = ref({ password: '', password_confirmation: '' })

onMounted(() => {
  if (!session.pendingChallenge) navigateTo('/sessions/login')
})

async function submit() {
  if (!formSchema.value) return
  if (form.value.password !== form.value.password_confirmation) {
    session.error = 'Passwords do not match.'
    return
  }

  try {
    await session.completeNewPassword(form.value.password)
    await navigateTo('/')
  } catch {
    // The store exposes the request failure through session.error.
  }
}
</script>

<template>
  <div>
    <SessionsPageHeading description="Choose a new password to continue to your workspace." eyebrow="FIRST SIGN IN" title="Set your password" />

    <VAlert v-if="error" class="mt-6" color="error" density="compact" icon="mdi-alert-circle-outline" variant="tonal">
      {{ error }}
    </VAlert>

    <VAlert v-if="formError" class="mt-6" color="error" variant="tonal">Unable to load the password form.</VAlert>
    <FormsVjsfInlineForm
      v-model="form"
      class="mt-8"
      :schema="formSchema"
      :save-form="submit"
      :can-submit="model => Boolean(model.password && model.password_confirmation)"
      :busy="session.loading"
      save-label="Set password"
      block-action
    />
  </div>
</template>
