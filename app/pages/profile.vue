<script setup lang="ts">
const session = useSessionStore()
const { data: forms, error: formError } = useSessionForms()
const emailForm = ref({ email: session.user?.email ?? '' })
const phoneForm = ref({ phone: session.user?.phone ?? '' })
const profileForm = ref({ first_name: '', last_name: '' })
const profileSaving = ref(false)
const loading = ref(true)
const error = ref('')
const emailVerification = ref({ code: '' })
const verificationSent = ref(false)
const phoneVerification = ref({ code: '' })
const phoneVerificationSent = ref(false)
const message = ref('')

onMounted(async () => {
  try {
    const user = await session.loadProfile()
    emailForm.value.email = user.email ?? ''
    phoneForm.value.phone = user.phone ?? ''
    profileForm.value.first_name = user.first_name ?? ''
    profileForm.value.last_name = user.last_name ?? ''
  } catch (cause) {
    error.value = getApiErrorMessage(cause, 'Unable to load your profile.')
  } finally {
    loading.value = false
  }
})

async function requestEmailVerification() {
  message.value = ''
  verificationSent.value = false
  try {
    await session.requestEmailVerification(emailForm.value.email)
    verificationSent.value = true
    message.value = 'A verification code was sent to your new email address.'
  } catch (error) {
    message.value = getApiErrorMessage(error, 'Unable to update your email address.')
  }
}

async function updateProfile() {
  message.value = ''
  profileSaving.value = true
  try {
    await session.updateProfile({ first_name: profileForm.value.first_name, last_name: profileForm.value.last_name })
    message.value = 'Your profile has been updated.'
  } catch (cause) {
    message.value = getApiErrorMessage(cause, 'Unable to update your profile.')
  } finally {
    profileSaving.value = false
  }
}

async function verifyEmail() {
  try {
    await session.confirmEmailVerification(emailVerification.value.code)
    message.value = 'Your email address has been updated.'
    verificationSent.value = false
  } catch (error) {
    message.value = getApiErrorMessage(error, 'The verification code is invalid.')
  }
}

async function requestPhoneVerification() {
  try {
    await session.requestPhoneVerification(phoneForm.value.phone)
    phoneVerificationSent.value = true
    message.value = 'A verification code was sent to your phone number.'
  } catch (error) {
    message.value = getApiErrorMessage(error, 'Unable to update your phone number.')
  }
}

async function verifyPhone() {
  try {
    await session.confirmPhoneVerification(phoneVerification.value.code)
    phoneVerificationSent.value = false
    message.value = 'Your phone number has been verified.'
  } catch (error) {
    message.value = getApiErrorMessage(error, 'The verification code is invalid.')
  }
}
</script>

<template>
  <VContainer>
    <VBtn class="mb-6" prepend-icon="mdi-arrow-left" to="/" variant="text">Back to dashboard</VBtn>
    <h1 class="text-h4 font-weight-bold">My profile</h1>
    <p class="text-body-2 text-medium-emphasis mt-2">Manage your account details and security.</p>
    <VAlert v-if="error" class="mt-4" color="error" variant="tonal">{{ error }}</VAlert>

    <VRow class="mt-4" max-width="760">
      <VCol cols="12" md="6">
        <VCard class="pa-6" rounded="lg">
          <h2 class="text-h6">Account details</h2>
          <VProgressLinear v-if="loading" class="mt-5" color="primary" indeterminate />
          <VAlert v-else-if="formError" class="mt-4" color="error" variant="tonal">Unable to load profile forms.</VAlert>
          <template v-else-if="forms">
            <FormsVjsfForm v-if="forms.profile" v-model="profileForm" :schema="forms.profile" class="mt-5" />
            <VBtn class="mt-2" color="primary" :loading="profileSaving" :disabled="!forms.profile" @click="updateProfile">Save profile</VBtn>
            <FormsVjsfForm v-if="forms.email" v-model="emailForm" :schema="forms.email" class="mt-4" />
            <VBtn color="primary" :disabled="!forms.email || !emailForm.email" @click="requestEmailVerification">Update email</VBtn>
            <FormsVjsfForm v-if="forms.phone" v-model="phoneForm" :schema="forms.phone" class="mt-4" />
            <VBtn color="primary" :disabled="!forms.phone || !phoneForm.phone" @click="requestPhoneVerification">Update phone</VBtn>
          </template>
          <VAlert v-if="message" class="mt-4" density="compact" variant="tonal">{{ message }}</VAlert>
          <div v-if="verificationSent && forms?.verification" class="mt-4">
            <FormsVjsfForm v-model="emailVerification" :schema="forms.verification" />
            <VBtn class="mt-2" @click="verifyEmail">Verify email</VBtn>
          </div>
          <div v-if="phoneVerificationSent && forms?.verification" class="mt-4">
            <FormsVjsfForm v-model="phoneVerification" :schema="forms.verification" />
            <VBtn class="mt-2" @click="verifyPhone">Verify phone</VBtn>
          </div>
        </VCard>
      </VCol>
      <VCol cols="12" md="6">
        <VCard class="pa-6" rounded="lg">
          <h2 class="text-h6">Security</h2>
          <p class="text-body-2 text-medium-emphasis mt-3">Keep your account secure with a strong password.</p>
          <VBtn class="mt-3" color="primary" to="/sessions/change_password">Change password</VBtn>
        </VCard>
      </VCol>
    </VRow>
  </VContainer>
</template>
