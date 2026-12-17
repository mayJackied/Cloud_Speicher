<template>
  <svg
    class="arc-icon"
    :width="size"
    :height="size"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="1.4"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path v-for="(d, i) in paths" :key="i" :d="d" :stroke-width="d.endsWith('h.01') ? 2.4 : undefined" />
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'

/**
 * 自绘线性图标（16×16 网格，描边跟随 currentColor），不引第三方图标库。
 * 只作装饰：按钮自身必须带文字或 aria-label。
 */
const ICONS = {
  upload: ['M8 10.5V2.5', 'M5 5.5l3-3 3 3', 'M2.5 10.5v2a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-2'],
  download: ['M8 2.5v8', 'M5 7.5l3 3 3-3', 'M2.5 10.5v2a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-2'],
  folder: ['M1.5 4.5a1 1 0 0 1 1-1h3.6l1.4 1.5h6a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z'],
  'folder-plus': [
    'M1.5 4.5a1 1 0 0 1 1-1h3.6l1.4 1.5h6a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z',
    'M8 7.5v4',
    'M6 9.5h4',
  ],
  file: ['M4 1.5h5l3.5 3.5v9a.5.5 0 0 1-.5.5H4a.5.5 0 0 1-.5-.5V2a.5.5 0 0 1 .5-.5z', 'M9 1.5V5h3.5'],
  move: ['M1.5 8h10', 'M8.5 5l3 3-3 3', 'M14.5 2.5v11'],
  share: ['M8 1.5v8.5', 'M5 4.5l3-3 3 3', 'M5.5 7H4a.5.5 0 0 0-.5.5v6a.5.5 0 0 0 .5.5h8a.5.5 0 0 0 .5-.5v-6A.5.5 0 0 0 12 7h-1.5'],
  trash: ['M2.5 4h11', 'M6 4V2.5h4V4', 'M3.8 4l.7 9.5h7l.7-9.5', 'M6.5 6.5v4.5', 'M9.5 6.5v4.5'],
  restore: ['M2.5 3v3.5H6', 'M2.8 6.3A5.5 5.5 0 1 1 3 10'],
  star: ['M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z'],
  rename: ['M10.5 2.5l3 3L6 13H3v-3z', 'M9 4l3 3'],
  archive: ['M2 2.5h12v3H2z', 'M3 5.5v8h10v-8', 'M6.5 8.5h3'],
  key: ['M10 2a4 4 0 1 1-3.4 6.1L2 12.7V14.5h2.2v-1.3h1.3v-1.3h1.3l1.4-1.4A4 4 0 0 1 10 2z', 'M11 5h.01'],
  more: ['M3.5 8h.01', 'M8 8h.01', 'M12.5 8h.01'],
  info: ['M8 14.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z', 'M8 7.2v4', 'M8 4.8h.01'],
  close: ['M4 4l8 8', 'M12 4l-8 8'],
  'chevron-right': ['M6 3.5L10.5 8 6 12.5'],
  'chevron-left': ['M10 3.5L5.5 8l4.5 4.5'],
  'chevron-down': ['M3.5 6l4.5 4.5L12.5 6'],
  grid: ['M2 2h5v5H2z', 'M9 2h5v5H9z', 'M2 9h5v5H2z', 'M9 9h5v5H9z'],
  list: ['M5.5 3.5h8.5', 'M5.5 8h8.5', 'M5.5 12.5h8.5', 'M2 3.5h.01', 'M2 8h.01', 'M2 12.5h.01'],
  eye: ['M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z', 'M8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
} as const

export type ArcIconName = keyof typeof ICONS

const props = withDefaults(defineProps<{ name: ArcIconName; size?: number }>(), { size: 16 })

const paths = computed(() => ICONS[props.name])
</script>

<style scoped>
.arc-icon {
  flex-shrink: 0;
  display: block;
}
</style>
