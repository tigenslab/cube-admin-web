<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { h } from 'vue'
import { VBtn } from 'vuetify/components'

definePageMeta({ layout: 'auth' })

const session = useSessionStore()
const { error, lastAction } = storeToRefs(session)
const form = ref({ username: session.username, password: '' })
const { data: loginSchema, error: formError } = useSessionForm('/login/new')
const showPassword = ref(false)
const formOptions = computed(() => ({
  context: { showPassword: showPassword.value },
  vjsfSlots: {
    passwordVisibility: ({ inputId, showLabel, hideLabel }: { inputId: string; showLabel: string; hideLabel: string }) => h(VBtn, {
      'aria-controls': inputId,
      'aria-label': showPassword.value ? hideLabel : showLabel,
      icon: showPassword.value ? 'mdi-eye-off-outline' : 'mdi-eye-outline',
      density: 'compact',
      type: 'button',
      variant: 'text',
      onClick: () => { showPassword.value = !showPassword.value },
    }),
  },
}))

async function login() {
  if (!loginSchema.value || session.loading) return
  session.username = form.value.username || ''
  try {
    await session.login({
      username: session.username,
      password: form.value.password
    })
    await navigateTo(session.pendingChallenge ? '/sessions/new-password' : '/')
  } catch {
    // The store exposes the request failure through session.error.
  }
}
</script>

<template>
  <div>
    <SessionsPageHeading description="Enter your details to continue to your workspace." eyebrow="WELCOME BACK" title="Sign in to your account" />

    <VAlert v-if="error" class="mt-6" color="error" density="compact" icon="mdi-alert-circle-outline" variant="tonal">
      {{ error }}
    </VAlert>
    <VAlert v-else-if="lastAction === 'login'" class="mt-6" color="success" density="compact" icon="mdi-check-circle-outline" variant="tonal">
      Signed in successfully.
    </VAlert>

    <VAlert v-if="formError" class="mt-6" color="error" variant="tonal">Unable to load the sign-in form.</VAlert>
    <FormsVjsfInlineForm
      v-model="form"
      class="mt-8"
      :schema="loginSchema"
      :options="formOptions"
      :save-form="login"
      :can-submit="model => Boolean(model.username && model.password)"
      :busy="session.loading"
      save-label="Sign in"
      block-action
    >
      <template #after-fields>
        <div class="text-end">
          <NuxtLink class="text-primary text-body-2 font-weight-medium" to="/sessions/forgot-password">Forgot password?</NuxtLink>
        </div>
      </template>
    </FormsVjsfInlineForm>

    <div class="text-center text-body-2 text-medium-emphasis mt-8">Need an account? <NuxtLink class="text-primary font-weight-medium" to="/sessions/set_password">Contact an administrator</NuxtLink></div>
  </div>
</template>
