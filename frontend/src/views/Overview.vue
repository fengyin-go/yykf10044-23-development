<template>
  <section class="page">
    <div v-if="hrAlert" class="hr-overview-alert" data-testid="overview-hr-alert" :data-status="hrAlert.status">
      <div class="hr-overview-text">
        <strong>测高续办提醒：{{ hrAlert.plantCode }} 的标尺补证待办{{ hrAlert.status === 'open' ? '待领取' : hrAlert.status === 'done' ? '已办结' : '处理中' }}</strong>
        <span>
          未完测高交班号 <code>{{ hrAlert.handoverCode }}</code>
          ｜N6 两笔来源：31 厘米（周野·未确认断点）与 33 厘米（陈禾·迟到复测，照片未传完），当前唯一采用
          {{ currentAdopted ? `${currentAdopted.valueCm} 厘米` : '—' }}
        </span>
      </div>
      <div class="hr-overview-actions">
        <RouterLink class="btn primary" data-testid="overview-go-photo" to="/photo-evidence">去拍照处理 N6</RouterLink>
        <RouterLink class="btn" data-testid="overview-go-round" to="/height-round">测高续办轮次</RouterLink>
      </div>
    </div>

    <header class="page-head">
      <div>
        <h2>运营概览</h2>
        <p class="page-desc">汇总各业务模块的关键指标，先看总量再看异常。</p>
      </div>
      <div class="page-actions">
        <button class="btn" type="button" @click="refresh">重新统计</button>
      </div>
    </header>
    <div class="stat-row">
      <article v-for="card in cards" :key="card.label" class="stat-card">
        <span class="stat-label">{{ card.label }}</span>
        <strong class="stat-value">{{ card.value }}</strong>
      </article>
    </div>
    <table class="data-table">
      <thead>
        <tr><th>业务模块</th><th>记录总数</th><th>待处理</th><th>异常量</th></tr>
      </thead>
      <tbody>
        <tr v-for="row in moduleRows" :key="row.name">
          <td>{{ row.name }}</td>
          <td>{{ row.created }}</td>
          <td>{{ row.pending }}</td>
          <td>{{ row.abnormal }}</td>
        </tr>
      </tbody>
    </table>
    <footer class="page-foot">
      <span>数据保存在本机浏览器里，换浏览器或清缓存会回到示例数据</span>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { loadOverview } from '@/api/local-service'
import { roundRef } from '@/api/height-service'
import * as HR from '@/domain/height-round'
import type { OverviewResult } from '@/data/types'

const cards = ref<OverviewResult['cards']>([])
const moduleRows = ref<OverviewResult['modules']>([])

const round = roundRef
const hrTodo = computed(() => round.value.todos.find((todo) => todo.plantCode === 'N6') ?? null)
const hrAlert = computed(() =>
  hrTodo.value
    ? {
        plantCode: hrTodo.value.plantCode,
        handoverCode: hrTodo.value.handoverCode,
        status: hrTodo.value.status,
      }
    : null,
)
const currentAdopted = computed(() => HR.adoptedReading(HR.getPlant(round.value, 'N6')))

function refresh() {
  const payload = loadOverview()
  cards.value = payload.cards
  moduleRows.value = payload.modules
}

onMounted(refresh)
</script>
