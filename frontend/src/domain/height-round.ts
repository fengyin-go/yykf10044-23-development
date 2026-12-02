/**
 * 测高轮次领域模型与规则（纯逻辑，不依赖 Vue / localStorage，可独立单测）。
 *
 * 业务约束（来自现场续办场景）：
 * 1. 一轮测高有一个「未完测高交班号」，锁屏 / 放回口袋 / 刷新后凭它续记同轮；
 * 2. 每株在同一时刻只能有一条「采用读数」(plant.adoptedReadingId)；
 * 3. 每一笔读数都保留原经手人来源，未确认断点（N6=31）与迟到确认（N6=33）
 *    互不覆盖，核定后落选的一笔仍作为来源留存；
 * 4. 标尺照按株归属，N7 的照片不能借给 N6；未传完的照片不算有效证据；
 * 5. 已办过的 N5 不再派拍照待办；N5 已确认后，后台中断不能把它打回待测。
 */
import type { ActionResult } from '@/data/types'
import { nowLocal } from './clock'
import { rulerThumbDataUrl } from './ruler-thumb'

export type PhotoUploadState = 'complete' | 'incomplete'
export type PhotoKind = '原标尺照' | '复测标尺照' | '补拍标尺照'

export interface RulerPhoto {
  id: string
  title: string
  /** 照片归属株号；借用校验只认这个字段 */
  targetPlant: string
  /** 对应哪一笔读数（可空） */
  originReadingId?: string
  kind: PhotoKind
  /** 拍摄 / 上传经手人 */
  owner: string
  takenAt: string
  state: PhotoUploadState
  /** 上传进度 0~1；未传完时停在 <1 */
  progress: number
  /** 是否可作为核定证据：完整且归属正确 */
  usable: boolean
  /** 缩略图 / 照片 dataURL */
  thumb: string
  note?: string
}

/**
 * breakpoint-unconfirmed：锁屏前填报、未报未确认的断点（31）
 * late-confirmed：另一人同轮复测确认迟到，照片未传完（33）
 * adopted：核定后本轮唯一采用
 * archived：核定后未采用，但原经手来源继续保留
 */
export type ReadingLifecycle =
  | 'breakpoint-unconfirmed'
  | 'late-confirmed'
  | 'adopted'
  | 'archived'

export interface HeightReading {
  id: string
  plantCode: string
  /** 厘米 */
  valueCm: number
  metricLabel: string
  /** 原经手人姓名（两笔必须各有来源） */
  handler: string
  handlerRole: string
  recordedAt: string
  /** 是否已上报 */
  submitted: boolean
  /** 是否经另一人 / 负责人确认 */
  confirmed: boolean
  lifecycle: ReadingLifecycle
  /** 断点持久化时间（31 这笔） */
  breakpointSavedAt?: string
  photoIds: string[]
  sourceNote: string
}

export type PlantStatus = 'confirmed' | 'breakpoint' | 'reconciled'

export interface PlantMeasure {
  code: string
  name: string
  status: PlantStatus
  /** 当下唯一采用读数；任何时刻至多一个 */
  adoptedReadingId: string | null
  readings: HeightReading[]
  /** 归属本株的全部标尺照（含未传完的） */
  photoIds: string[]
  /** 补拍证据是否收齐 */
  evidenceComplete: boolean
  todoId?: string
  note?: string
}

/** open=待领取；claimed=伴查员已领取/补拍中；collected=照片收齐待核定；done=已核定办结 */
export type TodoStatus = 'open' | 'claimed' | 'collected' | 'done'

export interface TodoEvent {
  at: string
  text: string
}

export interface PhotoTodo {
  id: string
  roundId: string
  /** 未完测高交班号 */
  handoverCode: string
  plantCode: string
  title: string
  detail: string
  status: TodoStatus
  claimant: string | null
  claimedAt: string | null
  /** 补拍收齐的照片 id */
  photoIds: string[]
  /** 收齐照片用于核定哪一笔读数 */
  corroboratesReadingId: string | null
  /** 同步到 photo 模块 EntryRow 后的行 id（由数据层回填） */
  photoRowId?: number
  createdAt: string
  events: TodoEvent[]
}

export interface RoundEvent {
  at: string
  kind: 'round' | 'breakpoint' | 'late' | 'sync' | 'claim' | 'photo' | 'adopt' | 'lock'
  text: string
}

export type RoundStatus = 'active' | 'reconciled'

export interface HeightRound {
  id: string
  handoverCode: string
  name: string
  plotCode: string
  measureDate: string
  /** 本机当班技术员（手机持有人） */
  technician: string
  /** 伴查员 */
  companion: string
  status: RoundStatus
  lockedAt: string | null
  lockCount: number
  plants: PlantMeasure[]
  photos: RulerPhoto[]
  todos: PhotoTodo[]
  events: RoundEvent[]
  updatedAt: string
}

/* ---------------- 选择器 ---------------- */

export function getPlant(round: HeightRound, code: string): PlantMeasure | undefined {
  return round.plants.find((plant) => plant.code === code)
}

export function getReading(round: HeightRound, readingId: string): HeightReading | undefined {
  for (const plant of round.plants) {
    const found = plant.readings.find((reading) => reading.id === readingId)
    if (found) return found
  }
  return undefined
}

export function getPhoto(round: HeightRound, photoId: string): RulerPhoto | undefined {
  return round.photos.find((photo) => photo.id === photoId)
}

export function adoptedReading(plant: PlantMeasure | undefined): HeightReading | null {
  if (!plant || !plant.adoptedReadingId) return null
  return plant.readings.find((reading) => reading.id === plant.adoptedReadingId) ?? null
}

export function photosForPlant(round: HeightRound, plantCode: string): RulerPhoto[] {
  return round.photos.filter((photo) => photo.targetPlant === plantCode)
}

export function todoForPlant(round: HeightRound, plantCode: string): PhotoTodo | undefined {
  return round.todos.find((todo) => todo.plantCode === plantCode)
}

/** 交班号归一化：大写、去空白、统一连字符，方便现场手抄后输入。 */
export function normalizeHandoverCode(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^A-Z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function todoByHandoverCode(round: HeightRound, rawCode: string): PhotoTodo | undefined {
  const code = normalizeHandoverCode(rawCode)
  if (!code) return undefined
  return round.todos.find((todo) => normalizeHandoverCode(todo.handoverCode) === code)
}

/** 照片能否用于某株：必须归属同一株且已完整上传。 */
export function photoUsableFor(photo: RulerPhoto | undefined, plantCode: string): boolean {
  return Boolean(photo && photo.targetPlant === plantCode && photo.state === 'complete' && photo.usable)
}

/**
 * 借用校验（不产生任何写入）。N7 的照片对 N6 永远返回拒绝。
 */
export function tryBorrowPhoto(
  round: HeightRound,
  photoId: string,
  targetPlant: string,
): ActionResult {
  const photo = getPhoto(round, photoId)
  if (!photo) {
    return { ok: false, message: `没有找到编号为 ${photoId} 的标尺照` }
  }
  if (photo.targetPlant !== targetPlant) {
    return {
      ok: false,
      message: `不能借用：${photo.targetPlant} 的标尺照属于 ${photo.targetPlant}（${photo.title}），不得用于 ${targetPlant} 的补证。请用未完测高交班号领取 ${targetPlant} 补证并拍摄本株标尺照。`,
    }
  }
  if (photo.state !== 'complete' || !photo.usable) {
    return { ok: false, message: `这张${targetPlant} 标尺照尚未传完，不能作为核定证据` }
  }
  return { ok: true, message: `${photo.id} 归属 ${targetPlant}，可以用于本株核定` }
}

/** 不变量自检：每株恰有一个采用指针；每笔读数都有原经手人；补证照片不得跨株。 */
export function invariantViolations(round: HeightRound): string[] {
  const issues: string[] = []
  for (const plant of round.plants) {
    const adopted = plant.readings.filter((reading) => reading.id === plant.adoptedReadingId)
    if (adopted.length !== 1) {
      issues.push(`${plant.code} 的采用读数数量为 ${adopted.length}，必须恰好为 1`)
    }
    if (!plant.readings.length) {
      issues.push(`${plant.code} 没有任何测高来源`)
    }
    for (const reading of plant.readings) {
      if (!reading.handler.trim()) issues.push(`${plant.code}/${reading.id} 缺少原经手来源`)
    }
  }
  for (const todo of round.todos) {
    for (const photoId of todo.photoIds) {
      const photo = getPhoto(round, photoId)
      if (!photo) issues.push(`待办 ${todo.id} 引用了不存在的照片 ${photoId}`)
      else if (photo.targetPlant !== todo.plantCode) {
        issues.push(`待办 ${todo.id} 跨株借用了 ${photo.targetPlant} 的照片 ${photoId}`)
      }
    }
  }
  return issues
}

/* ---------------- 事件与内部工具 ---------------- */

function addRoundEvent(round: HeightRound, kind: RoundEvent['kind'], text: string, at = nowLocal()) {
  round.events.push({ at, kind, text })
}

function addTodoEvent(todo: PhotoTodo, text: string, at = nowLocal()) {
  todo.events.push({ at, text })
}

function fail(message: string): ActionResult {
  return { ok: false, message }
}

function ok(message: string): ActionResult {
  return { ok: true, message }
}

/* ---------------- 动作（原地修改 round，由服务层落盘） ---------------- */

/** 技术员从断点续记 N6：保存 31 这类未报读数，持久可辨。 */
export function saveBreakpoint(
  round: HeightRound,
  rawValue: string,
  at: string = nowLocal(),
  handler?: string,
): ActionResult {
  const plant = getPlant(round, 'N6')
  if (!plant) return fail('本轮没有 N6，无法续记断点')
  const value = Number(String(rawValue).trim())
  if (!Number.isFinite(value) || value <= 0 || value >= 500) {
    return fail('请输入 0~500 之间的株高厘米数')
  }
  const reading = plant.readings.find((item) => item.id === 'R-N6-31')
  if (!reading) return fail('N6 的锁屏断点来源 R-N6-31 不存在')
  reading.valueCm = Math.round(value * 10) / 10
  reading.recordedAt = at
  reading.breakpointSavedAt = at
  reading.submitted = false
  reading.confirmed = false
  reading.lifecycle = 'breakpoint-unconfirmed'
  if (handler?.trim()) reading.handler = handler.trim()
  plant.status = 'breakpoint'
  addRoundEvent(
    round,
    'breakpoint',
    `技术员 ${reading.handler} 从断点续记 N6：保存 ${reading.valueCm} 厘米（仍未上报、未确认，锁屏/刷新不丢）`,
    at,
  )
  return ok(`断点已持久保存：N6 = ${reading.valueCm} 厘米（未确认，与迟到确认值分开留存）`)
}

/** 模拟锁屏 / 放回口袋：把当前断点状态标记为已落盘。 */
export function lockRound(round: HeightRound, at: string = nowLocal()): ActionResult {
  round.lockedAt = at
  round.lockCount += 1
  addRoundEvent(
    round,
    'lock',
    `手机锁屏/放回口袋（第 ${round.lockCount} 次）：N6 的 ${
      getReading(round, 'R-N6-31')?.valueCm ?? '—'
    } 厘米断点已落盘，可凭交班号 ${round.handoverCode} 同轮续办`,
    at,
  )
  return ok('已锁屏并保存测高断点，重新进入可从 N6 继续同轮测高')
}

/** 伴查员输入未完测高交班号，领取 N6 的补证待办。 */
export function claimTodo(
  round: HeightRound,
  rawCode: string,
  claimant: string,
  at: string = nowLocal(),
): ActionResult {
  const todo = todoByHandoverCode(round, rawCode)
  if (!todo) {
    return fail(
      `交班号「${rawCode.trim() || '空'}」核对不到本轮可领取的未完测高补证。已办过的 N5 不再派单，N7 证据完整也不补派；请核对页面上的未完测高交班号。`,
    )
  }
  if (todo.plantCode !== 'N6') {
    return fail(`交班号 ${todo.handoverCode} 对应 ${todo.plantCode}，不是 N6 的补证任务`)
  }
  const name = claimant.trim() || round.companion
  if (todo.status === 'done') {
    return fail(`N6 补证已办结并核定，不能重复领取`)
  }
  if (todo.status === 'claimed' || todo.status === 'collected') {
    return ok(`N6 补证已由 ${todo.claimant ?? name} 领取，可直接接下补拍`)
  }
  todo.status = 'claimed'
  todo.claimant = name
  todo.claimedAt = at
  addTodoEvent(todo, `伴查员 ${name} 凭交班号 ${todo.handoverCode} 领取 N6 标尺补证`, at)
  addRoundEvent(round, 'claim', `伴查员 ${name} 凭未完测高交班号 ${todo.handoverCode} 领取 N6 标尺照片补证`, at)
  return ok(`领取成功：N6 标尺补证已由伴查员 ${name} 接下，请补拍本株标尺照`)
}

export interface NewPhotoInput {
  fileName?: string
  dataUrl?: string
  /** 模拟补拍示意图上标注的厘米数 */
  markCm?: number
}

/** 接下补拍：把一张完整标尺照挂到 N6 的补证待办上（绝不挂到别的株）。 */
export function addTodoPhoto(
  round: HeightRound,
  todoId: string,
  input: NewPhotoInput = {},
  at: string = nowLocal(),
): ActionResult & { photoId?: string } {
  const todo = round.todos.find((item) => item.id === todoId)
  if (!todo) return fail('没有找到对应的拍照待办') as ActionResult & { photoId?: string }
  if (todo.status === 'open') {
    return fail('请先输入未完测高交班号领取 N6 补证，再拍摄照片') as ActionResult & { photoId?: string }
  }
  if (todo.status === 'done') {
    return fail('N6 补证已核定办结，不能再追加照片') as ActionResult & { photoId?: string }
  }
  const plant = getPlant(round, todo.plantCode)
  if (!plant) return fail(`待办目标株 ${todo.plantCode} 不存在`) as ActionResult & { photoId?: string }

  const photoId = `PH-${todo.plantCode}-SUP-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  const isFile = Boolean(input.dataUrl)
  const photo: RulerPhoto = {
    id: photoId,
    title: input.fileName
      ? `补拍标尺照·${input.fileName}`
      : `${todo.plantCode} 补拍标尺照（现场模拟）`,
    targetPlant: todo.plantCode,
    kind: '补拍标尺照',
    owner: todo.claimant ?? round.companion,
    takenAt: at,
    state: 'complete',
    progress: 1,
    usable: true,
    thumb:
      input.dataUrl ??
      rulerThumbDataUrl({
        markCm: input.markCm ?? adoptedReading(plant)?.valueCm ?? 33,
        title: `${todo.plantCode} 补拍标尺`,
      }),
    note: isFile ? `现场选择/拍摄文件：${input.fileName ?? 'image'}` : '现场模拟补拍的标尺示意图',
  }
  round.photos.push(photo)
  plant.photoIds.push(photoId)
  todo.photoIds.push(photoId)
  if (todo.status === 'collected') todo.status = 'claimed'
  addTodoEvent(todo, `收到补拍标尺照 ${photo.title}（${photoId}，完整可核）`, at)
  addRoundEvent(round, 'photo', `${todo.plantCode} 补拍标尺照已收齐 1 张，仅归属 ${todo.plantCode}`, at)
  return {
    ok: true,
    message: `已接下补拍：${photo.title} 已归入 ${todo.plantCode} 证据（不会借用 N7 照片）`,
    photoId,
  }
}

/** 把收齐的补拍照片用于核定某一笔读数；先收证、后核定。 */
export function submitEvidence(
  round: HeightRound,
  todoId: string,
  readingId: string,
  at: string = nowLocal(),
): ActionResult {
  const todo = round.todos.find((item) => item.id === todoId)
  if (!todo) return fail('没有找到对应的拍照待办')
  if (todo.photoIds.length === 0) {
    return fail('还没有收齐 N6 补拍标尺照，不能提交核定')
  }
  const reading = getReading(round, readingId)
  if (!reading || reading.plantCode !== todo.plantCode) {
    return fail('核定读数必须属于待办对应的株（N6）')
  }
  todo.status = 'collected'
  todo.corroboratesReadingId = reading.id
  const plant = getPlant(round, todo.plantCode)!
  plant.evidenceComplete = true
  // 实际收齐的补拍标尺照挂到被核定的那笔来源上，刷新后仍能从该来源查到对应照片。
  for (const photoId of todo.photoIds) {
    const photo = getPhoto(round, photoId)
    if (photo && !reading.photoIds.includes(photoId)) {
      reading.photoIds.push(photoId)
      photo.originReadingId = reading.id
    }
  }
  addTodoEvent(todo, `补证收齐：${todo.photoIds.length} 张标尺照用于核定 ${reading.valueCm} 厘米来源（${reading.handler}）`, at)
  addRoundEvent(round, 'sync', `N6 补证证据收齐，可核定 ${reading.valueCm} 厘米（原经手 ${reading.handler}）`, at)
  return ok(`证据已收齐：补拍照片将用于核定 N6 的 ${reading.valueCm} 厘米来源`)
}

/**
 * 核定某株的唯一采用读数。
 * 关键不变量：只改 adoptedReadingId 指针与生命周期标签；两笔来源记录、
 * 原经手人、各自照片全部保留，N5/N7 完全不触碰。
 */
export function adoptReading(
  round: HeightRound,
  plantCode: string,
  readingId: string,
  at: string = nowLocal(),
): ActionResult {
  const plant = getPlant(round, plantCode)
  if (!plant) return fail(`本轮没有 ${plantCode}`)
  const reading = plant.readings.find((item) => item.id === readingId)
  if (!reading) return fail(`${plantCode} 没有这笔读数来源`)
  if (plantCode === 'N6' && !plant.evidenceComplete) {
    return fail('N6 的补拍标尺照尚未收齐，证据未完成前不能核定采用')
  }
  const previous = adoptedReading(plant)
  plant.adoptedReadingId = reading.id
  for (const item of plant.readings) {
    item.lifecycle = item.id === reading.id ? 'adopted' : 'archived'
  }
  plant.status = 'reconciled'
  const todo = todoForPlant(round, plantCode)
  if (todo) {
    todo.status = 'done'
    todo.corroboratesReadingId = reading.id
    addTodoEvent(todo, `核定完成：N6 唯一采用 ${reading.valueCm} 厘米（原经手 ${reading.handler}）`, at)
  }
  addRoundEvent(
    round,
    'adopt',
    `核定 ${plantCode}：本轮唯一采用 ${reading.valueCm} 厘米（原经手 ${reading.handler}）；` +
      (previous && previous.id !== reading.id
        ? `原采用 ${previous.valueCm} 厘米（${previous.handler}）作为来源保留，未覆盖`
        : '该读数维持唯一采用'),
    at,
  )
  if (round.plants.every((item) => item.status === 'confirmed' || item.status === 'reconciled')) {
    round.status = 'reconciled'
  }
  const violations = invariantViolations(round)
  if (violations.length) {
    return fail(`核定后不变量校验失败：${violations.join('；')}`)
  }
  const other = plant.readings.find((item) => item.id !== reading.id)
  return ok(
    `${plantCode} 已核定：只采用 ${reading.valueCm} 厘米（来源：${reading.handler}）；` +
      (other ? `另一笔 ${other.valueCm} 厘米（来源：${other.handler}）与对应记录均保留可查` : ''),
  )
}

/** 拍照台一步完成：提交收齐证据并核定采用某笔读数。 */
export function completeTodoAdoption(
  round: HeightRound,
  todoId: string,
  readingId: string,
  at: string = nowLocal(),
): ActionResult {
  const todo = round.todos.find((item) => item.id === todoId)
  if (!todo) return fail('没有找到对应的拍照待办')
  const evidence = submitEvidence(round, todoId, readingId, at)
  if (!evidence.ok) return evidence
  return adoptReading(round, todo.plantCode, readingId, at)
}

/** 手工把本轮缺证结果再同步一次到现场拍照待办（同步由数据层执行）。 */
export function describeSync(round: HeightRound): string {
  const open = round.todos.filter((todo) => todo.status !== 'done')
  if (!open.length) return '本轮缺证待办均已办结'
  return `已把本轮 ${open.length} 条缺证结果同步到「现场拍照」待办：${open
    .map((todo) => `${todo.plantCode} 补证（交班号 ${todo.handoverCode}）`)
    .join('；')}`
}
