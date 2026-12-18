<script setup lang="ts">
const session = useSessionStore()
const { data: profileSchema, error: profileError } = useSessionForm('/user/edit')
const { data: emailSchema, error: emailFormError } = useSessionForm('/user/email-verification/new')
const { data: phoneSchema, error: phoneFormError } = useSessionForm('/user/phone-verification/new')
const { data: emailVerificationSchema, error: emailVerificationError, execute: loadEmailVerificationForm } = useSessionForm('/user/email-verification/confirm/new', false)
const { data: phoneVerificationSchema, error: phoneVerificationError, execute: loadPhoneVerificationForm } = useSessionForm('/user/phone-verification/confirm/new', false)
const formError = computed(() => profileError.value || emailFormError.value || phoneFormError.value || emailVerificationError.value || phoneVerificationError.value)
const emailForm = ref({ email: session.user?.email ?? '' })
const phoneForm = ref({ phone: session.user?.phone ?? '' })
const profileForm = ref({ first_name: '', last_name: '' })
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
    await loadEmailVerificationForm()
    message.value = 'A verification code was sent to your new email address.'
  } catch (error) {
    message.value = getApiErrorMessage(error, 'Unable to update your email address.')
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
    await loadPhoneVerificationForm()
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
          <template v-else-if="profileSchema && emailSchema && phoneSchema">
            <FormsVjsfInlineForm v-model="profileForm" :schema="profileSchema" :save-form="session.updateProfile" class="mt-5" save-label="Save profile" cancel-label="Cancel" reset-on-cancel success-message="Your profile has been updated." />
            <FormsVjsfInlineForm v-model="emailForm" :schema="emailSchema" :save-form="requestEmailVerification" :can-submit="model => Boolean(model.email)" class="mt-4" save-label="Update email" />
            <FormsVjsfInlineForm v-model="phoneForm" :schema="phoneSchema" :save-form="requestPhoneVerification" :can-submit="model => Boolean(model.phone)" class="mt-4" save-label="Update phone" />
          </template>
          <VAlert v-if="message" class="mt-4" density="compact" variant="tonal">{{ message }}</VAlert>
          <FormsVjsfInlineForm v-if="verificationSent" v-model="emailVerification" :schema="emailVerificationSchema" :save-form="verifyEmail" :can-submit="model => Boolean(model.code)" class="mt-4" save-label="Verify email" />
          <FormsVjsfInlineForm v-if="phoneVerificationSent" v-model="phoneVerification" :schema="phoneVerificationSchema" :save-form="verifyPhone" :can-submit="model => Boolean(model.code)" class="mt-4" save-label="Verify phone" />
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
