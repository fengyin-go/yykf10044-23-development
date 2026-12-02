import type { HeightRound } from '@/domain/height-round'
import { rulerThumbDataUrl } from '@/domain/ruler-thumb'

/**
 * 现场续办场景的首次播种数据（2026-12-02 上午）：
 * - 同轮测高含 N5 / N6 / N7，共用未完测高交班号 JB-CG-20261202-01；
 * - N5 已确认、标尺照齐，已办过 → 不再派拍照待办，后台中断也不打回待测；
 * - N7 已确认且有本株完整标尺照（不能借给 N6）；
 * - N6：技术员周野锁屏前填 31cm 未报，断点持久保存（未确认）；
 *   伴查员陈禾另一页迟到补报 N6 复测 33cm，标尺照上传停在 62% 未传完；
 * - 重开当下 N6 唯一采用指针指向迟到的 33（待补证核定），31 仍可区分、可查来源；
 * - 缺证结果已生成一条 N6 标尺补证拍照待办，等伴查员凭交班号领取。
 */
export function buildScenarioRound(): HeightRound {
  const handoverCode = 'JB-CG-20261202-01'

  const photoN5 = {
    id: 'PH-N5-RULER',
    title: 'N5 标尺照·初测',
    targetPlant: 'N5',
    originReadingId: 'R-N5-1',
    kind: '原标尺照' as const,
    owner: '周野',
    takenAt: '2026-12-02T09:06:00',
    state: 'complete' as const,
    progress: 1,
    usable: true,
    thumb: rulerThumbDataUrl({ markCm: 45, title: 'N5 标尺（周野拍摄）' }),
    note: '标尺读数 45 厘米，与 N5 已确认值一致，证据完整',
  }

  const photoN7 = {
    id: 'PH-N7-RULER',
    title: 'N7 标尺照·初测',
    targetPlant: 'N7',
    originReadingId: 'R-N7-1',
    kind: '原标尺照' as const,
    owner: '周野',
    takenAt: '2026-12-02T09:22:00',
    state: 'complete' as const,
    progress: 1,
    usable: true,
    thumb: rulerThumbDataUrl({ markCm: 54, title: 'N7 标尺（周野拍摄）' }),
    note: 'N7 专属标尺照，读数 54 厘米；任何情况下不得借用于 N6',
  }

  const photoN6Late = {
    id: 'PH-N6-33-UP',
    title: 'N6 复测标尺照·上传未完成',
    targetPlant: 'N6',
    originReadingId: 'R-N6-33',
    kind: '复测标尺照' as const,
    owner: '陈禾',
    takenAt: '2026-12-02T09:48:00',
    state: 'incomplete' as const,
    progress: 0.62,
    usable: false,
    thumb: rulerThumbDataUrl({ markCm: 33, title: 'N6 复测标尺（陈禾）', muted: true }),
    note: '另一页上传中断，停在 62%，后来没有传完；不能算作已收齐证据',
  }

  return {
    id: 'HR-CG-20261202-01',
    handoverCode,
    name: '2026-12-02 东坡样地 测高第 1 轮',
    plotCode: 'PLOT-0003（东坡 3 号样地）',
    measureDate: '2026-12-02',
    technician: '周野',
    companion: '陈禾',
    status: 'active',
    lockedAt: '2026-12-02T09:41:00',
    lockCount: 1,
    plants: [
      {
        code: 'N5',
        name: '苗木标记 N5',
        status: 'confirmed',
        adoptedReadingId: 'R-N5-1',
        readings: [
          {
            id: 'R-N5-1',
            plantCode: 'N5',
            valueCm: 45,
            metricLabel: '本轮初测',
            handler: '周野',
            handlerRole: '当班技术员',
            recordedAt: '2026-12-02T09:05:00',
            submitted: true,
            confirmed: true,
            lifecycle: 'adopted',
            photoIds: ['PH-N5-RULER'],
            sourceNote: 'N5 本轮已确认，标尺照收齐；后台中断后仍保持已确认，不恢复成待测',
          },
        ],
        photoIds: ['PH-N5-RULER'],
        evidenceComplete: true,
        note: '已办过，不再派拍照待办',
      },
      {
        code: 'N6',
        name: '苗木标记 N6',
        status: 'breakpoint',
        // 重开当下唯一采用指针：迟到的同轮复测确认 33（证据待补）；
        // 31 是独立持久化的未确认断点来源。
        adoptedReadingId: 'R-N6-33',
        readings: [
          {
            id: 'R-N6-31',
            plantCode: 'N6',
            valueCm: 31,
            metricLabel: '锁屏前现场填报（断点）',
            handler: '周野',
            handlerRole: '当班技术员（手机持有人）',
            recordedAt: '2026-12-02T09:40:00',
            submitted: false,
            confirmed: false,
            lifecycle: 'breakpoint-unconfirmed',
            breakpointSavedAt: '2026-12-02T09:41:00',
            photoIds: [],
            sourceNote: '手机锁屏前填入 31 厘米，尚未上报；断点随本机持久保存，重开后仍显示为未确认',
          },
          {
            id: 'R-N6-33',
            plantCode: 'N6',
            valueCm: 33,
            metricLabel: '另一人同轮复测（迟到确认）',
            handler: '陈禾',
            handlerRole: '伴查员（另一页面补报）',
            recordedAt: '2026-12-02T09:47:00',
            submitted: true,
            confirmed: true,
            lifecycle: 'late-confirmed',
            photoIds: ['PH-N6-33-UP'],
            sourceNote: '重开时迟到到达：N6 复测 33 厘米；所附标尺照上传至 62% 后未传完，需补证核定',
          },
        ],
        photoIds: ['PH-N6-33-UP'],
        evidenceComplete: false,
        todoId: 'TODO-N6-RULER',
        note: '两笔来源并存，当下只采用指针指向的一笔；补拍标尺照收齐后核定 31 或 33',
      },
      {
        code: 'N7',
        name: '苗木标记 N7',
        status: 'confirmed',
        adoptedReadingId: 'R-N7-1',
        readings: [
          {
            id: 'R-N7-1',
            plantCode: 'N7',
            valueCm: 54,
            metricLabel: '本轮初测',
            handler: '周野',
            handlerRole: '当班技术员',
            recordedAt: '2026-12-02T09:20:00',
            submitted: true,
            confirmed: true,
            lifecycle: 'adopted',
            photoIds: ['PH-N7-RULER'],
            sourceNote: 'N7 已确认，本株标尺照完整；该照片不能被 N6 借用',
          },
        ],
        photoIds: ['PH-N7-RULER'],
        evidenceComplete: true,
        note: '证据完整，不派待办；核定 N6 时 N7 不受覆盖',
      },
    ],
    photos: [photoN5, photoN6Late, photoN7],
    todos: [
      {
        id: 'TODO-N6-RULER',
        roundId: 'HR-CG-20261202-01',
        handoverCode,
        plantCode: 'N6',
        title: 'N6 标尺照片补证',
        detail:
          'N6 本轮缺有效标尺照：周野锁屏前断点填报 31 厘米（未报、无照片）；陈禾迟到复测 33 厘米所附标尺照只传到 62%、未传完。请伴查员凭未完测高交班号领取本任务，补拍 N6 本株标尺照，实际收齐的照片用于核定 31 或 33。',
        status: 'open',
        claimant: null,
        claimedAt: null,
        photoIds: [],
        corroboratesReadingId: null,
        createdAt: '2026-12-02T09:53:00',
        events: [
          {
            at: '2026-12-02T09:53:00',
            text: `生长记录把本轮缺证结果同步到现场拍照待办，生成 N6 补证任务，交班号 ${handoverCode}（N5 已办过，不派单）`,
          },
        ],
      },
    ],
    events: [
      { at: '2026-12-02T08:30:00', kind: 'round', text: `测高第 1 轮开始，发放未完测高交班号 ${handoverCode}` },
      { at: '2026-12-02T09:05:00', kind: 'adopt', text: 'N5 测量 45 厘米并确认，标尺照 PH-N5-RULER 收齐（已办过）' },
      { at: '2026-12-02T09:20:00', kind: 'adopt', text: 'N7 测量 54 厘米并确认，本株标尺照 PH-N7-RULER 收齐' },
      { at: '2026-12-02T09:40:00', kind: 'breakpoint', text: '周野在 N6 录入 31 厘米，尚未上报' },
      { at: '2026-12-02T09:41:00', kind: 'lock', text: '手机锁屏/放回口袋：N6=31 厘米断点持久保存，可凭交班号续办' },
      { at: '2026-12-02T09:47:00', kind: 'late', text: '陈禾在另一页面补报 N6 复测 33 厘米（同轮确认迟到）' },
      { at: '2026-12-02T09:48:00', kind: 'photo', text: 'N6 复测标尺照 PH-N6-33-UP 上传至 62% 后中断，未传完' },
      { at: '2026-12-02T09:52:00', kind: 'late', text: '重新进入同轮：迟到的 33 厘米确认到达；未确认的 31 断点仍在，两笔可区分' },
      { at: '2026-12-02T09:53:00', kind: 'sync', text: `缺证结果同步到现场拍照待办：N6 标尺补证，凭交班号 ${handoverCode} 领取` },
    ],
    updatedAt: '2026-12-02T09:53:00',
  }
}
