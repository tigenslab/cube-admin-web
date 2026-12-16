import AssessmentMultipleChoice from './assessment/AssessmentMultipleChoice.vue'
import DragAndDropBlock from './assessment/DragAndDropBlock.vue'
import EssayBlock from './assessment/EssayBlock.vue'
import GroupBlock from './theory/GroupBlock.vue'
import HeadingBlock from './theory/HeadingBlock.vue'
import ImageBlock from './theory/ImageBlock.vue'
import ListBlock from './theory/ListBlock.vue'
import TabbedBlock from './theory/TabbedBlock.vue'
import TextBlock from './theory/TextBlock.vue'
import TheoryMultipleChoice from './theory/TheoryMultipleChoice.vue'
import TrueFalseBlock from './assessment/TrueFalseBlock.vue'
import VideoBlock from './theory/VideoBlock.vue'
import type { Component } from 'vue'

const components: Record<string, { view?: Component; label: string; icon: string; hasAnswerKey?: boolean }> = {
  'T:HDG': { view: HeadingBlock, label: 'Heading', icon: 'mdi-format-title' },
  'T:TXT': { view: TextBlock, label: 'Text', icon: 'mdi-format-text' },
  'T:GRP': { view: GroupBlock, label: 'Group', icon: 'mdi-folder-outline' },
  'T:IMG': { view: ImageBlock, label: 'Image', icon: 'mdi-image-outline' },
  'T:VID': { view: VideoBlock, label: 'Video', icon: 'mdi-video-outline' },
  'T:MCQ': { view: TheoryMultipleChoice, label: 'Multiple choice question', icon: 'mdi-help-circle-outline' },
  'A:ESS': { view: EssayBlock, label: 'Essay', icon: 'mdi-text-box-edit-outline', hasAnswerKey: true },
  'A:MCQ': { view: AssessmentMultipleChoice, label: 'Multiple choice question', icon: 'mdi-help-circle-outline' },
  'A:TRF': { view: TrueFalseBlock, label: 'True or false', icon: 'mdi-check-circle-outline', hasAnswerKey: true },
  'A:DND': { view: DragAndDropBlock, label: 'Drag and drop', icon: 'mdi-drag' },
  'T:LST': { view: ListBlock, label: 'List', icon: 'mdi-format-list-bulleted' },
  'T:TAB': { view: TabbedBlock, label: 'Tabbed content', icon: 'mdi-tab' },
}

export function blockComponentType(type: string) {
  return Object.hasOwn(components, type) ? components[type] : undefined
}

export function componentLabel(type: string) {
  return blockComponentType(type)?.label || type.replaceAll(':', ' · ')
}

export function componentIcon(type: string) {
  return blockComponentType(type)?.icon || 'mdi-shape-outline'
}
