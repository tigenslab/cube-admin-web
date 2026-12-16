<script setup lang="ts">
definePageMeta({ layout: 'auth' })

const session = useSessionStore()
const { data: forms, error: formError } = useSessionForms()
const form = ref({ password: '', password_confirmation: '' })

function setPassword() {
  if (!forms.value?.newPassword) return
  session.setPassword()
}
</script>

<template>
  <div>
    <VBtn class="mb-6" prepend-icon="mdi-arrow-left" size="small" to="/sessions/login" variant="text">Back to sign in</VBtn>
    <SessionsPageHeading description="Create a strong password to protect your account." eyebrow="ACCOUNT SETUP" title="Set your password" />

    <VAlert v-if="session.lastAction === 'set-password'" class="mt-6" color="success" density="compact" icon="mdi-check-circle-outline" variant="tonal">
      Your password has been set. You can now sign in.
    </VAlert>

    <VAlert v-if="formError" class="mt-6" color="error" variant="tonal">Unable to load the password form.</VAlert>
    <VForm class="mt-8" @submit.prevent="setPassword">
      <FormsVjsfForm v-if="forms?.newPassword" v-model="form" :schema="forms.newPassword" />
      <VBtn :disabled="!forms?.newPassword" block class="mt-4" color="primary" size="large" type="submit">Set password</VBtn>
    </VForm>
  </div>
</template>
