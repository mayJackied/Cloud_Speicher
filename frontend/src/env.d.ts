/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string
  readonly VITE_DEV_API_TARGET?: string
  /** `./files` 或 `../files`，须与所连后端的 my.val.file.path 一致 */
  readonly VITE_FILE_STORAGE_PREFIX?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
