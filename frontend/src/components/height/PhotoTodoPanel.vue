<template>
  <section class="pt-panel" data-testid="photo-todo-panel">
    <header class="pt-head">
      <div class="pt-head-text">
        <p class="hr-eyebrow">现场拍照 · 拍照待办</p>
        <h3>测高缺证补拍台（伴查员）</h3>
        <p class="pt-desc">
          生长记录已把本轮缺证结果同步到这里。伴查员输入「未完测高交班号」即可领取 N6 的补证；
          实际收齐的 N6 本株标尺照用于核定 31 或 33。已办过的 N5 不再派单，N7 的照片不能借用。
        </p>
      </div>
      <RouterLink class="btn" data-testid="pt-goto-round" to="/height-round">查看测高轮次 →</RouterLink>
    </header>

    <div v-if="!n6Todo" class="pt-empty" data-testid="pt-empty">
      当前没有 N6 补证待办（可能已办结；可在生长记录页重置本轮场景）。
      <RouterLink class="link" to="/height-round">去测高轮次</RouterLink>
    </div>

    <article
      v-else
      class="pt-todo"
      :data-testid="`pt-todo-${n6Todo.plantCode}`"
      :data-status="n6Todo.status"
    >
      <div class="pt-todo-head">
        <div>
          <h4>{{ n6Todo.title }}</h4>
          <p class="pt-todo-detail">{{ n6Todo.detail }}</p>
        </div>
        <span class="hr-plant-badge" :data-status="n6Todo.status">{{ todoStatusText(n6Todo.status) }}</span>
      </div>

      <div class="pt-grid">
        <div class="pt-field">
          <span>未完测高交班号</span>
          <code class="hr-handover-code" data-testid="pt-handover-code">{{ n6Todo.handoverCode }}</code>
          <button class="link" type="button" data-testid="pt-fill-code" @click="codeInput = n6Todo.handoverCode">
            一键填入交班号
          </button>
        </div>
        <div class="pt-field">
          <span>补证目标株</span>
          <strong>N6</strong>
          <small>标尺照必须归属 N6；N7 照片不可借用</small>
        </div>
        <div class="pt-field pt-adopted-field" data-testid="pt-current-adopted" :data-reading-id="currentAdopted?.id ?? ''">
          <span>此刻实际采用的读数（唯一）</span>
          <strong class="pt-adopted-value">{{ currentAdopted ? `${currentAdopted.valueCm} 厘米` : '—' }}</strong>
          <small v-if="currentAdopted">
            {{ currentAdopted.metricLabel }} · 原经手 {{ currentAdopted.handler }} ·
            {{ n6Todo.status === 'done' ? '已核定' : '补证核定前临时采用' }}
          </small>
        </div>
        <div class="pt-field">
          <span>领取伴查员</span>
          <input v-model="claimant" class="pt-text-input" data-testid="pt-claimant" placeholder="伴查员姓名" />
        </div>
      </div>

      <form v-if="n6Todo.status === 'open'" class="pt-claim-form" @submit.prevent="onClaim">
        <input
          v-model="codeInput"
          class="pt-code-input"
          data-testid="pt-handover-input"
          placeholder="输入未完测高交班号，如 JB-CG-20261202-01"
          autocomplete="off"
        />
        <button class="btn primary" data-testid="pt-claim" type="submit">凭交班号领取 N6 补证</button>
      </form>
      <p v-if="claimError" class="hr-toast error" data-testid="pt-claim-error">{{ claimError }}</p>
      <p v-if="claimOk" class="hr-toast ok" data-testid="pt-claim-ok">{{ claimOk }}</p>

      <div v-if="n6Todo.status !== 'open'" class="pt-shoot">
        <div class="pt-shoot-head">
          <h5>接下补拍 · 收齐 N6 本株标尺照</h5>
          <p>
            领取人：{{ n6Todo.claimant }}。请补拍能看清标尺刻度与株高位置的 N6 标尺照；
            陈禾那张只传了 62% 的 33 复测旧照未传完，不计入有效证据；N7 的完整标尺照不能选用。
          </p>
        </div>

        <template v-if="n6Todo.status !== 'done'">
          <div class="pt-upload-row">
            <label class="btn primary file-label" data-testid="pt-file-label">
              选择 / 拍摄补拍标尺照
              <input
                ref="fileInputRef"
                type="file"
                accept="image/*"
                data-testid="pt-photo-file"
                hidden
                @change="onFileChange"
              />
            </label>
            <button class="btn" data-testid="pt-simulate-photo" type="button" @click="onSimulate">
              模拟补拍一张标尺照
            </button>
            <span class="hr-hint">有现场照片用文件选择；无文件时可用模拟拍摄走通验收流程</span>
          </div>

          <div class="pt-corroborate">
            <span class="pt-corroborate-label">实际收齐的照片用于核定哪一笔来源？</span>
            <div class="pt-choice-row">
              <button
                type="button"
                class="pt-choice"
                :class="{ active: corroborateId === 'R-N6-31' }"
                data-testid="pt-corroborate-31"
                :aria-pressed="corroborateId === 'R-N6-31'"
                @click="corroborateId = 'R-N6-31'"
              >
                核定 31 厘米 · 周野锁屏断点（未确认来源）
              </button>
              <button
                type="button"
                class="pt-choice"
                :class="{ active: corroborateId === 'R-N6-33' }"
                data-testid="pt-corroborate-33"
                :aria-pressed="corroborateId === 'R-N6-33'"
                @click="corroborateId = 'R-N6-33'"
              >
                核定 33 厘米 · 陈禾复测迟到确认
              </button>
            </div>
            <p class="hr-hint">
              不主动选择时，默认核定此刻采用的 {{ currentAdopted?.valueCm ?? 33 }} 厘米；核定后两笔来源仍各自保留原经手记录。
            </p>
          </div>
        </template>

        <div class="pt-attached" data-testid="pt-attached-photos">
          <figure
            v-for="photoId in n6Todo.photoIds"
            :key="photoId"
            class="hr-photo"
            :data-testid="`pt-attached-${photoId}`"
          >
            <img :src="photoById(photoId)?.thumb" :alt="photoById(photoId)?.title ?? photoId" />
            <figcaption>
              <span class="hr-photo-title">{{ photoById(photoId)?.title }}</span>
              <span class="hr-upload hr-upload-ok">补拍完整 · 归属 N6</span>
            </figcaption>
          </figure>
          <span v-if="!n6Todo.photoIds.length" class="hr-no-photo">尚未接下补拍照片</span>
        </div>

        <div v-if="n6Todo.status !== 'done'" class="pt-submit-row">
          <button
            class="btn primary"
            data-testid="pt-complete-adopt"
            type="button"
            :disabled="!n6Todo.photoIds.length"
            @click="onComplete"
          >
            收齐补拍并核定采用（{{ effectiveValue }} 厘米）
          </button>
          <RouterLink class="btn ghost" to="/height-round">回生长记录核对两笔来源</RouterLink>
        </div>
        <p v-if="actionMessage" class="hr-toast" :class="{ error: !actionOk }" data-testid="pt-action-message">
          {{ actionMessage }}
        </p>
      </div>

      <div v-if="n6Todo.status === 'done'" class="pt-done" data-testid="pt-done">
        <h5>✓ N6 补证已核定办结</h5>
        <p>
          本轮 N6 只采用一个数：
          <strong class="pt-final-value" data-testid="pt-final-value">{{ finalAdopted?.valueCm ?? '—' }} 厘米</strong>
          （原经手 {{ finalAdopted?.handler ?? '—' }}）。
        </p>
        <p class="pt-done-detail">
          31 厘米（周野 · 锁屏前未确认断点）与 33 厘米（陈禾 · 迟到复测，含未传完旧照记录）均保留原经手来源与对应照片；
          N5 仍为已确认（45 厘米），N7（54 厘米）与其专属标尺照未被覆盖。
        </p>
        <RouterLink class="btn primary" data-testid="pt-back-round" to="/height-round">
          打开测高轮次查看两笔来源与标尺照
        </RouterLink>
      </div>

      <div class="pt-ledger">
        <h5>本轮标尺照台账（按株归属，跨株不可借用）</h5>
        <div class="hr-photo-strip">
          <figure
            v-for="photo in round.photos"
            :key="photo.id"
            class="hr-photo"
            :data-testid="`pt-ledger-${photo.id}`"
            :data-target="photo.targetPlant"
            :data-upload-state="photo.state"
          >
            <img :src="photo.thumb" :alt="photo.title" />
            <figcaption>
              <span class="pt-photo-target" :class="`target-${photo.targetPlant}`">{{ photo.targetPlant }}</span>
              <span class="hr-photo-title">{{ photo.title }}</span>
              <span v-if="photo.state === 'incomplete'" class="hr-upload hr-upload-bad">
                未传完 {{ Math.round(photo.progress * 100) }}%
              </span>
              <span v-else class="hr-upload hr-upload-ok">完整</span>
              <span v-if="photo.targetPlant === 'N7'" class="pt-lock-note">N7 专属 · 不可借用</span>
            </figcaption>
          </figure>
        </div>
      </div>

      <div class="pt-events">
        <h5>补证交接记录</h5>
        <ul>
          <li v-for="(event, index) in reversedTodoEvents" :key="index">
            <time>{{ formatStamp(event.at) }}</time>
            <span>{{ event.text }}</span>
          </li>
        </ul>
      </div>
    </article>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import {
  addTodoPhoto,
  claimN6Todo,
  completeTodoAdoption,
  roundRef,
  syncPhotoTodos,
} from '@/api/height-service'
import { formatStamp } from '@/domain/clock'
import * as HR from '@/domain/height-round'

onMounted(() => {
  syncPhotoTodos(roundRef.value)
})

const round = roundRef

const n6Todo = computed(() => round.value.todos.find((todo) => todo.plantCode === 'N6') ?? null)
const n6Plant = computed(() => HR.getPlant(round.value, 'N6'))
const currentAdopted = computed(() => HR.adoptedReading(n6Plant.value))
const finalAdopted = computed(() => (n6Todo.value?.status === 'done' ? HR.adoptedReading(n6Plant.value) : null))

const claimant = ref(round.value.companion)
const codeInput = ref('')
const claimError = ref('')
const claimOk = ref('')
const corroborateId = ref<string>('')
const actionMessage = ref('')
const actionOk = ref(true)
const fileInputRef = ref<HTMLInputElement | null>(null)

const effectiveReadingId = computed(() => corroborateId.value || currentAdopted.value?.id || 'R-N6-33')
const effectiveValue = computed(() => HR.getReading(round.value, effectiveReadingId.value)?.valueCm ?? 33)
const reversedTodoEvents = computed(() => (n6Todo.value ? [...n6Todo.value.events].reverse() : []))

function photoById(photoId: string): HR.RulerPhoto | undefined {
  return HR.getPhoto(round.value, photoId)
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

function onClaim() {
  claimError.value = ''
  claimOk.value = ''
  const result = claimN6Todo(codeInput.value, claimant.value)
  if (!result.ok) {
    claimError.value = result.message
    return
  }
  claimOk.value = result.message
  if (!corroborateId.value) {
    corroborateId.value = HR.adoptedReading(n6Plant.value)?.id ?? 'R-N6-33'
  }
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    actionOk.value = false
    actionMessage.value = '请选择图片文件作为 N6 补拍标尺照'
    input.value = ''
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    const todo = n6Todo.value
    if (!todo) return
    const result = addTodoPhoto(todo.id, {
      fileName: file.name,
      dataUrl: String(reader.result),
      markCm: effectiveValue.value,
    })
    actionOk.value = result.ok
    actionMessage.value = result.message
  }
  reader.onerror = () => {
    actionOk.value = false
    actionMessage.value = '照片读取失败，请重新选择'
  }
  reader.readAsDataURL(file)
  input.value = ''
}

function onSimulate() {
  const todo = n6Todo.value
  if (!todo) return
  const result = addTodoPhoto(todo.id, { markCm: effectiveValue.value })
  actionOk.value = result.ok
  actionMessage.value = result.message
}

function onComplete() {
  const todo = n6Todo.value
  if (!todo) return
  const readingId = effectiveReadingId.value
  const result = completeTodoAdoption(todo.id, readingId)
  actionOk.value = result.ok
  actionMessage.value = result.message
  if (result.ok) {
    corroborateId.value = readingId
  }
}
</script>
