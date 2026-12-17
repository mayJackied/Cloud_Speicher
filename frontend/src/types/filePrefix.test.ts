import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'

function envValue(file: string): string | undefined {
  const text = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
  return /^VITE_FILE_STORAGE_PREFIX=(.*)$/m.exec(text)?.[1]?.trim()
}

describe('文件存放前缀按构建模式对齐后端', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('线上包用 ./files（8080），开发/测试机用 ../files（8081 与 mock）', () => {
    expect(envValue('.env.production')).toBe('./files')
    expect(envValue('.env.development')).toBe('../files')
  })

  it('配置为 ./files 时拼路径用 ./files，旧 ../files 缓存也归一过来', async () => {
    vi.stubEnv('VITE_FILE_STORAGE_PREFIX', './files')
    vi.resetModules()
    const file = await import('./file')
    expect(file.toServerPath(['8', 'docs'])).toBe('./files/8/docs')
    expect(file.canonicalizeServerPath('../files/8/a.txt')).toBe('./files/8/a.txt')
    expect(file.storagePathSegments('../files/8/a.txt')).toEqual(['8', 'a.txt'])
  })

  it('不认识的值退回 ../files，不会拼出任意路径', async () => {
    vi.stubEnv('VITE_FILE_STORAGE_PREFIX', '/etc')
    vi.resetModules()
    const file = await import('./file')
    expect(file.FILE_STORAGE_PREFIX).toBe('../files')
  })
})
