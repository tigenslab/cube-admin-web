<script setup lang="ts">
import type { CatalogueOutlineRow, CatalogueUnitSnapshot } from '~/stores/catalogue'
import type { EnrolmentUnitProgress } from '~/stores/enrolments'
import CatalogueBlockTitles from '~/components/CatalogueBlockTitles.vue'
import { displayCourseUnitCode, displayCourseUnitTitle } from '~/utils/course-unit-display'
import { displayShortTitle, shortTitle } from '~/utils/short-title'

defineOptions({ name: 'CatalogueOutline' })
const props = withDefaults(defineProps<{ rows: CatalogueOutlineRow[]; units: CatalogueUnitSnapshot[]; progress?: Record<string, EnrolmentUnitProgress>; unitPath?: (unitId: string) => string | undefined; blockPath?: (unitId: string, blockId: string) => string | undefined; showBlockTitles?: boolean }>(), {
  showBlockTitles: true,
})
const unitSnapshots = computed(() => new Map(props.units.map(unit => [unit.unit_id, unit])))
const isUnit = (row: CatalogueOutlineRow) => row.type === 'U' || row.type === 'CourseUnit::Unit' || Boolean(row.unit_id)
const expandedRows = ref<string[]>([])
watch(() => props.rows, rows => { expandedRows.value = rows.map(row => row.id) }, { immediate: true })

function blockPathFor(row: CatalogueOutlineRow) {
  if (!props.blockPath || !row.unit_id) return undefined
  if (!props.blockPath(row.unit_id)) return undefined
  return (blockId: string) => props.blockPath!(row.unit_id!, blockId)
}

function unitPathFor(row: CatalogueOutlineRow) {
  return row.unit_id && props.unitPath ? props.unitPath(row.unit_id) : undefined
}

function unitCode(row: CatalogueOutlineRow) {
  const unit = unitSnapshots.value.get(row.unit_id || '')?.unit
  return displayCourseUnitCode({ code: row.code || unit?.code })
}

function unitTitle(row: CatalogueOutlineRow) {
  const unit = unitSnapshots.value.get(row.unit_id || '')?.unit
  return shortTitle(row) || shortTitle(unit) || displayCourseUnitTitle({ title: row.title || unit?.title })
}
function progressLabel(unitId: string) {
  const unit = props.progress?.[unitId]
  if (!unit) return ''
  const { draft, published } = unit.marking
  if (draft?.outcome) return `Draft · ${draft.outcome.replaceAll('_', ' ')}`
  if (published?.outcome) return published.outcome.replaceAll('_', ' ')
  if (unit.completed) return 'Completed'
  if (unit.viewed || unit.viewed_block_ids.length || unit.answered_component_ids.length) return 'In progress'
  return 'Not started'
}
</script>

<template>
  <VExpansionPanels v-model="expandedRows" multiple variant="accordion">
    <VExpansionPanel v-for="row in rows" :key="row.id" :value="row.id">
      <VExpansionPanelTitle>
        <div class="d-flex align-center ga-3">
          <VIcon :icon="isUnit(row) ? 'mdi-book-open-page-variant-outline' : 'mdi-folder-outline'" />
          <span v-if="isUnit(row) && unitCode(row)" class="text-medium-emphasis">{{ unitCode(row) }}</span>
          <MathText :text="isUnit(row) ? unitTitle(row) : displayShortTitle(row, 'Untitled group')" />
          <VChip v-if="isUnit(row)" class="ml-2" size="x-small" variant="tonal">
            {{ unitSnapshots.get(row.unit_id || '')?.blocks.length || 0 }} blocks
          </VChip>
          <VChip v-if="row.unit_id && progress?.[row.unit_id]" class="text-capitalize" size="x-small" variant="tonal">
            {{ progressLabel(row.unit_id) }}
          </VChip>
        </div>
        <template #actions="{ expanded }">
          <div class="d-flex align-center ga-2">
            <VBtn
              v-if="isUnit(row) && unitPathFor(row)"
              class="text-none"
              color="primary"
              density="compact"
              size="small"
              variant="text"
              :to="unitPathFor(row)"
              @click.stop
            >
              Open unit
            </VBtn>
            <VIcon :icon="expanded ? 'mdi-chevron-up' : 'mdi-chevron-down'" />
          </div>
        </template>
      </VExpansionPanelTitle>
      <VExpansionPanelText>
        <div v-if="$slots.actions" class="d-flex justify-end ga-2 mb-3">
          <slot name="actions" :row="row" />
        </div>
        <template v-if="isUnit(row)">
          <template v-if="showBlockTitles !== false">
            <CatalogueBlockTitles v-if="unitSnapshots.get(row.unit_id || '')?.blocks.length" :blocks="unitSnapshots.get(row.unit_id || '')!.blocks" :block-path="blockPathFor(row)" />
            <div v-else class="text-body-2 text-medium-emphasis">No blocks in this unit.</div>
          </template>
        </template>
        <CatalogueOutline v-else-if="row.children?.length" :rows="row.children" :units="units" :progress="progress" :unit-path="unitPath" :block-path="blockPath" :show-block-titles="showBlockTitles">
          <template #actions="slotProps"><slot name="actions" v-bind="slotProps" /></template>
        </CatalogueOutline>
      </VExpansionPanelText>
    </VExpansionPanel>
  </VExpansionPanels>
</template>

