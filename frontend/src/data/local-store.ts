import { SEED_ROWS } from './seed'
import type { EntryRow } from './types'

// 本地持久化：数据放在 localStorage 里，刷新、关掉再打开都还在。
const STORAGE_KEY = 'nursery-marker:entries'

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function readStorage(): Record<string, EntryRow[]> {
  const fallback = clone(SEED_ROWS)
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback
  }
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback))
    return fallback
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, EntryRow[]>
    return { ...fallback, ...parsed }
  } catch {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback))
    return fallback
  }
}

let cache: Record<string, EntryRow[]> | null = null

export function allRows(): Record<string, EntryRow[]> {
  if (cache === null) {
    cache = readStorage()
  }
  return cache
}

export function listRows(key: string): EntryRow[] {
  return allRows()[key] ?? []
}

export function saveRows(key: string, rows: EntryRow[]): void {
  const next = { ...allRows(), [key]: rows }
  cache = next
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }
}

export function resetRows(key: string): EntryRow[] {
  const rows = clone(SEED_ROWS[key] ?? [])
  saveRows(key, rows)
  return rows
}

export function storageKey(): string {
  return STORAGE_KEY
}

/**
 * 同一 localStorage 键内的「非表格」状态槽位（测高轮次聚合）。
 * 这样清掉 nursery-marker:entries 一项时，轮次场景也一起回到播种数据。
 */
export const HEIGHT_ROUND_SLOT = '__heightRound__'

/** 重新从 localStorage 读取并刷新内存缓存（跨标签页 storage 事件用）。 */
export function refreshPersistentCache(): Record<string, EntryRow[]> {
  cache = readStorage()
  return cache
}

/** 读取一个状态槽位；不存在时用 fallback 播种并立即落盘。 */
export function readSlot<T>(slot: string, fallback: () => T): T {
  const state = allRows() as unknown as Record<string, unknown>
  const existing = state[slot]
  if (existing && typeof existing === 'object') {
    return existing as T
  }
  const seeded = fallback()
  writeSlot(slot, seeded)
  return seeded
}

/** 写入一个状态槽位，保留同一键下的所有模块表格数据。 */
export function writeSlot<T>(slot: string, value: T): void {
  const next = { ...allRows(), [slot]: value }
  cache = next as Record<string, EntryRow[]>
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }
}
