<script setup lang="ts">
const store = useEnrolmentsApi()
</script>

<template>
  <VContainer>
    <ButtonsBase class="mb-6" to="/enrolments" variant="text">Back to enrolments</ButtonsBase>
    <h1 class="text-h4 font-weight-bold">Enrol learner</h1>
    <FormsVjsfInlineForm
      class="mt-6"
      :load-form="store.newForm"
      :save-form="store.create"
      :validate-on-submit="false"
      save-label="Create enrolment"
      @saved="navigateTo('/enrolments')"
    >
      <template #before-fields="{ schema }">
        <VAlert v-if="schema && !schema.properties?.course_id?.oneOf?.length" class="mb-4" type="info" variant="tonal">No courses are available for enrolment.</VAlert>
        <VAlert v-if="schema && !schema.properties?.learner_id?.oneOf?.length" class="mb-4" type="info" variant="tonal">No learners are available for enrolment.</VAlert>
      </template>
    </FormsVjsfInlineForm>
  </VContainer>
</template>
