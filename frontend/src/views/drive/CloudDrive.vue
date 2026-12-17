<template>
  <ArchiveFrame fill :clock="false">
    <div class="arc" :class="{ 'is-nav-open': navOpen }">
    <button
      type="button"
      class="arc__nav-toggle"
      :aria-expanded="navOpen"
      :aria-label="t('drive.menu')"
      @click="navOpen = !navOpen"
    >{{ navOpen ? t('drive.menuClose') : t('drive.menu') }}</button>
    <div
      v-if="navOpen"
      class="arc__nav-mask"
      aria-hidden="true"
      @click="navOpen = false"
    />
    <div class="arc__side" @click="onSideNavClick">
      <DriveSidebar
        :active="channel"
        :drop-slot="dropSlot"
        enable-drop
        @open-mine="openMine"
        @open-public="openPublic"
        @open-root="openRoot"
        @open-trash="openTrash"
        @open-starred="openStarred"
        @open-shared="openShared"
        @note-offline="noteOffline"
        @logout="onLogout"
        @slot-over="onSlotOver"
        @slot-leave="onSlotLeave"
        @drop-mine="onDropMine"
        @drop-public="onDropPublic"
        @drop-trash="onDropTrash"
      />
    </div>

    <div class="arc__body">
      <header class="arc__head">
        <div class="arc__head-start">
          <p class="arc__kicker">ARCHIVAL_CLOUD_SYSTEM</p>
          <h1 class="arc__title">
            <button type="button" @click="openRoot">MY_ARCHIVE</button>
            <template v-for="(name, index) in crumbs" :key="`${index}-${name}`">
              <span>//</span>
              <button
                type="button"
                :class="{ 'is-drop': dropSlot === `crumb:${index}` }"
                @click="jumpTo(index)"
                @dragover="onSlotOver(`crumb:${index}`, $event)"
                @dragleave="onSlotLeave(`crumb:${index}`)"
                @drop.prevent="onDropCrumb(index)"
              >{{ crumbLabel(name) }}</button>
            </template>
          </h1>
        </div>
        <div class="arc__head-end">
          <Timeboard v-if="!phone" class="arc__timeboard" />
          <div class="arc__status">
            <span class="arc__stat">
              <em>{{ t('drive.storageUsed') }}</em>
              <strong class="arc__stat-num">{{ usedLabel }} / 100 GB</strong>
            </span>
            <span class="arc__stat">
              <em>{{ t('drive.sync') }}</em>
              <strong :class="syncClass">{{ syncLabel }}</strong>
            </span>
            <span class="arc__pill" :class="pillClass">[{{ pillLabel }}]</span>
          </div>
        </div>
      </header>

      <Transition name="arc-toast">
        <p v-if="toastShown" class="arc__toast" role="status" aria-live="polite">
          {{ toastText }}
        </p>
      </Transition>

      <div class="arc__tools">
        <input
          v-model="query"
          class="arc__search"
          type="search"
          :placeholder="t('drive.search')"
          :aria-label="t('drive.search')"
          spellcheck="false"
        />
        <div class="arc__anchor" @mousedown.stop>
          <button
            type="button"
            class="arc-btn"
            aria-haspopup="menu"
            :aria-expanded="pop === 'sort'"
            @click="togglePop('sort')"
          >
            {{ sortLabel }}
            <ArcIcon name="chevron-down" :size="12" />
          </button>
          <div v-if="pop === 'sort'" class="arc-pop" role="menu">
            <button
              v-for="opt in sortOptions"
              :key="opt.value"
              type="button"
              class="arc-pop__item"
              role="menuitemradio"
              :aria-checked="sortKey === opt.value"
              :class="{ 'is-on': sortKey === opt.value }"
              @click="chooseSort(opt.value)"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>
        <div class="arc-seg" role="group" :aria-label="t('drive.viewMode')">
          <button
            type="button"
            :class="{ 'is-on': view === 'grid' }"
            :aria-pressed="view === 'grid'"
            :aria-label="t('drive.grid')"
            :title="t('drive.grid')"
            @click="view = 'grid'"
          ><ArcIcon name="grid" :size="14" /></button>
          <button
            type="button"
            :class="{ 'is-on': view === 'list' }"
            :aria-pressed="view === 'list'"
            :aria-label="t('drive.list')"
            :title="t('drive.list')"
            @click="view = 'list'"
          ><ArcIcon name="list" :size="14" /></button>
        </div>
        <span v-if="busyNote" class="arc__busy" role="status">{{ busyNote }}</span>

        <div class="arc__tools-end">
          <button v-if="canAddHere" type="button" class="arc-btn" :title="t('drive.newFolder')" @click="openCreate">
            <ArcIcon name="folder-plus" />
            <span class="arc__btn-text">{{ t('drive.newFolder') }}</span>
          </button>
          <div v-if="canAddHere" class="arc__anchor" @mousedown.stop>
            <button
              type="button"
              class="arc-btn arc-btn--primary"
              aria-haspopup="menu"
              :aria-expanded="pop === 'upload'"
              @click="togglePop('upload')"
            >
              <ArcIcon name="upload" />
              <span>{{ t('drive.uploadMenu') }}</span>
              <ArcIcon name="chevron-down" :size="12" />
            </button>
            <div v-if="pop === 'upload'" class="arc-pop is-end" role="menu">
              <button type="button" class="arc-pop__item" role="menuitem" @click="pop = null; pickUpload()">
                <ArcIcon name="file" />{{ t('drive.uploadFiles') }}
              </button>
              <button type="button" class="arc-pop__item" role="menuitem" @click="pop = null; pickUploadFolder()">
                <ArcIcon name="folder" />{{ t('drive.uploadFolders') }}
              </button>
            </div>
          </div>
          <div class="arc__anchor" @mousedown.stop>
            <button
              type="button"
              class="arc-btn arc-btn--icon"
              aria-haspopup="menu"
              :aria-expanded="pop === 'more'"
              :aria-label="t('drive.more')"
              :title="t('drive.more')"
              @click="togglePop('more')"
            ><ArcIcon name="more" /></button>
            <div v-if="pop === 'more'" class="arc-pop is-end" role="menu">
              <button type="button" class="arc-pop__item" role="menuitem" @click="pop = null; openAcceptShare()">
                <ArcIcon name="key" />{{ t('drive.addShareKey') }}
              </button>
            </div>
          </div>
          <button
            type="button"
            class="arc-btn arc-btn--icon"
            :class="{ 'is-on': infoOpen }"
            :aria-pressed="infoOpen"
            :aria-label="infoOpen ? t('drive.infoHide') : t('drive.infoShow')"
            :title="infoOpen ? t('drive.infoHide') : t('drive.infoShow')"
            @click="infoOpen = !infoOpen"
          ><ArcIcon name="info" /></button>
        </div>
        <input ref="fileInput" class="arc__hidden" type="file" multiple @change="onFileInput" />
        <input ref="folderInput" class="arc__hidden" type="file" webkitdirectory multiple @change="onFolderInput" />
      </div>

      <div class="arc__workspace" :class="{ 'is-info': infoOpen && !drawerNav }">
        <div class="arc__main">
        <section
          class="arc__browser"
          :class="{ 'is-busy': busy, 'is-expose': exposing }"
          @click.self="clearSelection"
          @dragenter="onBrowserDragEnter"
          @dragover="onBrowserDragOver"
          @dragleave="onBrowserDragLeave"
          @drop.prevent="onBrowserDrop"
        >
          <div v-if="exposing" class="arc__expose" aria-hidden="true">
            <p class="arc__expose-kicker">{{ t('drive.dropExpose') }}</p>
            <p>{{ t('drive.dropExposeHint') }}</p>
            <i class="arc__expose-scan" />
          </div>
          <p v-if="loading && roots.length === 0" class="arc__empty">{{ t('drive.loading') }}</p>
          <p v-else-if="channelBooting" class="arc__empty">{{ t('drive.loading') }}</p>
          <ConcreteVoid v-else-if="visibleItems.length === 0" :kind="searching ? 'search' : 'empty'" />
          <div v-else-if="view === 'grid'" class="arc__grid-view" @click.self="clearSelection">
            <FileCard
              v-for="item in visibleItems"
              :key="item.fileName"
              :item="item"
              :label="itemLabel(item)"
              :selected="selectedNames.includes(item.fileName)"
              :preview-src="previews[item.fileName]"
              :thumbs="prefs.thumbnails"
              :draggable="canDragItems && !isProtectedBin(item)"
              :droppable="canDropInto(item)"
              @select="select(item, $event)"
              @open="openItem(item)"
              @hover="enqueuePreview(item)"
              @menu="(event) => openMenu(event, item)"
              @dragstart="onItemDragStart(item)"
              @dragend="onItemDragEnd"
              @dropin="onDropIntoFolder(item)"
            />
            <button
              v-if="canWrite && !atRoot && !inShared"
              type="button"
              class="arc__append"
              @click="pickUpload"
            >
              <span>+</span>
              {{ t('drive.append') }}
            </button>
          </div>
          <table v-else class="arc__list arc__list--desk">
            <thead>
              <tr>
                <th>{{ t('drive.name') }}</th>
                <th>{{ t('drive.type') }}</th>
                <th>{{ t('drive.size') }}</th>
                <th>{{ t('drive.modified') }}</th>
              </tr>
            </thead>
            <tbody @click.self="clearSelection">
              <tr
                v-for="item in visibleItems"
                :key="item.fileName"
                :class="{ 'is-on': selectedNames.includes(item.fileName), 'is-drop': canDropInto(item) }"
                :draggable="canDragItems && !isProtectedBin(item)"
                @click="select(item, $event)"
                @dblclick="openItem(item)"
                @contextmenu.prevent="openMenu($event, item)"
                @dragstart="onItemDragStart(item)"
                @dragend="onItemDragEnd"
                @dragover="canDropInto(item) && onSlotOver(`folder:${item.fileName}`, $event)"
                @drop.prevent="onDropIntoFolder(item)"
              >
                <td>
                  <span class="arc__name">
                    <ArcIcon :name="item.isFile ? 'file' : 'folder'" :size="14" />
                    <span>{{ archivalDisplayName(itemLabel(item)) }}</span>
                  </span>
                </td>
                <td>{{ typeLabel(kindOf(item), item.fileName) }}</td>
                <td>{{ formatBytes(bytesOfNode(item)) }}</td>
                <td>{{ formatStamp(item.lastModified) }}</td>
              </tr>
            </tbody>
          </table>
          <ul v-if="view === 'list'" class="arc__rows" @click.self="clearSelection">
            <li
              v-for="item in visibleItems"
              :key="`row-${item.fileName}`"
              class="arc__row"
              :class="{ 'is-on': selectedNames.includes(item.fileName), 'is-drop': canDropInto(item) }"
              :draggable="canDragItems && !isProtectedBin(item)"
              @click="select(item, $event)"
              @dblclick="openItem(item)"
              @contextmenu.prevent="openMenu($event, item)"
              @dragstart="onItemDragStart(item)"
              @dragend="onItemDragEnd"
              @dragover="canDropInto(item) && onSlotOver(`folder:${item.fileName}`, $event)"
              @drop.prevent="onDropIntoFolder(item)"
            >
              <span class="arc__row-thumb" aria-hidden="true">
                <img
                  v-if="prefs.thumbnails && previews[item.fileName]"
                  :src="previews[item.fileName]"
                  alt=""
                />
                <em v-else>{{ kindOf(item) === 'folder' ? 'DIR' : typeLabel(kindOf(item), item.fileName).slice(0, 3) }}</em>
              </span>
              <span class="arc__row-body">
                <strong>{{ archivalDisplayName(itemLabel(item)) }}</strong>
                <small>{{ formatBytes(bytesOfNode(item)) }} · {{ formatStamp(item.lastModified) }}</small>
              </span>
            </li>
          </ul>
        </section>

          <Transition name="arc-bar">
            <div
              v-if="selectedItems.length"
              class="arc__bar"
              role="toolbar"
              :aria-label="t('drive.selectionActions')"
              @mousedown.stop
            >
              <span class="arc__bar-count">{{ selectedLabel }}</span>
              <button
                type="button"
                class="arc-btn arc-btn--icon"
                :aria-label="t('drive.clearSelection')"
                :title="t('drive.clearSelection')"
                @click="clearSelection"
              ><ArcIcon name="close" :size="14" /></button>
              <span class="arc__bar-sep" aria-hidden="true" />
              <button
                v-for="action in barActions"
                :key="action.id"
                type="button"
                class="arc-btn arc-btn--plain"
                :class="{ 'arc-btn--danger': action.danger }"
                :disabled="!action.enabled"
                :title="action.label"
                @click="runAction(action)"
              >
                <ArcIcon :name="action.icon" />
                <span class="arc__bar-label">{{ action.label }}</span>
              </button>
              <div v-if="overflowActions.length" class="arc__anchor">
                <button
                  type="button"
                  class="arc-btn arc-btn--icon"
                  aria-haspopup="menu"
                  :aria-expanded="pop === 'bar'"
                  :aria-label="t('drive.more')"
                  :title="t('drive.more')"
                  @click="togglePop('bar')"
                ><ArcIcon name="more" /></button>
                <div v-if="pop === 'bar'" class="arc-pop is-up is-end" role="menu">
                  <button
                    v-for="action in overflowActions"
                    :key="action.id"
                    type="button"
                    class="arc-pop__item"
                    role="menuitem"
                    @click="runAction(action)"
                  ><ArcIcon :name="action.icon" />{{ action.label }}</button>
                </div>
              </div>
            </div>
          </Transition>
        </div>

        <aside
          v-show="infoOpen"
          class="arc__preview"
          :class="{ 'is-sheet': drawerNav }"
        >
          <div class="arc__preview-head">
            <span>{{ t('drive.preview') }}</span>
            <div class="arc__preview-actions">
              <button v-if="selected && kindOf(selected) === 'image'" type="button" @click="reveal = !reveal">
                {{ reveal ? t('drive.cyanotype') : t('drive.reveal') }}
              </button>
              <button
                type="button"
                class="arc-btn arc-btn--icon"
                :aria-label="t('drive.infoHide')"
                :title="t('drive.infoHide')"
                @click="infoOpen = false"
              ><ArcIcon name="close" :size="14" /></button>
            </div>
          </div>
          <template v-if="selected">
            <div class="arc__frame">
              <CyanotypeMedia
                v-if="kindOf(selected) === 'image'"
                :src="previews[selected.fileName]"
                :alt="selected.fileName"
                :force-reveal="reveal"
                :hover-reveal="false"
              />
              <div v-else class="arc__frame-void">
                {{ typeLabel(kindOf(selected), selected.fileName) }}
              </div>
            </div>
            <dl class="arc__meta">
              <div><dt>{{ t('drive.name') }}</dt><dd>{{ archivalDisplayName(itemLabel(selected)) }}</dd></div>
              <div><dt>{{ t('drive.type') }}</dt><dd>{{ typeLabel(kindOf(selected), selected.fileName) }}</dd></div>
              <div><dt>{{ t('drive.size') }}</dt><dd>{{ formatBytes(bytesOfNode(selected)) }}</dd></div>
              <div><dt>{{ t('drive.modified') }}</dt><dd>{{ formatStamp(selected.lastModified) }}</dd></div>
              <div><dt>{{ t('drive.location') }}</dt><dd>{{ locationLabel }}</dd></div>
              <div><dt>{{ t('drive.starred') }}</dt><dd>{{ selectedIsStarred ? t('drive.starredYes') : t('drive.starredNo') }}</dd></div>
              <div><dt>{{ t('drive.sync') }}</dt><dd>{{ syncLabel }}</dd></div>
            </dl>
          </template>
          <p v-else class="arc__empty">{{ t('drive.noFile') }}</p>
        </aside>
      </div>
    </div>
    </div>

    <div
      v-if="menu"
      class="arc-pop arc__menu"
      role="menu"
      :style="{ left: menu.x + 'px', top: menu.y + 'px' }"
      @mousedown.stop
    >
      <button type="button" class="arc-pop__item" role="menuitem" @click="openItem(menu.item); menu = null">
        <ArcIcon :name="menu.item.isFile ? 'eye' : 'folder'" />{{ t('drive.open') }}
      </button>
      <button
        v-if="canDownloadItem(menu.item)"
        type="button"
        class="arc-pop__item"
        role="menuitem"
        @click="queueDownload(menu.item); menu = null"
      ><ArcIcon name="download" />{{ t('drive.download') }}</button>
      <template v-for="action in menuActions" :key="action.id">
        <div v-if="action.danger" class="arc-pop__sep" aria-hidden="true" />
        <button
          type="button"
          class="arc-pop__item"
          :class="{ 'is-danger': action.danger }"
          role="menuitem"
          @click="runAction(action)"
        ><ArcIcon :name="action.icon" />{{ action.label }}</button>
      </template>
    </div>

    <div v-if="moveOpen && selectedItems.length" class="arc__modal" @click.self="closeMove">
      <FolderPicker
        :roots="roots"
        :moving="selectedItems"
        :source-crumbs="crumbs"
        :busy="busy"
        @confirm="onMoveConfirm"
        @cancel="closeMove"
      />
    </div>

    <div v-if="extractOpen && selectedItems.length" class="arc__modal" @click.self="closeExtractTo">
      <FolderPicker
        :roots="roots"
        :moving="selectedItems"
        :source-crumbs="crumbs"
        :busy="busy"
        allow-same-place
        :title="t('drive.extractTitle')"
        :confirm-label="t('drive.extractToNamed')"
        @confirm="onExtractConfirm"
        @cancel="closeExtractTo"
      />
    </div>

    <div v-if="dialog" class="arc__modal" @click.self="dialog = null">
      <form class="arc__dialog" role="dialog" aria-modal="true" :class="{ 'is-share': dialog.kind === 'accept-share' }" @submit.prevent="submitDialog">
        <p class="arc__dialog-title">{{ dialog.title }}</p>
        <p v-if="dialog.hint" class="arc__dialog-hint">{{ dialog.hint }}</p>
        <input
          v-if="dialog.field"
          ref="dialogInput"
          v-model="dialog.value"
          class="arc__search"
          :placeholder="dialog.placeholder || ''"
          spellcheck="false"
          autocomplete="off"
        />
        <p v-else>{{ t('drive.confirmOp') }}</p>
        <div class="arc__actions">
          <button type="button" class="arc-btn" @click="dialog = null">{{ t('drive.abort') }}</button>
          <button
            type="submit"
            class="arc-btn"
            :class="dialog.kind === 'delete' ? 'arc-btn--danger' : 'arc-btn--primary'"
          >{{ dialog.kind === 'accept-share' ? t('drive.acceptShareCommit') : t('drive.commit') }}</button>
        </div>
      </form>
    </div>
  </ArchiveFrame>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { logout } from '@/api/auth'
import { useAuthStore } from '@/stores/auth'
import { usePrefsStore } from '@/stores/prefs'
import { useTransferStore } from '@/stores/transfers'
import { useApiLink } from '@/composables/useApiLink'
import { useDriveFiles } from '@/composables/useDriveFiles'
import { useI18n } from '@/composables/useI18n'
import {
  bytesOfNode,
  canonicalizeServerPath,
  isLegalFileName,
  sanitizePathSegments,
  toServerPath,
  type FilesVO,
} from '@/types/file'
import type { FileSystemFileHandleLike } from '@/types/transfer'
import { ErrorCode, messageForCode } from '@/types/errorCode'
import { kindOf, needsPosterFrame, typeLabel } from '@/utils/fileKind'
import { formatBytes, formatStamp } from '@/utils/formatFile'
import { copyText } from '@/utils/clipboard'
import { avoidTopFolderClash, planFolderUpload, type FolderUploadItem } from '@/utils/folderUpload'
import { readStarredCache, remapStarredPaths } from '@/utils/starredCache'
import { archivalDisplayName, decodeFileName } from '@/utils/text'
import { canWriteInFolder } from '@/utils/driveAccess'
import {
  isFileDrag,
  isForbiddenMoveDest,
  isSameFolder,
} from '@/utils/moveDest'
import { selectedCountMessage, updateSelection } from '@/utils/selection'
import type { ZipArchiveEntry } from '@/utils/zipArchive'
import {
  findRecycleBin,
  isInTrash,
  isProtectedRecycleBin,
  isRecycleBinName,
} from '@/utils/recycleBin'
import FileCard from '@/components/drive/FileCard.vue'
import ArchiveFrame from '@/components/drive/ArchiveFrame.vue'
import DriveSidebar from '@/components/drive/DriveSidebar.vue'
import FolderPicker from '@/components/drive/FolderPicker.vue'
import Timeboard from '@/components/drive/Timeboard.vue'
import ArcIcon, { type ArcIconName } from '@/components/ArcIcon.vue'
import { useShellBreakpoints } from '@/composables/useShellBreakpoints'

const CyanotypeMedia = defineAsyncComponent(() => import('@/components/drive/CyanotypeMedia.vue'))

const PREVIEW_MAX_IMAGE_BYTES = 8 * 1024 * 1024
const PREVIEW_MAX_VIDEO_BYTES = 2 * 1024 * 1024
const PREVIEW_WARM_LIMIT = 12
const PREVIEW_CONCURRENCY = 2
const FOLDER_ZIP_MAX_FILES = 400
const FOLDER_ZIP_MAX_BYTES = 200 * 1024 * 1024

import ConcreteVoid from '@/components/drive/ConcreteVoid.vue'

type Channel = 'mine' | 'public' | 'root' | 'trash' | 'starred' | 'shared'
type SortKey = 'name' | 'type' | 'size' | 'time'
type PickerWindow = Window & {
  showOpenFilePicker?: (options?: object) => Promise<FileSystemFileHandleLike[]>
  showSaveFilePicker?: (options?: object) => Promise<FileSystemFileHandleLike>
}
type DialogState = {
  title: string
  field: boolean
  value: string
  kind: 'create' | 'rename' | 'delete' | 'accept-share'
  hint?: string
  placeholder?: string
}

const { t, locale } = useI18n()
const { drawerNav, phone } = useShellBreakpoints()
const navOpen = ref(false)
const INFO_PANEL_KEY = 'arc-info-panel'
function readInfoPref(): boolean {
  try {
    return localStorage.getItem(INFO_PANEL_KEY) === '1'
  } catch {
    return false
  }
}
/** 信息面板：宽屏是右侧一栏（记住开关），窄屏是底部 sheet（每次手动打开）。 */
const infoOpen = ref(!drawerNav.value && readInfoPref())
const { status: linkStatus, syncLabel, pillLabel } = useApiLink()
const syncClass = computed(() => {
  if (linkStatus.value === 'online') {
    return 'is-lime'
  }
  if (linkStatus.value === 'unreachable') {
    return 'is-warn'
  }
  return 'is-mute'
})

watch(drawerNav, (narrow) => {
  navOpen.value = false
  infoOpen.value = narrow ? false : readInfoPref()
})

watch(infoOpen, (open) => {
  if (drawerNav.value) {
    return
  }
  try {
    localStorage.setItem(INFO_PANEL_KEY, open ? '1' : '0')
  } catch {
    /* 隐私模式下不记偏好 */
  }
})

function onSideNavClick(event: MouseEvent) {
  const el = event.target as HTMLElement | null
  if (el?.closest('a, button')) {
    navOpen.value = false
  }
}
const pillClass = computed(() => {
  if (linkStatus.value === 'online') {
    return 'is-up'
  }
  if (linkStatus.value === 'unreachable') {
    return 'is-down'
  }
  if (linkStatus.value === 'checking') {
    return 'is-wait'
  }
  return 'is-local'
})
const sortOptions = computed(() => [
  { value: 'name' as const, label: t('drive.sortName') },
  { value: 'type' as const, label: t('drive.sortType') },
  { value: 'size' as const, label: t('drive.sortSize') },
  { value: 'time' as const, label: t('drive.sortModified') },
])

const auth = useAuthStore()
const transfers = useTransferStore()
const route = useRoute()
const router = useRouter()
const fileInput = ref<HTMLInputElement | null>(null)
const folderInput = ref<HTMLInputElement | null>(null)
const query = ref('')
const searching = computed(() => query.value.trim().length > 0)
const sortKey = ref<SortKey>('name')
/** 同一时间只开一个弹出菜单。 */
const pop = ref<'sort' | 'upload' | 'more' | 'bar' | null>(null)
function togglePop(name: NonNullable<typeof pop.value>) {
  pop.value = pop.value === name ? null : name
  menu.value = null
}
const view = ref<'grid' | 'list'>('grid')
const selected = ref<FilesVO | null>(null)
const selectedNames = ref<string[]>([])
const reveal = ref(true)
const exposing = ref(false)
const dragNode = ref<FilesVO | null>(null)
const dropSlot = ref('')
const offlineNote = ref('')
const folderDownloading = ref(false)
const channel = ref<Channel>('root')
const previews = reactive<Record<string, string>>({})
const menu = ref<{ x: number; y: number; item: FilesVO } | null>(null)
const dialog = ref<DialogState | null>(null)
const dialogInput = ref<HTMLInputElement | null>(null)
// 弹窗打开后直接聚焦输入框，回车即提交
watch(dialog, (next, prev) => {
  if (next && !prev) {
    void nextTick(() => {
      dialogInput.value?.focus()
      dialogInput.value?.select()
    })
  }
})
const moveOpen = ref(false)
const extractOpen = ref(false)
const prefs = usePrefsStore()

const {
  roots,
  sharedFiles,
  crumbs,
  loading,
  busy,
  message,
  currentItems,
  canWrite,
  canDownload,
  atRoot,
  labelOf,
  load,
  enter,
  goRoot,
  goTo,
  createFolder,
  renameItem,
  trashItem,
  trashItems,
  restoreItem,
  trashLabelOf,
  moveItem,
  moveItems,
  compressItem,
  extractItem,
  blobForItem,
  usedBytes,
  goInto,
  goPath,
  ensureRecycleBin,
  loadStarredPaths,
  starredItemsFromPaths,
  starItem,
  unstarPath,
  createShareKey,
  acceptShareKey,
} = useDriveFiles()

type StarredRow = FilesVO & { starPath: string }
type SharedRow = FilesVO & { sharedPath: string; sharerId: number }

const starredRows = ref<StarredRow[]>([])
const starredPaths = ref<string[]>([])
/** 收藏远端是否已同步过；进盘不再阻塞拉收藏。 */
const starredRemoteLoaded = ref(false)
const starredLoading = ref(false)

const sharedRows = computed<SharedRow[]>(() =>
  sharedFiles.value.map((row) => ({
    ...row.fileListVO,
    sharedPath: row.sharedFilePath,
    sharerId: row.sharerId,
  })),
)

const listingItems = computed(() =>
  channel.value === 'starred'
    ? starredRows.value
    : channel.value === 'shared'
      ? sharedRows.value
      : currentItems.value,
)

const roomRoot = computed(() => {
  if (!auth.user) {
    return null
  }
  return roots.value.find((node) => node.fileName === String(auth.user?.userId)) ?? null
})
const inTrash = computed(() => isInTrash(crumbs.value, auth.user?.userId))
const inStarred = computed(() => channel.value === 'starred')
const inShared = computed(() => channel.value === 'shared')
/** 切到收藏且尚无行、正在拉远端时显示载入，避免先闪「空」。 */
const channelBooting = computed(
  () => inStarred.value && starredLoading.value && starredRows.value.length === 0,
)
function normalizeServerPath(path: string): string {
  return path.replace(/\\/g, '/')
}
function isStarredPath(path: string): boolean {
  const normalized = normalizeServerPath(path)
  return starredPaths.value.some((row) => normalizeServerPath(row) === normalized)
}
function canDownloadItem(item: FilesVO): boolean {
  if (canDownload.value || inShared.value || inStarred.value) {
    return true
  }
  return Boolean(
    atRoot.value &&
      (item.fileName === 'public' ||
        (auth.user && item.fileName === String(auth.user.userId))),
  )
}
const selectedIsStarred = computed(() => {
  const item = selected.value
  if (!item) {
    return false
  }
  if (inStarred.value) {
    return true
  }
  const path = itemSourcePath(item)
  return Boolean(path && isStarredPath(path))
})
const selectedItems = computed(() =>
  listingItems.value.filter((item) => selectedNames.value.includes(item.fileName)),
)
const selectedIsProtectedBin = computed(() =>
  selectedItems.value.some((item) =>
    isProtectedRecycleBin(crumbs.value, item, auth.user?.userId),
  ),
)

const usedLabel = computed(() => (usedBytes.value > 0 ? formatBytes(usedBytes.value) : '0 B'))
const sortLabel = computed(
  () => sortOptions.value.find((opt) => opt.value === sortKey.value)?.label ?? t('drive.sortName'),
)
const canActDownload = computed(
  () =>
    selectedItems.value.length === 1 &&
    Boolean(selected.value && canDownloadItem(selected.value) && !folderDownloading.value),
)
const canActWrite = computed(() =>
  Boolean(
    selectedItems.value.length > 0 &&
      canWrite.value &&
      !atRoot.value &&
      !inStarred.value &&
      !inShared.value &&
      !selectedIsProtectedBin.value,
  ),
)
const canRestore = computed(
  () =>
    selectedItems.value.length === 1 &&
    Boolean(selected.value && inTrash.value && canWrite.value && !atRoot.value),
)
const canActMeta = computed(() => selectedItems.value.length === 1)
const canCompress = computed(
  () =>
    canActWrite.value &&
    !inTrash.value &&
    selectedItems.value.length === 1,
)
const canBatchMove = computed(
  () => canActWrite.value && selectedItems.value.length > 0,
)
const canExtract = computed(
  () =>
    canActWrite.value &&
    !inTrash.value &&
    selectedItems.value.length > 0 &&
    selectedItems.value.every(
      (item) => item.isFile && item.fileName.toLowerCase().endsWith('.zip'),
    ),
)
const selectedLabel = computed(() =>
  selectedItems.value.length === 0
    ? t('drive.selectedNone')
    : t('drive.selectedCount', { count: selectedItems.value.length }),
)
const canDragItems = computed(
  () => canWrite.value && !atRoot.value && !inStarred.value && !inShared.value,
)
const busyNote = computed(() => (loading.value || busy.value ? t('drive.loading') : ''))
/** 当前目录能否新建/上传（收藏、共享、根目录都不行）。 */
const canAddHere = computed(
  () => canWrite.value && !atRoot.value && !inStarred.value && !inShared.value,
)

type SelectionAction = {
  id: string
  label: string
  icon: ArcIconName
  /** 主操作直接放在浮动操作条上，其余进「更多」 */
  primary: boolean
  /** 这个频道里根本没有这项操作就不显示 */
  show: boolean
  enabled: boolean
  danger?: boolean
  run: () => void
}

/** 浮动操作条、「更多」、右键菜单共用同一份操作表，条件与原来的按钮一致。 */
const selectionActions = computed<SelectionAction[]>(() => {
  const trashAction: SelectionAction = inTrash.value
    ? {
        id: 'restore',
        label: t('drive.restore'),
        icon: 'restore',
        primary: true,
        show: true,
        enabled: canRestore.value,
        run: () => {
          if (selected.value) {
            void onRestore(selected.value)
          }
        },
      }
    : inStarred.value
      ? {
          id: 'unstar',
          label: t('drive.unstar'),
          icon: 'star',
          primary: true,
          show: true,
          enabled: canActMeta.value,
          run: () => void onUnstarSelected(),
        }
      : {
          id: 'delete',
          label: t('drive.delete'),
          icon: 'trash',
          primary: true,
          show: !inShared.value,
          enabled: canActWrite.value,
          danger: true,
          run: confirmDelete,
        }
  return [
    {
      id: 'info',
      label: t('drive.preview'),
      icon: 'info',
      primary: true,
      show: drawerNav.value,
      enabled: Boolean(selected.value),
      run: () => {
        infoOpen.value = true
      },
    },
    {
      id: 'download',
      label: t('drive.download'),
      icon: 'download',
      primary: true,
      show: !inTrash.value,
      enabled: canActDownload.value,
      run: () => {
        if (selected.value) {
          void queueDownload(selected.value)
        }
      },
    },
    {
      id: 'move',
      label: t('drive.move'),
      icon: 'move',
      primary: true,
      show: canDragItems.value && !inTrash.value,
      enabled: canBatchMove.value,
      run: openMove,
    },
    {
      id: 'share',
      label: t('drive.share'),
      icon: 'share',
      primary: true,
      show: !inTrash.value,
      enabled: canActMeta.value && !inTrash.value,
      run: () => void onShareSelected(),
    },
    {
      id: 'rename',
      label: t('drive.rename'),
      icon: 'rename',
      primary: false,
      show: true,
      enabled: canActWrite.value && selectedItems.value.length === 1,
      run: openRename,
    },
    {
      id: 'star',
      label: selectedIsStarred.value ? t('drive.unstar') : t('drive.star'),
      icon: 'star',
      primary: false,
      show: !inStarred.value,
      enabled: canActMeta.value && !inTrash.value,
      run: () => void (selectedIsStarred.value ? onUnstarSelected() : onStarSelected()),
    },
    {
      id: 'compress',
      label: t('drive.compress'),
      icon: 'archive',
      primary: false,
      show: true,
      enabled: canCompress.value,
      run: () => void compressSelected(),
    },
    {
      id: 'extract',
      label: t('drive.extract'),
      icon: 'archive',
      primary: false,
      show: true,
      enabled: canExtract.value,
      run: () => void extractSelected(),
    },
    {
      id: 'extractTo',
      label: t('drive.extractTo'),
      icon: 'folder',
      primary: false,
      show: true,
      enabled: canExtract.value,
      run: openExtractTo,
    },
    trashAction,
  ]
})

const barActions = computed(() => selectionActions.value.filter((a) => a.primary && a.show))
const overflowActions = computed(() =>
  selectionActions.value.filter((a) => !a.primary && a.show && a.enabled),
)
/** 右键菜单：下载单独按被点的那一项处理，危险操作放最后。 */
const menuActions = computed(() => {
  const rows = selectionActions.value.filter(
    (a) => a.show && a.enabled && a.id !== 'download' && a.id !== 'info',
  )
  return [...rows.filter((a) => !a.danger), ...rows.filter((a) => a.danger)]
})

function runAction(action: SelectionAction) {
  pop.value = null
  menu.value = null
  if (action.enabled) {
    action.run()
  }
}

const TOAST_VISIBLE_MS = 3000
const toastText = ref('')
const toastShown = ref(false)
let toastTimer: number | undefined

function clearToastTimer() {
  if (toastTimer !== undefined) {
    window.clearTimeout(toastTimer)
    toastTimer = undefined
  }
}

function dismissToast() {
  clearToastTimer()
  toastShown.value = false
  if (message.value) {
    message.value = ''
  }
  if (offlineNote.value) {
    offlineNote.value = ''
  }
}

watch(
  () => message.value || offlineNote.value,
  (text) => {
    if (!text) {
      clearToastTimer()
      toastShown.value = false
      return
    }
    toastText.value = text
    toastShown.value = true
    clearToastTimer()
    toastTimer = window.setTimeout(() => {
      dismissToast()
    }, TOAST_VISIBLE_MS)
  },
)

const locationLabel = computed(() => {
  if (inStarred.value) {
    return t('drive.starred')
  }
  if (inShared.value) {
    return t('drive.shared')
  }
  if (crumbs.value.length === 0) {
    return t('drive.root')
  }
  return crumbs.value.map((name) => crumbLabel(name)).join(' / ')
})

const visibleItems = computed(() => {
  const q = query.value.trim().toLowerCase()
  let items = listingItems.value
  if (q) {
    items = items.filter((item) => {
      const raw = item.fileName.toLowerCase()
      const decoded = decodeFileName(item.fileName).toLowerCase()
      const shown = archivalDisplayName(itemLabel(item)).toLowerCase()
      const starPath = 'starPath' in item ? String((item as StarredRow).starPath).toLowerCase() : ''
      return raw.includes(q) || decoded.includes(q) || shown.includes(q) || starPath.includes(q)
    })
  }
  const copy = [...items]
  copy.sort((a, b) => {
    if (sortKey.value === 'size') {
      return (a.length || 0) - (b.length || 0)
    }
    if (sortKey.value === 'time') {
      return (a.lastModified || 0) - (b.lastModified || 0)
    }
    if (sortKey.value === 'type') {
      return typeLabel(kindOf(a), itemLabel(a)).localeCompare(typeLabel(kindOf(b), itemLabel(b)))
    }
    return archivalDisplayName(itemLabel(a)).localeCompare(
      archivalDisplayName(itemLabel(b)),
      locale.value,
    )
  })
  return copy
})

function crumbLabel(name: string) {
  if (name === 'public') {
    return t('drive.public')
  }
  if (auth.user && name === String(auth.user.userId)) {
    return t('drive.myDrive')
  }
  if (isRecycleBinName(name)) {
    return t('drive.trash')
  }
  return archivalDisplayName(name)
}

function itemLabel(item: { fileName: string }) {
  return inTrash.value ? trashLabelOf(item.fileName) : labelOf(item.fileName)
}

function syncChannel() {
  if (isInTrash(crumbs.value, auth.user?.userId)) {
    channel.value = 'trash'
    return
  }
  const top = crumbs.value[0]
  if (!top) {
    channel.value = 'root'
    return
  }
  if (top === 'public') {
    channel.value = 'public'
    return
  }
  if (auth.user && top === String(auth.user.userId)) {
    channel.value = 'mine'
    return
  }
  channel.value = 'root'
}

function isProtectedBin(node: FilesVO) {
  return isProtectedRecycleBin(crumbs.value, node, auth.user?.userId)
}

function clearSelection() {
  selected.value = null
  selectedNames.value = []
  menu.value = null
  pop.value = null
  if (drawerNav.value) {
    infoOpen.value = false
  }
}

async function openTrash() {
  if (!auth.user) {
    return
  }
  const userId = String(auth.user.userId)
  const binName = (await ensureRecycleBin()) ?? findRecycleBin(roomRoot.value)?.fileName
  if (!binName) {
    message.value = t('drive.trashCreateFailed')
    return
  }
  goPath([userId, binName])
  clearSelection()
  syncChannel()
}

function openMine() {
  if (!auth.user) {
    return
  }
  goInto(String(auth.user.userId))
  clearSelection()
  syncChannel()
}

function openPublic() {
  goInto('public')
  clearSelection()
  syncChannel()
}

function openRoot() {
  goRoot()
  clearSelection()
  syncChannel()
}

function hydrateStarredFromLocal() {
  const userId = auth.user?.userId
  starredPaths.value = userId == null ? [] : readStarredCache(userId)
}

function buildStarredRows(paths: readonly string[]) {
  starredRows.value = paths.map((path) => {
    const [item] = starredItemsFromPaths([path])
    return { ...(item as FilesVO), starPath: path }
  })
}

let starredFetch: Promise<string[]> | null = null

async function refreshStarredCache(opts?: { quiet?: boolean }) {
  if (!opts?.quiet) {
    starredLoading.value = true
  }
  try {
    if (!starredFetch) {
      starredFetch = loadStarredPaths().finally(() => {
        starredFetch = null
      })
    }
    const paths = await starredFetch
    starredPaths.value = paths
    starredRemoteLoaded.value = true
    return paths
  } finally {
    if (!opts?.quiet) {
      starredLoading.value = false
    }
  }
}

function applyStarredRename(oldPath: string, newPath: string) {
  starredPaths.value = remapStarredPaths(starredPaths.value, oldPath, newPath)
  if (!inStarred.value) {
    return
  }
  buildStarredRows(starredPaths.value)
}

async function openStarred() {
  channel.value = 'starred'
  clearSelection()
  // 先用本地/已缓存路径立刻铺开，再静默对齐远端，减少切 tab 等待。
  buildStarredRows(starredPaths.value)
  const needBlocking = !starredRemoteLoaded.value && starredPaths.value.length === 0
  if (needBlocking) {
    starredLoading.value = true
  }
  try {
    const paths = await refreshStarredCache({ quiet: true })
    buildStarredRows(paths)
  } finally {
    starredLoading.value = false
  }
}

function openShared() {
  channel.value = 'shared'
  clearSelection()
}

function itemSourcePath(item: FilesVO): string | null {
  const starred = (item as StarredRow).starPath
  if (starred) {
    return starred
  }
  const shared = (item as SharedRow).sharedPath
  if (shared) {
    return shared
  }
  const safe = sanitizePathSegments([...crumbs.value, item.fileName])
  if (!safe) {
    return null
  }
  return toServerPath(safe)
}

async function onStarSelected() {
  const item = selectedItems.value[0] ?? selected.value
  if (!item || inTrash.value || selectedIsStarred.value) {
    return
  }
  const path = itemSourcePath(item)
  if (!path) {
    message.value = messageForCode(ErrorCode.FILE_NAME_ILLEGAL)
    return
  }
  const starred = await starItem(item, path)
  if (starred) {
    starredPaths.value = [...starredPaths.value, path]
  }
}

async function onShareSelected() {
  const item = selectedItems.value[0] ?? selected.value
  if (!item || inTrash.value) {
    return
  }
  const path = itemSourcePath(item)
  if (!path) {
    message.value = messageForCode(ErrorCode.FILE_NAME_ILLEGAL)
    return
  }
  // 明确发 24 小时；同路径已有未过期码时后端沿用原码并续期到 now + 24h。
  const created = await createShareKey(path, 24)
  if (!created) {
    return
  }
  const { key, reused } = created
  if (await copyText(key)) {
    message.value = t(reused ? 'drive.shareReusedCopied' : 'drive.shareCreatedCopied', { key })
  } else {
    message.value = t(reused ? 'drive.shareReused' : 'drive.shareCreated', { key })
  }
}

function openAcceptShare() {
  dialog.value = {
    title: t('drive.acceptShareTitle'),
    field: true,
    value: '',
    kind: 'accept-share',
    hint: t('drive.acceptShareHint'),
    placeholder: t('drive.acceptSharePlaceholder'),
  }
}

async function onUnstarSelected() {
  const item = selectedItems.value[0] ?? selected.value
  if (!item || !selectedIsStarred.value) {
    return
  }
  const source = itemSourcePath(item)
  const path =
    (item as StarredRow).starPath ||
    (source
      ? starredPaths.value.find(
          (row) => normalizeServerPath(row) === normalizeServerPath(source),
        )
      : undefined) ||
    source
  if (!path) {
    message.value = messageForCode(ErrorCode.FILE_NAME_ILLEGAL)
    return
  }
  const removed = await unstarPath(path)
  if (removed) {
    const normalized = normalizeServerPath(path)
    starredPaths.value = starredPaths.value.filter((row) => normalizeServerPath(row) !== normalized)
    if (inStarred.value) {
      starredRows.value = starredRows.value.filter((row) => row.starPath !== path)
      clearSelection()
    }
  }
}

function jumpTo(index: number) {
  goTo(index)
  clearSelection()
  syncChannel()
}

function chooseSort(key: SortKey) {
  sortKey.value = key
  pop.value = null
}

function noteOffline(name: string) {
  offlineNote.value = `${name}: ${t('drive.unavailable')}`
}

function select(item: FilesVO, event?: MouseEvent) {
  selectedNames.value = updateSelection(
    selectedNames.value,
    item.fileName,
    Boolean(event?.ctrlKey || event?.metaKey),
  )
  selected.value = selectedNames.value.includes(item.fileName)
    ? item
    : (listingItems.value.find(
        (node) => node.fileName === selectedNames.value[selectedNames.value.length - 1],
      ) ?? null)
  reveal.value = true
  menu.value = null
  if (selected.value) {
    enqueuePreview(selected.value)
  }
}

function openItem(item: FilesVO) {
  if (!item.isFile) {
    if (inTrash.value) {
      message.value = t('drive.trashRestoreWhole')
      return
    }
    enter(item)
    clearSelection()
    syncChannel()
    return
  }
  select(item)
}

function openMenu(event: MouseEvent, item: FilesVO) {
  if (!selectedNames.value.includes(item.fileName)) {
    selectedNames.value = [item.fileName]
  }
  selected.value = item
  pop.value = null
  // 贴边时往回收，别被视口裁掉（按行数估高度）
  const width = 220
  const height = (menuActions.value.length + 3) * 34 + 16
  menu.value = {
    x: Math.max(8, Math.min(event.clientX, window.innerWidth - width - 8)),
    y: Math.max(8, Math.min(event.clientY, window.innerHeight - height - 8)),
    item,
  }
}

const previewInflight = new Set<string>()
let previewActive = 0
const previewQueue: FilesVO[] = []

function previewByteLimit(kind: ReturnType<typeof kindOf>): number {
  return kind === 'video' ? PREVIEW_MAX_VIDEO_BYTES : PREVIEW_MAX_IMAGE_BYTES
}

function enqueuePreview(item: FilesVO) {
  if (!prefs.thumbnails || query.value.trim() || previews[item.fileName] || previewInflight.has(item.fileName)) {
    return
  }
  const kind = kindOf(item)
  if (kind !== 'image' && kind !== 'video') {
    return
  }
  if (bytesOfNode(item) > previewByteLimit(kind)) {
    return
  }
  previewQueue.push(item)
  pumpPreviewQueue()
}

function pumpPreviewQueue() {
  while (previewActive < PREVIEW_CONCURRENCY && previewQueue.length > 0) {
    const next = previewQueue.shift()
    if (!next) {
      return
    }
    if (previews[next.fileName] || previewInflight.has(next.fileName)) {
      continue
    }
    previewActive += 1
    previewInflight.add(next.fileName)
    void warmPreview(next).finally(() => {
      previewInflight.delete(next.fileName)
      previewActive = Math.max(0, previewActive - 1)
      pumpPreviewQueue()
    })
  }
}

async function warmPreview(item: FilesVO) {
  if (!prefs.thumbnails || previews[item.fileName] || query.value.trim()) {
    return
  }
  const kind = kindOf(item)
  if (kind !== 'image' && kind !== 'video') {
    return
  }
  if (bytesOfNode(item) > previewByteLimit(kind)) {
    return
  }
  try {
    const path = itemSourcePath(item)
    if (!path) {
      return
    }
    const blob = await blobForItem(item, path)
    if (!blob || query.value.trim()) {
      return
    }
    if (needsPosterFrame(item)) {
      try {
        const { stillFromBlob } = await import('@/utils/posterFrame')
        const still = await stillFromBlob(blob, kind === 'video' ? 'video' : 'image')
        previews[item.fileName] = URL.createObjectURL(still)
      } catch {
        /* 抽帧失败则保持 glyph，避免 GIF/视频在网格里播起来 */
      }
      return
    }
    previews[item.fileName] = URL.createObjectURL(blob)
  } catch {
    /* hover preview is best-effort */
  }
}

let warmTimer = 0
watch(
  [visibleItems, () => prefs.thumbnails, query],
  () => {
    window.clearTimeout(warmTimer)
    if (!prefs.thumbnails || query.value.trim()) {
      previewQueue.length = 0
      return
    }
    warmTimer = window.setTimeout(() => {
      let n = 0
      for (const item of visibleItems.value) {
        const kind = kindOf(item)
        if (kind !== 'image' && kind !== 'video') {
          continue
        }
        enqueuePreview(item)
        n += 1
        if (n >= PREVIEW_WARM_LIMIT) {
          break
        }
      }
    }, 220)
  },
)

async function pickUpload() {
  const picker = (window as PickerWindow).showOpenFilePicker
  if (picker) {
    try {
      const handles = await picker({ multiple: true })
      const queued: Array<{ file: File; handle?: FileSystemFileHandleLike }> = []
      for (const handle of handles) {
        queued.push({ file: await handle.getFile(), handle })
      }
      await queueUploads(queued)
    } catch {
      /* user canceled */
    }
    return
  }
  fileInput.value?.click()
}

async function onFileInput(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  await queueUploads(files.map((file) => ({ file })))
  input.value = ''
}

function pickUploadFolder() {
  folderInput.value?.click()
}

async function onFolderInput(event: Event) {
  const input = event.target as HTMLInputElement
  const plan = planFolderUpload(Array.from(input.files ?? []))
  input.value = ''
  await queueFolderUpload(plan.items, plan.skipped)
}

/**
 * 文件夹上传：整批交给 initUploadFolder 拿一个 key（文件夹逐级登记），组内逐个续传。
 * 浏览器目录选择器不给空文件夹，所以空目录不会被创建。
 */
async function queueFolderUpload(items: readonly FolderUploadItem[], skipped: number) {
  if (items.length === 0) {
    if (skipped > 0) {
      message.value = messageForCode(ErrorCode.FILE_NAME_ILLEGAL)
    }
    return
  }
  const dir = sanitizePathSegments(crumbs.value)
  if (!dir) {
    message.value = messageForCode(ErrorCode.FILE_NAME_ILLEGAL)
    return
  }
  let rejected = skipped
  const safe: FolderUploadItem[] = []
  for (const item of items) {
    const subDir = sanitizePathSegments(item.dirSegments)
    if (!isLegalFileName(decodeFileName(item.file.name)) || !subDir) {
      rejected += 1
      continue
    }
    safe.push({ file: item.file, dirSegments: subDir })
  }
  if (safe.length === 0) {
    message.value = messageForCode(ErrorCode.FILE_NAME_ILLEGAL)
    return
  }
  const placed = avoidTopFolderClash(
    safe,
    currentItems.value.map((row) => row.fileName),
  )
  const queued = await transfers.enqueueFolderUpload({ baseDir: toServerPath(dir), items: placed })
  if (!queued.ok) {
    message.value = messageForCode(queued.code)
    return
  }
  const folder = decodeFileName(placed[0]!.dirSegments[0] ?? '')
  message.value =
    rejected > 0
      ? t('transfers.folderQueuedPartial', { folder, count: queued.tasks.length, skipped: rejected })
      : t('transfers.folderQueued', { folder, count: queued.tasks.length })
}

async function queueUploads(items: Array<{ file: File; handle?: FileSystemFileHandleLike }>) {
  if (items.length === 0) {
    return
  }
  const dir = sanitizePathSegments(crumbs.value)
  if (!dir) {
    message.value = messageForCode(ErrorCode.FILE_NAME_ILLEGAL)
    return
  }
  const target = toServerPath(dir)
  let accepted = 0
  let rejected = 0
  for (const item of items) {
    const finalName = decodeFileName(item.file.name)
    if (!isLegalFileName(finalName)) {
      rejected += 1
      continue
    }
    await transfers.enqueueUpload(item.file, target, item.handle)
    accepted += 1
  }
  if (accepted === 0) {
    message.value = messageForCode(ErrorCode.FILE_NAME_ILLEGAL)
    return
  }
  if (accepted === 1 && rejected === 0) {
    message.value = t('transfers.uploadQueuedNotice', {
      name: decodeFileName(items[0].file.name),
    })
    return
  }
  message.value =
    rejected > 0
      ? t('transfers.uploadQueuedBatchPartial', { count: accepted, skipped: rejected })
      : t('transfers.uploadQueuedBatch', { count: accepted })
}

async function queueDownload(item: FilesVO) {
  if (!item.isFile) {
    await downloadFolder(item)
    return
  }
  const path = itemSourcePath(item)
  if (!path) {
    message.value = messageForCode(ErrorCode.FILE_NAME_ILLEGAL)
    return
  }
  const picker = (window as PickerWindow).showSaveFilePicker
  let handle: FileSystemFileHandleLike | undefined
  let saveLocation = t('transfers.defaultDownloads')
  let saveStrategy: 'file-system-access' | 'browser-download' = 'browser-download'
  if (picker) {
    try {
      handle = await picker({ suggestedName: itemLabel(item) })
      saveLocation = handle.name
      saveStrategy = 'file-system-access'
    } catch {
      return
    }
  }
  await transfers.enqueueDownload({
    fileName: itemLabel(item),
    sourcePath: path,
    totalBytes: bytesOfNode(item),
    saveLocation,
    saveStrategy,
    destinationHandle: handle,
  })
  message.value = t('transfers.downloadQueuedNotice', { name: itemLabel(item) })
}

async function downloadFolder(item: FilesVO) {
  if (folderDownloading.value) {
    return
  }
  folderDownloading.value = true
  message.value = ''

  try {
    const folderName = itemLabel(item).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_') || 'folder'
    const fileName = `${folderName}.zip`
    const picker = (window as PickerWindow).showSaveFilePicker
    let handle: FileSystemFileHandleLike | undefined
    if (picker) {
      handle = await picker({
        suggestedName: fileName,
        types: [{ description: 'ZIP archive', accept: { 'application/zip': ['.zip'] } }],
      })
    }

    type FolderFile = {
      node: FilesVO
      sourcePath: string
      archivePath: string
    }
    const directories: ZipArchiveEntry[] = []
    const files: FolderFile[] = []

    function plan(node: FilesVO, sourcePath: string, archivePath: string): void {
      if (node.isFile) {
        files.push({ node, sourcePath, archivePath })
        return
      }
      directories.push({
        name: `${archivePath.replace(/\/+$/, '')}/`,
        data: new Uint8Array(),
        modifiedAt: node.lastModified,
      })
      for (const child of node.filesVOS ?? []) {
        if (!isLegalFileName(child.fileName)) {
          throw new Error('PATH_SEGMENT_ILLEGAL')
        }
        plan(
          child,
          `${sourcePath.replace(/\/+$/, '')}/${child.fileName}`,
          `${archivePath.replace(/\/+$/, '')}/${child.fileName}`,
        )
      }
    }

    const folderRoot = itemSourcePath(item)
    if (!folderRoot) {
      message.value = messageForCode(ErrorCode.FILE_NAME_ILLEGAL)
      return
    }
    plan(item, folderRoot, folderName)

    const totalBytes = files.reduce((sum, file) => sum + bytesOfNode(file.node), 0)
    if (files.length > FOLDER_ZIP_MAX_FILES || totalBytes > FOLDER_ZIP_MAX_BYTES) {
      message.value = t('drive.folderDownloadTooLarge')
      return
    }

    const { createZipArchive, mapWithConcurrency } = await import('@/utils/zipArchive')
    let completed = 0
    const downloaded = await mapWithConcurrency(files, 3, async (file) => {
      const blob = await blobForItem(file.node, file.sourcePath)
      if (!blob) {
        throw new Error('FOLDER_FILE_DOWNLOAD_FAILED')
      }
      completed += 1
      message.value = t('drive.folderDownloadProgress', {
        done: completed,
        total: files.length,
      })
      return {
        name: file.archivePath,
        data: new Uint8Array(await blob.arrayBuffer()),
        modifiedAt: file.node.lastModified,
      }
    })

    const archive = createZipArchive([...directories, ...downloaded])
    if (handle) {
      const writable = await handle.createWritable?.()
      if (!writable) {
        throw new Error('FILE_WRITER_UNAVAILABLE')
      }
      await writable.write(archive)
      await writable.close()
    } else {
      const url = URL.createObjectURL(archive)
      const link = document.createElement('a')
      link.href = url
      link.download = fileName
      link.click()
      URL.revokeObjectURL(url)
    }
    message.value = t('drive.folderDownloadDone', { name: fileName })
  } catch (error) {
    if (
      typeof DOMException !== 'undefined' &&
      error instanceof DOMException &&
      error.name === 'AbortError'
    ) {
      message.value = ''
      return
    }
    message.value = t('drive.folderDownloadFailed')
  } finally {
    folderDownloading.value = false
  }
}

function canDropInto(item: FilesVO): boolean {
  return Boolean(dragNode.value && !item.isFile && dragNode.value.fileName !== item.fileName)
}

function onItemDragStart(item: FilesVO) {
  if (isProtectedBin(item)) {
    return
  }
  dragNode.value = item
  selected.value = item
  selectedNames.value = [item.fileName]
  exposing.value = false
}

function onItemDragEnd() {
  dragNode.value = null
  dropSlot.value = ''
}

function onSlotOver(slot: string, event: DragEvent) {
  if (!dragNode.value || isFileDrag(event)) {
    return
  }
  event.preventDefault()
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move'
  }
  dropSlot.value = slot
}

function onSlotLeave(slot: string) {
  if (dropSlot.value === slot) {
    dropSlot.value = ''
  }
}

function destAccess(dest: string[]) {
  return {
    crumbs: dest,
    userId: auth.user?.userId,
    isAdmin: auth.isAdmin,
  }
}

async function dropMoveTo(dest: string[]) {
  const item = dragNode.value
  dropSlot.value = ''
  if (!item || !canDragItems.value) {
    return
  }
  const safeDest = sanitizePathSegments(dest)
  if (!safeDest) {
    message.value = messageForCode(ErrorCode.FILE_NAME_ILLEGAL)
    return
  }
  if (isSameFolder(safeDest, crumbs.value)) {
    return
  }
  if (isForbiddenMoveDest(safeDest, crumbs.value, item.fileName, item.isFile)) {
    message.value = t('drive.cannotMoveHere')
    return
  }
  if (!canWriteInFolder(destAccess(safeDest))) {
    message.value = messageForCode(ErrorCode.NO_PERMISSION)
    return
  }
  await moveItem(item, toServerPath(safeDest))
  if (!message.value) {
    clearSelection()
  }
}

function onDropMine() {
  if (!auth.user) {
    return
  }
  void dropMoveTo([String(auth.user.userId)])
}

function onDropPublic() {
  void dropMoveTo(['public'])
}

function onDropCrumb(index: number) {
  void dropMoveTo(crumbs.value.slice(0, index + 1))
}

function onDropIntoFolder(item: FilesVO) {
  if (!canDropInto(item)) {
    return
  }
  void dropMoveTo([...crumbs.value, item.fileName])
}

function onDropTrash() {
  dropSlot.value = ''
  const item = dragNode.value
  if (!item || !canDragItems.value) {
    return
  }
  if (isProtectedBin(item)) {
    message.value = t('drive.cannotDeleteTrash')
    return
  }
  if (inTrash.value) {
    return
  }
  void trashItem(item).then(() => {
    if (!message.value) {
      clearSelection()
    }
  })
}

async function onRestore(item: FilesVO) {
  if (crumbs.value.length > 2) {
    message.value = t('drive.trashRestoreWhole')
    return
  }
  await restoreItem(item)
  if (!message.value) {
    clearSelection()
  }
}

function onBrowserDragEnter(event: DragEvent) {
  if (dragNode.value || !isFileDrag(event) || !canWrite.value || atRoot.value) {
    return
  }
  event.preventDefault()
  exposing.value = true
}

function onBrowserDragOver(event: DragEvent) {
  if (dragNode.value || !isFileDrag(event) || !canWrite.value || atRoot.value) {
    return
  }
  event.preventDefault()
  exposing.value = true
}

function onBrowserDragLeave(event: DragEvent) {
  const node = event.currentTarget
  if (node instanceof Element && !node.contains(event.relatedTarget as Node | null)) {
    exposing.value = false
  }
}

async function onBrowserDrop(event: DragEvent) {
  exposing.value = false
  if (dragNode.value || !isFileDrag(event)) {
    return
  }
  const files = Array.from(event.dataTransfer?.files ?? [])
  await queueUploads(files.map((file) => ({ file })))
}

function openCreate() {
  dialog.value = { title: t('drive.createTitle'), field: true, value: '', kind: 'create' }
}

function openRename() {
  if (!selected.value || selectedItems.value.length !== 1) {
    return
  }
  dialog.value = {
    title: t('drive.renameTitle'),
    field: true,
    value: decodeFileName(selected.value.fileName),
    kind: 'rename',
  }
}

function openMove() {
  if (selectedItems.value.length === 0 || atRoot.value || !canWrite.value) {
    return
  }
  moveOpen.value = true
}

function closeMove() {
  if (!busy.value) {
    moveOpen.value = false
  }
}

async function onMoveConfirm(targetDir: string) {
  const items = selectedItems.value.length ? [...selectedItems.value] : selected.value ? [selected.value] : []
  if (items.length === 0) {
    moveOpen.value = false
    return
  }
  if (items.length === 1) {
    await moveItem(items[0]!, targetDir)
    moveOpen.value = false
    if (!message.value) {
      clearSelection()
    }
    return
  }
  const summary = await moveItems(items, targetDir)
  moveOpen.value = false
  if (!summary) {
    return
  }
  if (summary.failed.length === 0) {
    message.value = t('drive.batchMoved', { count: summary.moved })
    clearSelection()
    return
  }
  const names = summary.failed.map((row) => decodeFileName(row.name)).join('、')
  message.value = t('drive.batchMovePartial', {
    count: summary.moved,
    failed: summary.failed.length,
    names,
    reason: messageForCode(summary.failed[0]!.code),
  })
}

function confirmDelete() {
  if (selectedItems.value.length === 0 || inTrash.value) {
    return
  }
  if (selectedItems.value.some(isProtectedBin)) {
    message.value = t('drive.cannotDeleteTrash')
    return
  }
  dialog.value = {
    title: t('drive.trashTitle'),
    field: false,
    value: '',
    kind: 'delete',
  }
}

async function compressSelected() {
  if (!canCompress.value || !selected.value) {
    return
  }
  await compressItem(selected.value)
  if (!message.value) {
    clearSelection()
  }
}

async function extractSelected() {
  if (!canExtract.value) {
    return
  }
  await runExtract(undefined)
}

function openExtractTo() {
  if (!canExtract.value) {
    return
  }
  extractOpen.value = true
}

function closeExtractTo() {
  if (!busy.value) {
    extractOpen.value = false
  }
}

async function onExtractConfirm(parentDir: string) {
  extractOpen.value = false
  await runExtract(parentDir)
}

async function runExtract(parentDir: string | undefined) {
  const items = [...selectedItems.value]
  let succeeded = 0
  const failedNames: string[] = []
  for (const item of items) {
    message.value = ''
    await extractItem(item, parentDir)
    if (message.value) {
      failedNames.push(itemLabel(item))
    } else {
      succeeded += 1
    }
  }
  clearSelection()
  message.value = selectedCountMessage(succeeded, failedNames, t('drive.extract'), locale.value)
}

async function submitDialog() {
  const current = dialog.value
  const item = selected.value
  if (!current) {
    return
  }
  if (current.kind === 'create') {
    await createFolder(current.value)
  } else if (current.kind === 'rename' && item) {
    const renamed = await renameItem(item, current.value)
    if (renamed) {
      applyStarredRename(renamed.oldPath, renamed.newPath)
    }
  } else if (current.kind === 'delete') {
    const items = [...selectedItems.value]
    await trashItems(items)
    if (!message.value) {
      clearSelection()
      message.value =
        items.length > 1
          ? selectedCountMessage(items.length, [], t('drive.delete'), locale.value)
          : ''
    }
  } else if (current.kind === 'accept-share') {
    const accepted = await acceptShareKey(current.value)
    if (accepted) {
      message.value = t('drive.shareAccepted')
      openShared()
    }
  }
  dialog.value = null
}

async function onLogout() {
  try {
    await logout()
  } catch {
    /* local session still cleared */
  }
  auth.logout()
  await router.push({ name: 'login' })
}

function onKey(event: KeyboardEvent) {
  if (busy.value) {
    return
  }
  if (event.key === 'Escape') {
    clearSelection()
    dialog.value = null
    pop.value = null
    moveOpen.value = false
    extractOpen.value = false
  }
}

function closeMenu() {
  menu.value = null
  pop.value = null
}

async function applyChannelQuery() {
  const wanted = String(route.query.channel ?? '')
  if (wanted === 'public') {
    openPublic()
  } else if (wanted === 'root') {
    openRoot()
  } else if (wanted === 'trash') {
    await openTrash()
  } else if (wanted === 'starred') {
    await openStarred()
  } else if (wanted === 'shared') {
    openShared()
  } else if (auth.user) {
    openMine()
  }
  if (wanted) {
    await router.replace({ name: 'drive', query: {} })
  }
}

watch(
  () => transfers.lastCompletedUpload?.at,
  async (at, previousAt) => {
    const completed = transfers.lastCompletedUpload
    if (!at || at === previousAt || !completed || inStarred.value || inShared.value) {
      return
    }
    const currentPath = canonicalizeServerPath(toServerPath(crumbs.value))
    if (canonicalizeServerPath(completed.targetPath) !== currentPath) {
      return
    }
    await load({ quiet: true })
    message.value = t('transfers.uploadCompletedNotice', { name: completed.fileName })
  },
)

onMounted(() => {
  void transfers.hydrate()
  hydrateStarredFromLocal()
  void load()
    .then(() => applyChannelQuery())
    // 进盘不阻塞收藏接口；空闲时预取，点「收藏」更快。
    .then(() => refreshStarredCache({ quiet: true }))
  window.addEventListener('mousedown', closeMenu)
  window.addEventListener('keydown', onKey)
})

onUnmounted(() => {
  window.removeEventListener('mousedown', closeMenu)
  window.removeEventListener('keydown', onKey)
  window.clearTimeout(warmTimer)
  clearToastTimer()
  previewQueue.length = 0
  Object.values(previews).forEach((url) => URL.revokeObjectURL(url))
})
</script>

<style scoped>
.arc {
  position: relative;
  z-index: 3;
  display: grid;
  grid-template-columns: 13.5rem minmax(0, 1fr);
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.arc__body {
  position: relative;
  z-index: 3;
}

.arc__preview-head button:not(.arc-btn) {
  padding: 0.35rem 0;
  border: 0;
  background: none;
  color: rgb(235 244 246 / 62%);
  font: inherit;
  font-size: 11px;
  letter-spacing: 0.14em;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
}

.arc__title button.is-drop {
  color: var(--arc-lime);
}

.arc__title button.is-drop {
  outline: 1px dashed var(--arc-lime);
  outline-offset: 2px;
}

.arc__workspace {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1rem;
  align-items: stretch;
}

.arc__workspace.is-info {
  grid-template-columns: minmax(0, 1fr) minmax(16rem, 21rem);
}

.arc__body {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  padding: 1rem 1.5rem 1.25rem;
}

.arc__head {
  display: flex;
  flex-wrap: wrap;
  flex-shrink: 0;
  gap: 1rem;
  justify-content: space-between;
  align-items: flex-end;
  padding-bottom: 0.85rem;
  border-bottom: 1px solid var(--arc-line);
}

.arc__kicker {
  margin: 0;
  font-size: 10px;
  letter-spacing: 0.22em;
  color: var(--arc-chem);
}

.arc__title {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin: 0.3rem 0 0;
  font-family: var(--arc-display);
  font-size: clamp(1.15rem, 2.4vw, 1.85rem);
  font-weight: 700;
}

.arc__title button {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.arc__title span {
  color: var(--arc-chem);
}

.arc__head-end {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.55rem;
}

.arc__status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  min-height: 10px;
  font-family: 'Microsoft YaHei UI', 'PingFang SC', 'Hiragino Sans GB', sans-serif;
  font-size: 10px;
  letter-spacing: 0.04em;
  line-height: 1;
  color: rgb(235 244 246 / 55%);
}

.arc__stat,
.arc__pill {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  height: 10px;
  line-height: 1;
}

.arc__stat {
  gap: 0.32rem;
}

.arc__stat em {
  font-style: normal;
}

.arc__stat strong {
  color: var(--arc-ink);
  font-weight: 500;
}

.arc__stat-num {
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.04em;
}

.arc__pill {
  letter-spacing: 0.08em;
  color: rgb(235 244 246 / 62%);
}

.is-lime {
  color: var(--arc-lime) !important;
}

.is-warn {
  color: #e8a87c !important;
}

.is-mute {
  color: rgb(235 244 246 / 55%) !important;
}

.arc__pill.is-up {
  color: var(--arc-lime);
}

.arc__pill.is-down {
  color: #e8a87c;
}

.arc__pill.is-wait {
  color: var(--arc-chem);
}

.arc__tools {
  display: flex;
  flex-wrap: wrap;
  flex-shrink: 0;
  gap: 0.5rem;
  align-items: center;
  padding: 0.85rem 0 0.75rem;
}

.arc__tools-end {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-left: auto;
}

.arc__anchor {
  position: relative;
}

.arc__anchor > .arc-pop {
  top: calc(100% + 6px);
  left: 0;
}

.arc__anchor > .arc-pop.is-end {
  left: auto;
  right: 0;
}

.arc__anchor > .arc-pop.is-up {
  top: auto;
  bottom: calc(100% + 10px);
}

.arc__busy {
  color: var(--arc-chem);
  font-size: 11px;
  letter-spacing: 0.08em;
}

.arc__search {
  flex: 0 1 16rem;
  min-width: 9rem;
  min-height: var(--arc-hit);
  box-sizing: border-box;
}

.arc__search,
.arc__dialog input {
  padding: 0 0.7rem;
  border: 1px solid var(--arc-line);
  border-radius: var(--arc-r-1);
  background: rgb(0 0 0 / 18%);
  color: var(--arc-ink);
  font: inherit;
  font-size: 12px;
  letter-spacing: 0.04em;
}

.arc__search:focus,
.arc__dialog input:focus {
  border-color: rgb(183 245 58 / 60%);
  outline: none;
}

.arc__hidden {
  display: none;
}

.arc__msg,
.arc__empty {
  flex-shrink: 0;
  margin: 0 0 0.6rem;
  font-size: 11px;
  letter-spacing: 0.12em;
  color: var(--arc-chem);
}

/* 浮动操作条：选中后才出现，属于控件层，可以用半透明材质 */
.arc__bar {
  position: absolute;
  z-index: 18;
  left: 50%;
  bottom: 1.25rem;
  display: flex;
  align-items: center;
  gap: 0.15rem;
  max-width: calc(100% - 2rem);
  padding: 0.3rem 0.35rem 0.3rem 0.9rem;
  box-sizing: border-box;
  border: 1px solid rgb(235 244 246 / 14%);
  border-radius: var(--arc-r-3);
  background: var(--arc-glass);
  box-shadow: var(--arc-shadow);
  transform: translateX(-50%);
  -webkit-backdrop-filter: blur(24px) saturate(1.4);
  backdrop-filter: blur(24px) saturate(1.4);
}

.arc__bar-count {
  flex-shrink: 0;
  color: var(--arc-lime);
  font-size: 12px;
  letter-spacing: 0.06em;
  white-space: nowrap;
}

.arc__bar-sep {
  flex-shrink: 0;
  width: 1px;
  height: 1.25rem;
  margin: 0 0.3rem;
  background: var(--arc-line);
}

.arc__bar .arc-btn--plain {
  padding: 0 0.6rem;
}

.arc-bar-enter-active,
.arc-bar-leave-active {
  transition:
    opacity 0.25s var(--arc-ease),
    transform 0.3s var(--arc-ease);
}

.arc-bar-enter-from,
.arc-bar-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(0.75rem);
}

@media (prefers-reduced-transparency: reduce) {
  .arc__bar {
    background: var(--arc-surface);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .arc-bar-enter-active,
  .arc-bar-leave-active {
    transition: opacity 0.1s linear;
  }
}

.arc__toast {
  position: fixed;
  z-index: 30;
  top: 1.1rem;
  left: 50%;
  max-width: min(44rem, calc(100vw - 2rem));
  margin: 0;
  padding: 0.65rem 1rem;
  border: 1px solid rgb(151 255 211 / 52%);
  background: rgb(5 17 21 / 92%);
  color: var(--arc-lime);
  font-size: 11px;
  letter-spacing: 0.08em;
  pointer-events: none;
  transform: translateX(-50%);
  box-shadow: 0 0.75rem 2rem rgb(0 0 0 / 28%);
}

.arc-toast-enter-active,
.arc-toast-leave-active {
  transition:
    opacity 0.35s ease,
    transform 0.35s ease;
}

.arc-toast-enter-from,
.arc-toast-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(-0.4rem);
}

.arc__main {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.arc__main > .arc__browser {
  flex: 1;
}

.arc__browser {
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding: 0.15rem 0.35rem 5rem 0;
}

.arc__browser.is-expose {
  outline: 1px dashed var(--arc-lime);
  outline-offset: -4px;
}

.arc__expose {
  pointer-events: none;
  position: absolute;
  z-index: 6;
  inset: 0.2rem;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 0.55rem;
  overflow: hidden;
  background:
    radial-gradient(80% 70% at 50% 40%, rgb(12 70 92 / 72%), rgb(6 19 27 / 78%));
  color: var(--arc-lime);
  text-align: center;
}

.arc__expose-kicker {
  margin: 0;
  font-size: 13px;
  letter-spacing: 0.18em;
}

.arc__expose p {
  margin: 0;
  color: rgb(235 244 246 / 62%);
  font-size: 11px;
  letter-spacing: 0.14em;
}

.arc__expose-scan {
  position: absolute;
  left: 0;
  right: 0;
  height: 38%;
  background: linear-gradient(180deg, transparent, rgb(183 245 58 / 16%), transparent);
  animation: expose-scan 1.1s linear infinite;
}

@keyframes expose-scan {
  from {
    top: -40%;
  }
  to {
    top: 100%;
  }
}

.arc__browser.is-busy {
  pointer-events: none;
  opacity: 0.55;
}

.arc__browser::-webkit-scrollbar,
.arc__preview::-webkit-scrollbar {
  width: 8px;
}

.arc__browser::-webkit-scrollbar-thumb,
.arc__preview::-webkit-scrollbar-thumb {
  background: rgb(235 244 246 / 22%);
}

.arc__grid-view {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(12.5rem, 1fr));
  gap: 0.75rem;
}

.arc__append {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 9.4rem;
  border: 1px dashed var(--arc-line);
  background: transparent;
  color: rgb(235 244 246 / 40%);
  font: inherit;
  font-size: 10px;
  letter-spacing: 0.16em;
  cursor: pointer;
}

.arc__append span {
  display: block;
  margin-bottom: 0.45rem;
  font-size: 1.6rem;
  line-height: 1;
  letter-spacing: 0;
}

.arc__append:hover {
  color: var(--arc-lime);
  border-color: var(--arc-lime);
}

.arc__list {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
  letter-spacing: 0.08em;
}

.arc__list thead {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--arc-canvas-2);
}

.arc__list th,
.arc__list td {
  height: 2.5rem;
  padding: 0 0.6rem;
  border-bottom: 1px solid var(--arc-line);
  text-align: left;
}

.arc__list th {
  color: var(--arc-ink-3);
  font-weight: 500;
}

.arc__list tbody tr {
  cursor: default;
}

.arc__list tbody tr:hover td {
  background: var(--arc-hover);
}

.arc__list tr.is-on td,
.arc__list tr.is-drop td {
  background: rgb(183 245 58 / 9%);
  color: var(--arc-lime);
}

.arc__name {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  max-width: 100%;
}

.arc__name .arc-icon {
  color: var(--arc-chem);
}

.arc__name span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.arc__rows {
  display: none;
  margin: 0;
  padding: 0;
  list-style: none;
}

.arc__row {
  display: grid;
  grid-template-columns: 2.75rem minmax(0, 1fr);
  gap: 0.7rem;
  align-items: center;
  padding: 0.55rem 0.25rem;
  border-bottom: 1px solid var(--arc-line);
  cursor: pointer;
}

.arc__row.is-on,
.arc__row.is-drop {
  color: var(--arc-lime);
}

.arc__row-thumb {
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  overflow: hidden;
  border: 1px solid var(--arc-line);
  background: #07151e;
  color: var(--arc-chem);
  font-size: 9px;
  letter-spacing: 0.08em;
}

.arc__row-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.arc__row-thumb em {
  font-style: normal;
}

.arc__row-body {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.arc__row-body strong {
  overflow: hidden;
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.04em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.arc__row-body small {
  color: rgb(235 244 246 / 48%);
  font-size: 10px;
  letter-spacing: 0.06em;
}

.arc__nav-toggle {
  display: none;
}

.arc__nav-mask {
  display: none;
}

.arc__preview {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding: 0.75rem;
  border: 1px solid var(--arc-line);
  border-radius: var(--arc-r-2);
  background: rgb(26 59 78 / 22%);
}

.arc__preview-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  font-size: 10px;
  letter-spacing: 0.16em;
  color: var(--arc-chem);
}

.arc__preview-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  align-items: center;
}

.arc__frame {
  flex: 0 1 auto;
  width: 100%;
  aspect-ratio: 1;
  max-height: min(18rem, 42vh);
  overflow: hidden;
  border: 1px solid var(--arc-line);
  background: #07151e;
}

.arc__frame-void {
  display: grid;
  place-items: center;
  height: 100%;
  font-size: 10px;
  letter-spacing: 0.14em;
  color: var(--arc-chem);
}

.arc__meta {
  display: grid;
  gap: 0.35rem;
  margin: 0;
  font-size: 10px;
  letter-spacing: 0.1em;
}

.arc__meta div {
  display: grid;
  grid-template-columns: 7rem 1fr;
  gap: 0.4rem;
}

.arc__meta dt {
  color: rgb(235 244 246 / 40%);
}

.arc__meta dd {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.arc__menu {
  position: fixed;
  z-index: 20;
  min-width: 12rem;
}

.arc__modal {
  position: fixed;
  inset: 0;
  z-index: 30;
  display: grid;
  place-items: center;
  background: rgb(3 10 14 / 64%);
}

@media (prefers-reduced-motion: reduce) {
  .arc__dialog {
    animation: none;
  }
}

.arc__dialog {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  width: min(28rem, calc(100vw - 2rem));
  box-sizing: border-box;
  padding: 1.1rem;
  border: 1px solid var(--arc-line);
  border-radius: var(--arc-r-3);
  background: var(--arc-surface);
  box-shadow: var(--arc-shadow);
  animation: arc-dialog-in 0.28s var(--arc-ease);
}

@keyframes arc-dialog-in {
  from {
    opacity: 0;
    transform: translateY(0.5rem) scale(0.98);
  }
}

.arc__dialog p {
  margin: 0;
  font-size: 12px;
  color: var(--arc-ink-2);
}

.arc__dialog .arc__dialog-title {
  color: var(--arc-ink);
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.arc__dialog input {
  flex: none;
  min-height: 2.5rem;
}

.arc__dialog-hint {
  margin: 0;
  color: rgb(235 244 246 / 55%);
  font-size: 10px;
  letter-spacing: 0.08em;
  line-height: 1.55;
}

.arc__dialog.is-share {
  width: min(32rem, 92vw);
}

.arc__actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 0.4rem;
}

@media (max-width: 1279px) {
  .arc__grid-view {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 1023px) {
  .arc {
    grid-template-columns: 1fr;
  }

  .arc__nav-toggle {
    position: fixed;
    z-index: 28;
    top: 0.75rem;
    left: 0.75rem;
    display: inline-flex;
    align-items: center;
    padding: 0.4rem 0.55rem;
    border: 1px solid var(--arc-line);
    background: rgb(8 25 35 / 92%);
    color: var(--arc-lime);
    font: inherit;
    font-size: 10px;
    letter-spacing: 0.14em;
    cursor: pointer;
  }

  .arc__nav-mask {
    position: fixed;
    inset: 0;
    z-index: 26;
    display: block;
    background: rgb(6 19 27 / 55%);
  }

  .arc__side {
    position: fixed;
    z-index: 27;
    top: 0;
    left: 0;
    bottom: 0;
    width: min(16.5rem, 86vw);
    transform: translateX(-105%);
    transition: transform 180ms ease;
    background: var(--arc-canvas-2);
    border-right: 1px solid var(--arc-line);
    box-shadow: 0.5rem 0 2rem rgb(0 0 0 / 28%);
  }

  .arc.is-nav-open .arc__side {
    transform: translateX(0);
  }

  .arc__side :deep(.drive-side) {
    height: 100%;
    border-right: 0;
  }

  .arc__body {
    padding: 2.6rem 0.85rem 1rem;
  }

  .arc__workspace {
    grid-template-columns: 1fr;
  }

  .arc__preview.is-sheet {
    position: fixed;
    z-index: 24;
    left: 0.6rem;
    right: 0.6rem;
    bottom: 0.6rem;
    max-height: min(70vh, 28rem);
    border: 1px solid var(--arc-line);
    background: rgb(8 25 35 / 96%);
    box-shadow: 0 -0.75rem 2rem rgb(0 0 0 / 35%);
  }

  .arc__grid-view {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .arc__head {
    align-items: flex-start;
    gap: 0.65rem;
  }

  .arc__head-end {
    align-items: flex-start;
    width: 100%;
  }

  .arc__tools {
    gap: 0.45rem;
    padding: 0.55rem 0;
  }

  .arc__search {
    flex: 1 1 100%;
    min-width: 0;
  }

  .arc__preview.is-sheet {
    z-index: 24;
  }

  .arc__tools-end {
    margin-left: 0;
  }

  .arc__btn-text,
  .arc__bar-label {
    display: none;
  }

  .arc__bar {
    position: fixed;
    bottom: calc(0.75rem + env(safe-area-inset-bottom));
  }

  .arc__modal:has(.pick) {
    align-items: end;
  }

  .arc__list--desk {
    display: none;
  }

  .arc__rows {
    display: block;
  }

  .arc__frame {
    max-height: 11rem;
    aspect-ratio: auto;
    height: 11rem;
  }

  .arc__meta div {
    grid-template-columns: 5.5rem 1fr;
  }
}

@media (max-width: 639px) {
  .arc__grid-view {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .arc__title {
    font-size: clamp(1rem, 5.5vw, 1.35rem);
  }
}
</style>
