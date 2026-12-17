<template>
  <div
    class="pick"
    role="dialog"
    aria-modal="true"
    aria-labelledby="pick-title"
    @click.stop
    @mousedown.stop
  >
    <header class="pick__head">
      <div>
        <p id="pick-title" class="pick__title">{{ titleText }}</p>
        <p class="pick__sub">{{ movingLabel }}</p>
      </div>
      <button
        type="button"
        class="arc-btn arc-btn--icon"
        :aria-label="t('drive.abort')"
        :disabled="busy"
        @click="$emit('cancel')"
      ><ArcIcon name="close" /></button>
    </header>

    <div v-if="startRoots.length > 1" class="arc-seg pick__roots" role="tablist">
      <button
        v-for="root in startRoots"
        :key="root.fileName"
        type="button"
        role="tab"
        :aria-selected="crumbs[0] === root.fileName"
        :class="{ 'is-on': crumbs[0] === root.fileName }"
        @click="openRoot(root.fileName)"
      >{{ rootLabel(root.fileName) }}</button>
    </div>

    <nav class="pick__crumbs" :aria-label="t('drive.location')">
      <button
        type="button"
        class="arc-btn arc-btn--icon"
        :aria-label="t('drive.pickerBack')"
        :disabled="crumbs.length <= 1"
        @click="goUp"
      ><ArcIcon name="chevron-left" /></button>
      <ol>
        <li v-for="(name, index) in crumbs" :key="`${index}-${name}`">
          <button
            type="button"
            :class="{ 'is-here': index === crumbs.length - 1 }"
            :aria-current="index === crumbs.length - 1 ? 'location' : undefined"
            @click="jump(index)"
          >{{ rootLabel(name) }}</button>
          <ArcIcon v-if="index < crumbs.length - 1" name="chevron-right" :size="12" />
        </li>
      </ol>
    </nav>

    <ul class="pick__list">
      <li v-if="folders.length === 0" class="pick__none">{{ t('drive.noFolders') }}</li>
      <li v-for="row in folders" :key="row.node.fileName">
        <button
          type="button"
          class="pick__row"
          :disabled="row.locked"
          :title="row.locked ? t('drive.pickerSelf') : undefined"
          @click="enter(row.node)"
        >
          <ArcIcon name="folder" />
          <span>{{ archivalDisplayName(row.node.fileName) }}</span>
          <small v-if="row.locked">{{ t('drive.pickerSelf') }}</small>
          <ArcIcon v-else name="chevron-right" :size="14" class="pick__chev" />
        </button>
      </li>
    </ul>

    <footer class="pick__foot">
      <p class="pick__note" role="status">{{ note }}</p>
      <div class="pick__actions">
        <button type="button" class="arc-btn" :disabled="busy" @click="$emit('cancel')">{{ t('drive.abort') }}</button>
        <button
          type="button"
          class="arc-btn arc-btn--primary"
          :disabled="!canConfirm"
          @click="confirm"
        >{{ busy ? t('drive.loading') : confirmText }}</button>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import ArcIcon from '@/components/ArcIcon.vue'
import { useI18n } from '@/composables/useI18n'
import { useAuthStore } from '@/stores/auth'
import type { FilesVO } from '@/types/file'
import { childrenOf, isLegalFileName, sanitizePathSegments, toServerPath } from '@/types/file'
import { canWriteInFolder } from '@/utils/driveAccess'
import { isAnyForbiddenMoveDest, isSameFolder } from '@/utils/moveDest'
import { archivalDisplayName } from '@/utils/text'

const props = withDefaults(
  defineProps<{
    roots: FilesVO[]
    moving: FilesVO[]
    sourceCrumbs: string[]
    busy?: boolean
    allowSamePlace?: boolean
    title?: string
    confirmLabel?: string
  }>(),
  {
    busy: false,
    allowSamePlace: false,
  },
)

const emit = defineEmits<{
  confirm: [targetDir: string]
  cancel: []
}>()

const { t } = useI18n()
const auth = useAuthStore()
const crumbs = ref<string[]>([...props.sourceCrumbs])

const titleText = computed(() => props.title || t('drive.moveTitle'))
const confirmText = computed(() =>
  props.confirmLabel
    ? props.confirmLabel.replace('{name}', hereName.value)
    : t('drive.moveToNamed', { name: hereName.value }),
)

const accessOf = (path: string[]) => ({
  crumbs: path,
  userId: auth.user?.userId,
  isAdmin: auth.isAdmin,
})

const startRoots = computed(() =>
  props.roots.filter((node) => !node.isFile && canWriteInFolder(accessOf([node.fileName]))),
)

function rootLabel(name: string) {
  if (name === 'public') {
    return t('drive.public')
  }
  if (auth.user && name === String(auth.user.userId)) {
    return t('drive.myDrive')
  }
  return archivalDisplayName(name)
}

function nodeAt(path: string[]): FilesVO | null {
  let nodes = props.roots
  let current: FilesVO | null = null
  for (const name of path) {
    current = nodes.find((node) => node.fileName === name && !node.isFile) ?? null
    if (!current) {
      return null
    }
    nodes = childrenOf(current)
  }
  return current
}

const folders = computed(() => {
  const current = nodeAt(crumbs.value)
  const kids = current ? childrenOf(current) : []
  return kids
    .filter((node) => !node.isFile)
    .map((node) => ({
      node,
      // 正在被移动的文件夹本身：显示但不可进入（进去就是移入自身）
      locked: props.moving.some(
        (moving) =>
          !moving.isFile &&
          node.fileName === moving.fileName &&
          isSameFolder(crumbs.value, props.sourceCrumbs),
      ),
    }))
})

const writable = computed(() => canWriteInFolder(accessOf(crumbs.value)))
const forbidden = computed(() =>
  isAnyForbiddenMoveDest(crumbs.value, props.sourceCrumbs, props.moving),
)
const blocked = computed(() => !writable.value || forbidden.value)

const samePlace = computed(() => isSameFolder(crumbs.value, props.sourceCrumbs))

const hereName = computed(() => {
  const last = crumbs.value[crumbs.value.length - 1]
  return last ? rootLabel(last) : t('drive.root')
})

const movingLabel = computed(() =>
  props.moving.length === 1
    ? archivalDisplayName(props.moving[0]!.fileName)
    : t('drive.pickerMoving', { count: props.moving.length }),
)

const canConfirm = computed(
  () => !blocked.value && (props.allowSamePlace || !samePlace.value) && !props.busy,
)

/** 不能确认时说明原因，而不是等点了才报错。 */
const note = computed(() => {
  if (!writable.value) {
    return t('drive.pickerNoWrite')
  }
  if (forbidden.value) {
    return t('drive.cannotMoveHere')
  }
  if (!props.allowSamePlace && samePlace.value) {
    return t('drive.pickerSamePlace')
  }
  return ''
})

function openRoot(name: string) {
  if (!isLegalFileName(name)) {
    return
  }
  crumbs.value = [name]
}

function goUp() {
  if (crumbs.value.length > 1) {
    crumbs.value = crumbs.value.slice(0, -1)
  }
}

function jump(index: number) {
  if (index >= 0 && index < crumbs.value.length) {
    crumbs.value = crumbs.value.slice(0, index + 1)
  }
}

function enter(folder: FilesVO) {
  if (!isLegalFileName(folder.fileName)) {
    return
  }
  crumbs.value = [...crumbs.value, folder.fileName]
}

function confirm() {
  if (!canConfirm.value) {
    return
  }
  const safe = sanitizePathSegments(crumbs.value)
  if (!safe) {
    return
  }
  emit('confirm', toServerPath(safe))
}
</script>

<style scoped>
.pick {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  width: min(34rem, calc(100vw - 2rem));
  max-height: min(36rem, calc(100dvh - 2rem));
  padding: 1rem 1rem 0.9rem;
  border: 1px solid var(--arc-line);
  border-radius: var(--arc-r-3);
  background: var(--arc-surface);
  box-shadow: var(--arc-shadow);
  animation: pick-in 0.32s var(--arc-ease);
}

@keyframes pick-in {
  from {
    opacity: 0;
    transform: translateY(0.75rem) scale(0.98);
  }
}

.pick__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.pick__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.pick__sub {
  margin: 0.2rem 0 0;
  overflow: hidden;
  color: var(--arc-ink-2);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pick__crumbs {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
}

.pick__crumbs ol {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.15rem;
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pick__crumbs li {
  display: inline-flex;
  align-items: center;
  gap: 0.15rem;
  color: var(--arc-ink-3);
}

.pick__crumbs li button {
  max-width: 12rem;
  overflow: hidden;
  padding: 0.25rem 0.35rem;
  border: 0;
  border-radius: var(--arc-r-1);
  background: none;
  color: var(--arc-ink-2);
  font: inherit;
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}

.pick__crumbs li button:hover {
  background: var(--arc-hover);
  color: var(--arc-ink);
}

.pick__crumbs li button.is-here {
  color: var(--arc-lime);
}

.pick__list {
  flex: 1 1 auto;
  min-height: 9rem;
  margin: 0;
  padding: 0.25rem;
  overflow: auto;
  overscroll-behavior: contain;
  list-style: none;
  border: 1px solid var(--arc-line);
  border-radius: var(--arc-r-2);
  background: rgb(0 0 0 / 14%);
}

.pick__none {
  padding: 1.5rem 0.75rem;
  color: var(--arc-ink-3);
  font-size: 12px;
  text-align: center;
}

.pick__row {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  width: 100%;
  min-height: 2.25rem;
  padding: 0.35rem 0.6rem;
  border: 0;
  border-radius: var(--arc-r-1);
  background: none;
  color: var(--arc-ink);
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.pick__row > span {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pick__row .arc-icon:first-child {
  color: var(--arc-chem);
}

.pick__row:hover:not(:disabled),
.pick__row:focus-visible {
  background: var(--arc-hover);
}

.pick__row:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.pick__row small {
  color: var(--arc-ink-3);
  font-size: 11px;
}

.pick__chev {
  color: var(--arc-ink-3);
}

.pick__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
}

.pick__note {
  flex: 1 1 10rem;
  min-height: 1em;
  margin: 0;
  color: #e8a87c;
  font-size: 12px;
}

.pick__actions {
  display: flex;
  gap: 0.5rem;
  margin-left: auto;
  min-width: 0;
}

.pick__actions .arc-btn--primary {
  max-width: 18rem;
}

@media (max-width: 639px) {
  .pick {
    width: 100%;
    max-height: 85dvh;
    border-bottom: 0;
    border-radius: var(--arc-r-3) var(--arc-r-3) 0 0;
    padding-bottom: calc(0.9rem + env(safe-area-inset-bottom));
    animation-name: pick-up;
  }

  @keyframes pick-up {
    from {
      transform: translateY(100%);
    }
  }

  .pick__actions {
    width: 100%;
  }

  .pick__actions .arc-btn {
    flex: 1;
    max-width: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pick {
    animation: none;
  }
}
</style>
