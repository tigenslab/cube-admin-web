<script setup lang="ts">
import { storeToRefs } from 'pinia'

definePageMeta({ layout: 'auth' })

const session = useSessionStore()
const { error, lastAction } = storeToRefs(session)
const password = ref('')
const showPassword = ref(false)

async function login() {
  try {
    await session.login({
      username: session.username,
      password: password.value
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

    <VForm class="mt-8" @submit.prevent="login">
      <SessionsFormField id="username" v-model="session.username" autocomplete="username" density="comfortable" label="Username" placeholder="Enter your username" prepend-icon="mdi-account-outline" />
      <div class="mt-2">
        <div class="d-flex align-center justify-space-between">
          <label class="text-body-2 font-weight-medium" for="password">Password</label>
          <NuxtLink class="text-primary text-body-2 font-weight-medium" to="/sessions/forgot-password">Forgot password?</NuxtLink>
        </div>
        <VTextField
          id="password"
          v-model="password"
          autocomplete="current-password"
          class="mt-2"
          density="comfortable"
          placeholder="Enter your password"
          prepend-inner-icon="mdi-lock-outline"
          required
          rounded="lg"
          :type="showPassword ? 'text' : 'password'"
          variant="outlined"
        >
          <template #append-inner>
            <VBtn
              :aria-label="showPassword ? 'Hide password' : 'Show password'"
              aria-controls="password"
              :icon="showPassword ? 'mdi-eye-off-outline' : 'mdi-eye-outline'"
              density="compact"
              type="button"
              variant="text"
              @click.stop="showPassword = !showPassword"
            />
          </template>
        </VTextField>
      </div>

      <VBtn :loading="session.loading" block class="mt-4" color="primary" size="large" type="submit">Sign in</VBtn>
    </VForm>

    <div class="text-center text-body-2 text-medium-emphasis mt-8">Need an account? <NuxtLink class="text-primary font-weight-medium" to="/sessions/set_password">Contact an administrator</NuxtLink></div>
  </div>
</template>
