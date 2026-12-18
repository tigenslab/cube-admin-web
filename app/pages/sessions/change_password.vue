<script setup lang="ts">
definePageMeta({ layout: 'auth' })

const session = useSessionStore()
const { data: formSchema, error: formError } = useSessionForm('/change-password/edit')
const form = ref({ current_password: '', new_password: '', password_confirmation: '' })
const error = ref<string | null>(null)

async function changePassword() {
  if (!formSchema.value) return
  error.value = null
  if (form.value.new_password !== form.value.password_confirmation) {
    error.value = 'New passwords do not match.'
    return
  }

  try {
    await session.changePassword(form.value.current_password, form.value.new_password, form.value.password_confirmation)
    form.value.current_password = ''
    form.value.new_password = ''
    form.value.password_confirmation = ''
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to change your password. Please try again.')
  }
}
</script>

<template>
  <div>
    <VBtn class="mb-6" prepend-icon="mdi-arrow-left" size="small" to="/" variant="text">Back to dashboard</VBtn>
    <SessionsPageHeading description="Use a unique password that you do not use elsewhere." eyebrow="SECURITY" title="Change password" />

    <VAlert v-if="error" class="mt-6" color="error" density="compact" icon="mdi-alert-circle-outline" variant="tonal">{{ error }}</VAlert>
    <VAlert v-if="session.lastAction === 'change-password'" class="mt-6" color="success" density="compact" icon="mdi-check-circle-outline" variant="tonal">
      Your password has been updated.
    </VAlert>

    <VAlert v-if="formError" class="mt-6" color="error" variant="tonal">Unable to load the password form.</VAlert>
    <FormsVjsfInlineForm
      v-model="form"
      class="mt-8"
      :schema="formSchema"
      :save-form="changePassword"
      :can-submit="model => Boolean(model.current_password && model.new_password && model.password_confirmation)"
      :busy="session.loading"
      save-label="Update password"
      block-action
    />
  </div>
</template>
