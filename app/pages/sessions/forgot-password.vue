<script setup lang="ts">
definePageMeta({ layout: 'auth' })

const { data: forms, error: formError } = useSessionForms()
const requestForm = ref({ username: '' })
const resetForm = ref({ confirmation_code: '', password: '', password_confirmation: '' })
const loading = ref(false)
const error = ref<string | null>(null)
const codeSent = ref(false)
const completed = ref(false)
const session = useSessionStore()

async function submit() {
  if (!forms.value?.forgot || !requestForm.value.username || loading.value) return
  loading.value = true
  error.value = null

  try {
    await session.requestPasswordReset(requestForm.value.username)
    codeSent.value = true
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to process your request. Please try again.')
  } finally {
    loading.value = false
  }
}

async function resetPassword() {
  if (!forms.value?.reset || loading.value) return
  if (resetForm.value.password !== resetForm.value.password_confirmation) {
    error.value = 'Passwords do not match.'
    return
  }

  loading.value = true
  error.value = null
  try {
    await session.resetPassword({
      username: requestForm.value.username,
      confirmation_code: resetForm.value.confirmation_code,
      password: resetForm.value.password,
      password_confirmation: resetForm.value.password_confirmation
    })
    completed.value = true
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to reset your password. Please try again.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div>
    <VBtn class="mb-6" prepend-icon="mdi-arrow-left" size="small" to="/sessions/login" variant="text">Back to sign in</VBtn>
    <SessionsPageHeading description="Enter your username and we’ll help you reset your password." eyebrow="ACCOUNT RECOVERY" title="Forgot password?" />

    <VAlert v-if="error || formError" class="mt-6" color="error" density="compact" icon="mdi-alert-circle-outline" variant="tonal">
      {{ error || 'Unable to load the password form.' }}
    </VAlert>
    <VAlert v-else-if="completed" class="mt-6" color="success" density="compact" icon="mdi-check-circle-outline" variant="tonal">
      Your password has been reset. You can now sign in.
    </VAlert>

    <VForm v-if="!codeSent" class="mt-8" @submit.prevent="submit">
      <FormsVjsfForm v-if="forms?.forgot" v-model="requestForm" :schema="forms.forgot" />
      <VBtn :disabled="!forms?.forgot || !requestForm.username" :loading="loading" block class="mt-4" color="primary" size="large" type="submit">Send reset instructions</VBtn>
    </VForm>

    <VForm v-else-if="!completed" class="mt-8" @submit.prevent="resetPassword">
      <FormsVjsfForm v-if="forms?.reset" v-model="resetForm" :schema="forms.reset" />

      <VBtn :disabled="!forms?.reset || !resetForm.confirmation_code || !resetForm.password || !resetForm.password_confirmation" :loading="loading" block class="mt-4" color="primary" size="large" type="submit">Reset password</VBtn>
    </VForm>
  </div>
</template>
