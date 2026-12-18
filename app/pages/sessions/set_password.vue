<script setup lang="ts">
definePageMeta({ layout: 'auth' })

const session = useSessionStore()
const { data: formSchema, error: formError } = useSessionForm('/new-password/new')
const form = ref({ password: '', password_confirmation: '' })

function setPassword() {
  if (!formSchema.value) return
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
    <FormsVjsfInlineForm
      v-model="form"
      class="mt-8"
      :schema="formSchema"
      :save-form="setPassword"
      :can-submit="model => Boolean(model.password && model.password_confirmation)"
      save-label="Set password"
      block-action
    />
  </div>
</template>
