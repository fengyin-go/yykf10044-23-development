<template>
  <section class="hr-panel" data-testid="height-round-panel">
    <div class="hr-hero">
      <div class="hr-hero-main">
        <p class="hr-eyebrow">生长记录 · 测高途中断点续办</p>
        <h3 class="hr-title">{{ round.name }}</h3>
        <div class="hr-meta">
          <span>轮次号 {{ round.id }}</span>
          <span>样地 {{ round.plotCode }}</span>
          <span>测量日期 {{ round.measureDate }}</span>
          <span>当班技术员 {{ round.technician }}</span>
          <span>伴查员 {{ round.companion }}</span>
        </div>
      </div>
      <div class="hr-handover">
        <span class="hr-handover-label">未完测高交班号（锁屏 / 放回口袋 / 刷新后凭它续同轮）</span>
        <code
          class="hr-handover-code"
          data-testid="hr-handover-code"
          :data-code="round.handoverCode"
        >{{ round.handoverCode }}</code>
        <span class="hr-round-badge" :data-status="round.status" data-testid="hr-round-status">
          {{ round.status === 'reconciled' ? '本轮已办结' : '进行中 · 断点可续' }}
        </span>
      </div>
    </div>

    <div class="hr-breakbar">
      <div class="hr-break-text">
        <strong>测高途中断点</strong>
        <span>手机放回口袋或锁屏后，重新进入可续记同一轮测高；N6 锁屏前填的 31 厘米未报断点已持久保存，仍与迟到的 33 确认值区分显示。</span>
        <span class="hr-lock-state" data-testid="hr-lock-state">
          最近断点落盘：{{ formatStamp(round.lockedAt) }}（第 {{ round.lockCount }} 次）
        </span>
      </div>
      <div class="hr-break-actions">
        <button class="btn primary" data-testid="hr-lock" type="button" @click="onLock">
          锁屏 / 放回口袋并保存断点
        </button>
        <button class="btn" data-testid="hr-sync-photo-todo" type="button" @click="onSync">
          同步缺证到现场拍照待办
        </button>
      </div>
    </div>

    <p v-if="message" class="hr-toast" :class="{ error: !messageOk }" data-testid="hr-message">
      {{ message }}
    </p>

    <div class="hr-plants">
      <article
        v-for="plant in round.plants"
        :key="plant.code"
        class="hr-plant"
        :class="`is-${plant.status}`"
        :data-testid="`hr-plant-${plant.code}`"
        :data-plant-status="plant.status"
      >
        <header class="hr-plant-head">
          <div class="hr-plant-heading">
            <h4>
              {{ plant.code }}
              <span class="hr-plant-name">{{ plant.name }}</span>
            </h4>
            <p class="hr-plant-note">{{ plant.note }}</p>
          </div>
          <span class="hr-plant-badge" :data-status="plant.status">{{ plantStatusText(plant.status) }}</span>
        </header>

        <div
          class="hr-adopted"
          :data-testid="`hr-adopted-${plant.code}`"
          :data-adopted-reading="plant.adoptedReadingId ?? ''"
        >
          <span class="hr-adopted-label">本轮当下唯一采用读数</span>
          <template v-if="adoptedOf(plant)">
            <strong class="hr-adopted-value" :data-testid="`hr-adopted-value-${plant.code}`">
              {{ adoptedOf(plant)?.valueCm }}<small>厘米</small>
            </strong>
            <span class="hr-adopted-src">
              {{ adoptedOf(plant)?.metricLabel }} · 原经手 {{ adoptedOf(plant)?.handler }}
              （{{ adoptedOf(plant)?.handlerRole }}）
            </span>
            <span
              class="hr-adopted-flag"
              :class="{ done: plant.status === 'reconciled' }"
              :data-testid="`hr-adopted-flag-${plant.code}`"
            >
              {{ plant.code === 'N6'
                ? plant.status === 'reconciled'
                  ? '补证核定完成 · 仅此一个采用数'
                  : '临时采用迟到确认值，待补拍证据核定'
                : '已确认采用' }}
            </span>
          </template>
          <span v-else class="hr-adopted-empty">暂无采用读数</span>
        </div>

        <div class="hr-sources">
          <article
            v-for="reading in plant.readings"
            :key="reading.id"
            class="hr-source"
            :class="`lc-${reading.lifecycle}`"
            :data-testid="`hr-reading-${reading.id}`"
            :data-reading-state="reading.lifecycle"
            :data-value="reading.valueCm"
          >
            <div class="hr-source-main">
              <div class="hr-source-value" :data-testid="`hr-value-${reading.id}`">
                <span class="hr-cm">{{ reading.valueCm }}</span><span class="hr-unit">厘米</span>
              </div>
              <div class="hr-source-meta">
                <p class="hr-source-label">{{ reading.metricLabel }}</p>
                <p class="hr-handler" :data-testid="`hr-handler-${reading.id}`">
                  原经手来源：{{ reading.handler }} · {{ reading.handlerRole }}
                </p>
                <p class="hr-time">
                  记录 {{ formatStamp(reading.recordedAt) }}
                  <template v-if="reading.breakpointSavedAt">
                    · 断点保存 {{ formatStamp(reading.breakpointSavedAt) }}
                  </template>
                </p>
                <p class="hr-source-note">{{ reading.sourceNote }}</p>
              </div>
              <div class="hr-source-badges">
                <span class="hr-tag" :class="`tag-lc-${reading.lifecycle}`" :data-testid="`hr-lifecycle-${reading.id}`">
                  {{ lifecycleText(reading.lifecycle) }}
                </span>
                <span class="hr-tag" :class="reading.submitted ? 'tag-ok' : 'tag-warn'">
                  {{ reading.submitted ? '已上报' : '未报' }}
                </span>
                <span class="hr-tag" :class="reading.confirmed ? 'tag-ok' : 'tag-warn'">
                  {{ reading.confirmed ? '已确认' : '未确认' }}
                </span>
                <span v-if="plant.adoptedReadingId === reading.id" class="hr-tag tag-adopt">★ 唯一采用</span>
              </div>
            </div>

            <div class="hr-source-photos">
              <template v-if="readingPhotos(reading).length">
                <figure
                  v-for="photo in readingPhotos(reading)"
                  :key="photo.id"
                  class="hr-photo"
                  :data-testid="`hr-photo-${photo.id}`"
                  :data-upload-state="photo.state"
                >
                  <img :src="photo.thumb" :alt="photo.title" />
                  <figcaption>
                    <span class="hr-photo-title">{{ photo.title }}</span>
                    <span v-if="photo.state === 'incomplete'" class="hr-upload hr-upload-bad">
                      上传未完成 {{ Math.round(photo.progress * 100) }}% · 未传完，不计证据
                    </span>
                    <span v-else class="hr-upload hr-upload-ok">完整 · 可核定</span>
                  </figcaption>
                </figure>
              </template>
              <span v-else class="hr-no-photo" :data-testid="`hr-no-photo-${reading.id}`">
                该笔没有标尺照 —— 本轮真正缺的证据，已同步为 N6 拍照补证待办
              </span>
            </div>

            <div v-if="plant.code === 'N6' && plant.status !== 'reconciled'" class="hr-adopt-row">
              <button
                class="btn primary small"
                type="button"
                :data-testid="`hr-adopt-${reading.valueCm}`"
                :disabled="!plant.evidenceComplete"
                @click="onAdopt(plant.code, reading.id)"
              >
                核定采用 {{ reading.valueCm }} 厘米（{{ reading.handler }} 来源）
              </button>
              <span v-if="!plant.evidenceComplete" class="hr-hint">
                需先在「现场拍照 · 拍照补证」凭交班号领取并收齐补拍照片
              </span>
            </div>
          </article>
        </div>

        <div class="hr-plant-photos">
          <div v-if="plant.code === 'N6'" class="hr-borrow">
            <button class="btn ghost small" data-testid="hr-borrow-n7" type="button" @click="onBorrowN7">
              尝试借用 N7 的标尺照补 N6
            </button>
            <span class="hr-hint">规则：N7 照片归 N7，不能借用；N6 只能使用本株补拍的标尺照（见上方 N6 各来源对应照片）</span>
            <p
              v-if="borrowMessage"
              class="hr-borrow-result"
              :class="{ error: !borrowOk }"
              data-testid="hr-borrow-result"
            >
              {{ borrowMessage }}
            </p>
          </div>
          <p v-if="plant.code === 'N7'" class="hr-exclusive-note" data-testid="hr-n7-exclusive">
            N7 标尺照（见上方 R-N7-1 来源照片）为 N7 专属证据；核定 N6 时不会被调用、引用或覆盖。
          </p>
          <p v-if="plant.code === 'N5'" class="hr-exclusive-note" data-testid="hr-n5-done">
            N5 已确认办结、标尺照收齐（见上方 R-N5-1 来源照片），不再派拍照待办；后台中断 / 刷新后仍保持已确认，不会恢复成待测。
          </p>
        </div>
      </article>
    </div>

    <div class="hr-resume">
      <h4>现场续记 N6（途中断点）</h4>
      <p>
        重开后从断点继续同轮测高：输入框已回填锁屏前持久保存的未确认值 31 厘米。保存只会更新这笔
        「周野 · 未确认」断点来源，不会覆盖陈禾迟到的 33 厘米确认。
      </p>
      <form class="hr-resume-form" @submit.prevent="onSaveBreakpoint">
        <label class="hr-resume-input">
          <span>N6 株高（厘米）</span>
          <input v-model="resumeValue" data-testid="hr-resume-value" inputmode="decimal" placeholder="例如 31" />
        </label>
        <button class="btn primary" data-testid="hr-resume-save" type="submit">保存断点并续记</button>
        <RouterLink class="btn" data-testid="hr-go-photo-todo" to="/photo-evidence">
          去现场拍照处理 N6 补证
        </RouterLink>
      </form>
    </div>

    <div v-if="n6Reconciled" class="hr-final-banner" data-testid="hr-final-N6" :data-adopted-value="finalN6?.valueCm ?? ''">
      <strong>N6 核定完成：本轮只采用 {{ finalN6?.valueCm }} 厘米</strong>
      <span>
        31 厘米（周野锁屏断点）与 33 厘米（陈禾迟到复测）均保留原经手来源与对应照片记录；
        N5 保持已确认（45 厘米），N7（54 厘米及其标尺照）不受覆盖。
      </span>
    </div>

    <div class="hr-bottom-grid">
      <div class="hr-todo-card">
        <h4>生长记录 → 现场拍照待办</h4>
        <div
          v-for="todo in round.todos"
          :key="todo.id"
          class="hr-todo-line"
          :data-testid="`hr-todo-${todo.plantCode}`"
          :data-status="todo.status"
        >
          <p>
            <strong>{{ todo.title }}</strong> · 未完测高交班号 {{ todo.handoverCode }}
          </p>
          <p class="hr-todo-status">
            状态：{{ todoStatusText(todo.status) }}
            <template v-if="todo.claimant"> · 领取人 {{ todo.claimant }}</template>
            · 已收补拍 {{ todo.photoIds.length }} 张
          </p>
          <RouterLink class="link" :data-testid="`hr-todo-link-${todo.plantCode}`" to="/photo-evidence">
            前往拍照台领取 / 补拍 / 核定 →
          </RouterLink>
        </div>
        <button class="btn ghost small" data-testid="hr-reset" type="button" @click="onReset">
          {{ resetArmed ? '再点一次确认重置本轮场景' : '重置本轮场景（回到 N5 / N6 / N7 播种态）' }}
        </button>
      </div>

      <div class="hr-timeline">
        <h4>本轮断点与交接时间线</h4>
        <ul data-testid="hr-events">
          <li v-for="(event, index) in reversedEvents" :key="index" :data-kind="event.kind">
            <time>{{ formatStamp(event.at) }}</time>
            <span>{{ event.text }}</span>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import {
  adoptPlantReading,
  lockHeightRound,
  resetHeightScenario,
  resyncPhotoTodos,
  roundRef,
  saveN6Breakpoint,
  syncPhotoTodos,
  checkBorrowN7ForN6,
} from '@/api/height-service'
import { formatStamp } from '@/domain/clock'
import * as HR from '@/domain/height-round'

onMounted(() => {
  // 面板挂载时确保缺证待办仍同步在现场拍照模块清单里。
  syncPhotoTodos(roundRef.value)
})

const round = roundRef

const breakpoint31 = HR.getReading(round.value, 'R-N6-31')
const resumeValue = ref(String(breakpoint31?.valueCm ?? 31))

const message = ref('')
const messageOk = ref(true)
let messageTimer: ReturnType<typeof setTimeout> | undefined

const borrowMessage = ref('')
const borrowOk = ref(false)
const resetArmed = ref(false)
let resetTimer: ReturnType<typeof setTimeout> | undefined

const reversedEvents = computed(() => [...round.value.events].reverse())

const n6Plant = computed(() => HR.getPlant(round.value, 'N6'))
const n6Reconciled = computed(() => n6Plant.value?.status === 'reconciled')
const finalN6 = computed(() => HR.adoptedReading(n6Plant.value))

function flash(result: { ok: boolean; message: string }) {
  message.value = result.message
  messageOk.value = result.ok
  if (messageTimer) clearTimeout(messageTimer)
  messageTimer = setTimeout(() => {
    message.value = ''
  }, 7000)
}

function adoptedOf(plant: HR.PlantMeasure): HR.HeightReading | null {
  return HR.adoptedReading(plant)
}

function readingPhotos(reading: HR.HeightReading): HR.RulerPhoto[] {
  return reading.photoIds
    .map((id) => HR.getPhoto(round.value, id))
    .filter((photo): photo is HR.RulerPhoto => Boolean(photo))
}

function lifecycleText(lifecycle: HR.ReadingLifecycle): string {
  const map: Record<HR.ReadingLifecycle, string> = {
    'breakpoint-unconfirmed': '未确认 · 锁屏断点留存',
    'late-confirmed': '复测确认 · 迟到到达',
    adopted: '已核定 · 唯一采用',
    archived: '来源保留 · 未采用',
  }
  return map[lifecycle]
}

function plantStatusText(status: HR.PlantStatus): string {
  const map: Record<HR.PlantStatus, string> = {
    confirmed: '已确认办结',
    breakpoint: '断点续办 · 缺证',
    reconciled: '已核定唯一采用',
  }
  return map[status]
}

function todoStatusText(status: HR.TodoStatus): string {
  const map: Record<HR.TodoStatus, string> = {
    open: '待领取（凭交班号）',
    claimed: '已领取 · 补拍中',
    collected: '照片收齐 · 待核定',
    done: '已核定办结',
  }
  return map[status]
}

function onLock() {
  flash(lockHeightRound())
}

function onSync() {
  flash(resyncPhotoTodos())
}

function onSaveBreakpoint() {
  flash(saveN6Breakpoint(resumeValue.value))
}

function onAdopt(plantCode: string, readingId: string) {
  flash(adoptPlantReading(plantCode, readingId))
}

function onBorrowN7() {
  const result = checkBorrowN7ForN6()
  borrowMessage.value = result.message
  borrowOk.value = result.ok
}

function onReset() {
  if (!resetArmed.value) {
    resetArmed.value = true
    if (resetTimer) clearTimeout(resetTimer)
    resetTimer = setTimeout(() => {
      resetArmed.value = false
    }, 5000)
    return
  }
  resetHeightScenario()
  resetArmed.value = false
  resumeValue.value = '31'
  borrowMessage.value = ''
  flash({ ok: true, message: '本轮场景已重置：N5 已确认、N6 的 31 断点与 33 迟到复测、N7 专属照片均回到初始状态' })
}
</script>
