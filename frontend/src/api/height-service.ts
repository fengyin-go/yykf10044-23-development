/**
 * 测高轮次本地服务：
 * - 持有响应式轮次单例（面板直接渲染）；
 * - 所有动作走 domain/height-round 纯规则，统一落盘；
 * - 每次提交把 N6 缺证待办 upsert 进 photo 模块的 EntryRow 清单，
 *   实现「生长记录 → 现场拍照待办」同步，并通知工作台刷新。
 */
import { ref } from 'vue'

import {
  HEIGHT_ROUND_SLOT,
  listRows,
  readSlot,
  refreshPersistentCache,
  saveRows,
  storageKey,
  writeSlot,
} from '@/data/local-store'
import { buildScenarioRound } from '@/data/height-seed'
import type { EntryRow, ActionResult } from '@/data/types'
import * as HR from '@/domain/height-round'
import type { HeightRound, TodoStatus } from '@/domain/height-round'
import { nowLocal } from '@/domain/clock'

function loadInitialRound(): HeightRound {
  if (typeof window === 'undefined') return buildScenarioRound()
  return readSlot<HeightRound>(HEIGHT_ROUND_SLOT, buildScenarioRound)
}

/** 全局唯一的轮次状态；两个面板与概览共用。 */
export const roundRef = ref<HeightRound>(loadInitialRound())

const TODO_ROW_STATUS: Record<TodoStatus, string> = {
  open: '草稿',
  claimed: '待确认',
  collected: '待确认',
  done: '已确认',
}

function todoRowCode(todo: HR.PhotoTodo): string {
  return `HG-TODO-${todo.handoverCode}-${todo.plantCode}`
}

/**
 * 把轮次里的拍照待办同步成 photo 模块表格行（稳定登记编号做 upsert）。
 * N5 没有 todo，因此永远不会被派单；只有 N6 一条。
 */
export function syncPhotoTodos(round: HeightRound = roundRef.value): void {
  const rows = listRows('photo').map((row) => ({ ...row }))
  let changed = false

  for (const todo of round.todos) {
    const code = todoRowCode(todo)
    const plant = HR.getPlant(round, todo.plantCode)
    const adopted = HR.adoptedReading(plant)
    const rowStatus = TODO_ROW_STATUS[todo.status]
    const existingIndex = rows.findIndex((row) => String(row['登记编号'] ?? '') === code)

    const entry: EntryRow = {
      id: todo.photoRowId ?? (existingIndex >= 0 ? Number(rows[existingIndex].id) : 0),
      status: rowStatus,
      pending: rowStatus !== '已确认',
      abnormal: false,
      拍摄日期: round.measureDate,
      拍摄对象: `${todo.plantCode} 标尺照片补证`,
      照片描述: todo.detail,
      存储位置: `现场拍照待办/测高续办/${round.handoverCode}/${todo.plantCode}`,
      登记编号: code,
      负责人: todo.claimant ?? round.companion,
      附注:
        `生长记录测高缺证同步｜未完测高交班号 ${round.handoverCode}｜株号 ${todo.plantCode}` +
        `｜待办状态 ${todo.status}｜此刻唯一采用 ${adopted ? `${adopted.valueCm} 厘米（${adopted.handler}）` : '未定'}`,
    }

    if (existingIndex >= 0) {
      entry.id = Number(rows[existingIndex].id)
      todo.photoRowId = entry.id
      rows[existingIndex] = { ...rows[existingIndex], ...entry }
    } else {
      entry.id = Math.max(0, ...rows.map((row) => Number(row.id) || 0)) + 1
      todo.photoRowId = entry.id
      rows.push(entry)
    }
    changed = true
  }

  if (changed) {
    saveRows('photo', rows)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('nursery:photo-rows-changed'))
    }
  }
}

function persistRound(round: HeightRound): ActionResult {
  round.updatedAt = nowLocal()
  try {
    // 先同步拍照模块行（会刷新 entries 缓存），再把轮次槽位写回同一键。
    syncPhotoTodos(round)
    writeSlot(HEIGHT_ROUND_SLOT, round)
    const violations = HR.invariantViolations(round)
    if (violations.length) {
      return { ok: false, message: `保存被不变量拦截：${violations.join('；')}` }
    }
    return { ok: true, message: '已保存' }
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? `本机持久化失败：${error.message}` : '本机持久化失败',
    }
  }
}

/** 执行一个会修改轮次的领域动作；成功才统一落盘与同步。 */
function commit<T extends ActionResult>(mutate: (round: HeightRound) => T): T {
  const result = mutate(roundRef.value)
  if (!result.ok) return result
  const saved = persistRound(roundRef.value)
  if (!saved.ok) return { ...result, ok: false, message: saved.message } as T
  return result
}

let syncListenerBound = false

/* ---------------- 对外动作 ---------------- */

export function bootstrapHeightRound(): void {
  syncPhotoTodos(roundRef.value)
  if (typeof window !== 'undefined' && !syncListenerBound) {
    syncListenerBound = true
    window.addEventListener('storage', (event) => {
      if (event.key !== storageKey()) return
      refreshPersistentCache()
      roundRef.value = readSlot<HeightRound>(HEIGHT_ROUND_SLOT, buildScenarioRound)
      syncPhotoTodos(roundRef.value)
    })
  }
}

export function saveN6Breakpoint(value: string): ActionResult {
  return commit((round) => HR.saveBreakpoint(round, value))
}

export function lockHeightRound(): ActionResult {
  return commit((round) => HR.lockRound(round))
}

export function claimN6Todo(rawCode: string, claimant: string): ActionResult {
  return commit((round) => HR.claimTodo(round, rawCode, claimant))
}

export function addTodoPhoto(
  todoId: string,
  input: HR.NewPhotoInput = {},
): ActionResult & { photoId?: string } {
  const outcome = commit((round) => HR.addTodoPhoto(round, todoId, input))
  return outcome
}

export function submitTodoEvidence(todoId: string, readingId: string): ActionResult {
  return commit((round) => HR.submitEvidence(round, todoId, readingId))
}

export function adoptPlantReading(plantCode: string, readingId: string): ActionResult {
  return commit((round) => HR.adoptReading(round, plantCode, readingId))
}

export function completeTodoAdoption(todoId: string, readingId: string): ActionResult {
  return commit((round) => HR.completeTodoAdoption(round, todoId, readingId))
}

/** 只读的借用拦截（不写状态），供界面演示「N7 照片不可借用」。 */
export function checkBorrowN7ForN6(): ActionResult {
  return HR.tryBorrowPhoto(roundRef.value, 'PH-N7-RULER', 'N6')
}

/** 手工触发一次缺证 → 拍照待办同步。 */
export function resyncPhotoTodos(): ActionResult {
  try {
    syncPhotoTodos(roundRef.value)
    writeSlot(HEIGHT_ROUND_SLOT, roundRef.value)
    return { ok: true, message: HR.describeSync(roundRef.value) }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : '同步失败' }
  }
}

/** 回到播种场景（验收/演示反复跑流程用）。 */
export function resetHeightScenario(): HeightRound {
  const fresh = buildScenarioRound()
  roundRef.value = fresh
  syncPhotoTodos(fresh)
  writeSlot(HEIGHT_ROUND_SLOT, fresh)
  return fresh
}

export { HR }
