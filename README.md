# 苗木标记本

育苗技术员在田间离线标记苗木生长、虫害观测和土壤样本，回到网络后核对本机留存记录。

界面使用 Vue 3 + Vite + TypeScript。业务数据由
`frontend/src/data/` 下的本地数据层提供：首次打开用示例数据播种，之后的登记、筛选与状态流转
结果都持久化在浏览器 `localStorage` 里，刷新或重开浏览器都还在。dev server 已关掉自动打开页面，
启动后按终端打印的地址手工打开。

## 目录结构

```text
.
├── frontend/                 Vue 3 + Vite + TypeScript 前端（唯一运行单元）
│   ├── src/views/WorkbenchView.vue|tsx  全部模块共享工作台
│   ├── src/domain/           每个模块独立数据计算与状态逻辑
│   ├── src/api/local-service.ts   本地数据服务：列表、筛选、动作流转、导出
│   ├── src/data/             模块元数据 / 示例数据 / localStorage 持久化
│   └── vite.config.ts        dev server 配置（open: false，无 /api 代理）
├── .gitignore
└── docker-compose.yml
```

## 启动

```bash
cd frontend
npm ci
npm run dev
```

前端默认监听 `http://127.0.0.1:5173/`，dev server 不会自动打开浏览器，需要自己访问。

生产构建：

```bash
cd frontend
npm run build
```

## 业务模块

| 模块 | 目录 | 业务对象 | 主要字段 |
| --- | --- | --- | --- |
| 样地登记 | `plot` | 样地 | 样地编号、地理位置、面积亩数 |
| 苗木标记 | `seedling` | 苗木 | 苗木编号、树种名称、种植日期 |
| 生长记录 | `growth` | 生长记录 | 记录日期、株高变化、胸径变化 |
| 虫害观测 | `pest` | 虫害观测 | 观测日期、虫害种类、危害等级 |
| 土壤样本 | `soil` | 土壤样本 | 采样日期、采样深度、酸碱度pH |
| 现场拍照 | `photo` | 现场拍照 | 拍摄日期、拍摄对象、照片描述 |
| 浇水日志 | `water` | 浇水日志 | 浇水日期、浇水量升、浇水方式 |
| 施肥记录 | `fertilizer` | 施肥记录 | 施肥日期、肥料种类、施用量克 |
| 移栽记录 | `transplant` | 移栽记录 | 移栽日期、移出样地、移入样地 |
| 死亡报告 | `death` | 死亡报告 | 死亡日期、死亡原因、处置方式 |
| 树种目录 | `species` | 树种 | 树种名称、科属分类、适宜土壤 |
| 供苗记录 | `supplier` | 供苗记录 | 供应商名称、供苗批次、供苗数量 |
| 苗圃分区 | `zone` | 苗圃分区 | 分区编号、分区面积、灌溉方式 |
| 气候记录 | `climate` | 气候记录 | 记录日期、最高温度、最低温度 |
| 修剪记录 | `pruning` | 修剪记录 | 修剪日期、修剪类型、修剪强度 |
| 支撑桩 | `stake` | 支撑桩 | 桩体编号、安装日期、桩体材质 |
| 覆根记录 | `mulch` | 覆根记录 | 覆根日期、覆盖材料、覆盖厚度 |
| 根系检查 | `root` | 根系检查 | 检查日期、根系深度、须根密度 |
| 冠幅测量 | `canopy` | 冠幅测量 | 测量日期、东西冠幅、南北冠幅 |
| 采种记录 | `seed` | 采种记录 | 采集日期、母树编号、种子数量 |

## 测高途中断点与交班号补证（生长记录 × 现场拍照）

生长记录内置一条完整的「同轮测高续办」场景（首次打开自动播种 N5 / N6 / N7 一轮数据）：

- **途中断点续记**：测高轮次带「未完测高交班号」`JB-CG-20261202-01`。技术员锁屏 / 放回口袋 / 刷新后，N6 锁屏前填报的 **31 厘米（周野，未报未确认）** 作为断点持久保留，重开后仍与迟到的 **33 厘米（陈禾，同轮复测确认，标尺照上传停在 62% 未传完）** 明确区分。
- **单一采用读数**：每株任一时刻只有一个采用指针（`PlantMeasure.adoptedReadingId`）。重开当下 N6 临时采用迟到的 33；补证核定后可改采 31 或 33，落选一笔与原经手人、对应照片全部保留为来源。
- **交班号领取补证**：生长记录把 N6 缺证结果同步成「现场拍照」模块的待办行（稳定登记编号 `HG-TODO-<交班号>-N6`）。伴查员在 `/photo-evidence`（或「现场拍照」页顶部补证台）输入交班号领取 N6 补证，可选择本地图片（`FileReader` 持久化 dataURL）或模拟补拍标尺照。
- **证据核定与归属规则**：收齐的 N6 本株标尺照用于核定 31 / 33；N7 的完整标尺照归属 N7，界面与领域规则都禁止跨株借用（`tryBorrowPhoto` / `invariantViolations` 强制校验）；N5 已确认办结、证据齐全，不生成拍照待办，后台中断 / 刷新也不会回到待测。
- **入口与路由**：侧边栏「生长记录」(`/growth`) 顶部为测高续办面板，「测高续办」(`/height-round`) 是整页轮次工作台；「现场拍照」(`/photo`) 顶部为补证台，「拍照补证」(`/photo-evidence`) 是伴查员整页工位；运营概览 `/` 顶部有 N6 缺证提醒。面板内「重置本轮场景」可回到播种态。
- **持久化**：轮次聚合保存在 `nursery-marker:entries` 同一个 localStorage 键的 `__heightRound__` 槽位（清掉该键即回到播种数据）；拍照待办同时 upsert 到 `photo` 模块表格行，跨标签页通过 `storage` 事件同步。
- **代码位置**：纯规则在 `frontend/src/domain/height-round.ts`（类型、选择器、领取 / 补拍 / 核定 / 借用拦截 / 不变量），场景播种在 `frontend/src/data/height-seed.ts`，响应式单例与照片行同步在 `frontend/src/api/height-service.ts`，界面在 `frontend/src/components/height/`。

## 约定

- 所有模块共享 `frontend/src/views/WorkbenchView.vue|tsx`，读写统一走
  `frontend/src/api/local-service.ts`。
- 字段、状态、动作与流转目标集中在 `frontend/src/data/modules.ts`；示例数据在
  `frontend/src/data/seed.ts`。
- 状态流转由 `local-service.ts` 统一落盘，模块级字段校验和动作规则在
  `frontend/src/domain/<模块>.ts`，共享页面不写业务判断。
- 想回到初始数据：清掉浏览器里 `nursery-marker:entries` 这一项，或调用 `resetModule(模块)`。
