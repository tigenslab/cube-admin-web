<script setup lang="ts">
definePageMeta({ layout: 'auth' })

const { data: forgotSchema, error: forgotError } = useSessionForm('/forgot/new')
const { data: resetSchema, error: resetError, execute: loadResetForm } = useSessionForm('/reset-password/new', false)
const requestForm = ref({ username: '' })
const resetForm = ref({ confirmation_code: '', password: '', password_confirmation: '' })
const loading = ref(false)
const error = ref<string | null>(null)
const codeSent = ref(false)
const completed = ref(false)
const session = useSessionStore()

async function submit() {
  if (!forgotSchema.value || !requestForm.value.username || loading.value) return
  loading.value = true
  error.value = null

  try {
    await session.requestPasswordReset(requestForm.value.username)
    codeSent.value = true
    await loadResetForm()
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to process your request. Please try again.')
  } finally {
    loading.value = false
  }
}

async function resetPassword() {
  if (!resetSchema.value || loading.value) return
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

    <VAlert v-if="error || forgotError || resetError" class="mt-6" color="error" density="compact" icon="mdi-alert-circle-outline" variant="tonal">
      {{ error || 'Unable to load the password form.' }}
    </VAlert>
    <VAlert v-else-if="completed" class="mt-6" color="success" density="compact" icon="mdi-check-circle-outline" variant="tonal">
      Your password has been reset. You can now sign in.
    </VAlert>

    <FormsVjsfInlineForm
      v-if="!codeSent"
      v-model="requestForm"
      class="mt-8"
      :schema="forgotSchema"
      :save-form="submit"
      :can-submit="model => Boolean(model.username)"
      :busy="loading"
      save-label="Send reset instructions"
      block-action
    />
    <FormsVjsfInlineForm
      v-else-if="!completed"
      v-model="resetForm"
      class="mt-8"
      :schema="resetSchema"
      :save-form="resetPassword"
      :can-submit="model => Boolean(model.confirmation_code && model.password && model.password_confirmation)"
      :busy="loading"
      save-label="Reset password"
      block-action
    />
  </div>
</template>
