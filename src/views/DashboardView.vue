<template>
  <div class="view-stack">
    <section class="panel" :class="{ live: mode === 'LIVE' }">
      <div class="panel-heading">
        <div><p class="eyebrow">ASSETS</p><h2>자산과 손익 <span v-if="mode === 'LIVE'" class="live-tag">실투자</span></h2></div>
        <div class="tabs" role="tablist" aria-label="모드">
          <button v-for="m in modes" :key="m" role="tab" :aria-selected="mode === m" :class="{ active: mode === m }" @click="selectMode(m)">{{ m }}</button>
        </div>
      </div>
      <p v-if="asset.error" class="error">{{ asset.error }}</p>
      <div v-else-if="asset.notReady" class="not-ready">
        <strong>서버 기능 준비 전</strong>
        <span v-if="mode === 'PAPER'">가상매매 자산·손익은 5단계(PAPER 주문 엔진)에서 계산하기 시작합니다. 그 전에는 숫자를 표시하지 않습니다.</span>
        <span v-else>시스템이 관리하는 실투자 손익은 10단계에서 생깁니다. 지금 토스 계좌를 직접 조회하려면 <RouterLink to="/portfolio?mode=LIVE">투자 현황 → LIVE</RouterLink>을 쓰세요.</span>
      </div>
      <div v-else-if="asset.data" class="metric-grid asset">
        <article class="metric"><small>총자산</small><strong>{{ won(asset.data.totalAssets) }}</strong><span>투입 원금 {{ won(asset.data.investedPrincipal) }}</span></article>
        <article class="metric"><small>총손익</small><strong :class="profitClass(asset.data.totalProfit)">{{ signedWon(asset.data.totalProfit) }}</strong><span :class="profitClass(asset.data.totalProfitRate)">{{ signedPercent(asset.data.totalProfitRate) }}</span></article>
        <article class="metric"><small>오늘 손익</small><strong :class="profitClass(asset.data.todayProfit)">{{ signedWon(asset.data.todayProfit) }}</strong><span>기준 {{ dateTime(asset.data.asOf) }}</span></article>
        <article class="metric"><small>KOSPI 대비</small><strong :class="profitClass(excess)">{{ signedPercent(excess) }}</strong><span>같은 기간 KOSPI {{ signedPercent(asset.data.benchmarkReturnRate) }}</span></article>
      </div>
    </section>

    <div class="metric-grid">
      <RouterLink to="/system" class="panel metric"><small>실행 모드</small><strong>{{ status?.executionMode ?? '-' }}</strong><span>자동 실행 {{ status ? (status.executionEnabled ? '켜짐' : '꺼짐') : '-' }}</span></RouterLink>
      <RouterLink to="/strategies" class="panel metric"><small>활성 전략</small><strong>{{ activeStrategy ? `${activeStrategy.strategyCode} v${activeStrategy.versionNo}` : (strategiesLoaded ? '없음' : '-') }}</strong><span>{{ activeStrategy?.strategyName ?? '전략 메뉴에서 PAPER 버전 활성화' }}</span></RouterLink>
      <RouterLink to="/market-data" class="panel metric"><small>과거 일봉</small><strong>{{ stockCoverage ? `${number(stockCoverage.symbols)}종목` : '-' }}</strong><span>{{ stockCoverage?.lastTradeDate ? `${stockCoverage.firstTradeDate} ~ ${stockCoverage.lastTradeDate}` : (marketLoaded ? '수집 전' : '불러오는 중') }}</span></RouterLink>
      <RouterLink to="/progress" class="panel metric"><small>개발 진행</small><strong>{{ roadmap ? `${roadmapPercent}%` : '-' }}</strong><span>{{ roadmap ? `현재 ${roadmap.currentStageId}단계 · ${roadmap.total.done}/${roadmap.total.total}` : '' }}</span></RouterLink>
    </div>

    <div class="split">
      <section class="panel">
        <div class="panel-heading"><div><h2>운영 상태</h2><p class="muted">서버가 실제로 확인한 값입니다.</p></div><button class="secondary" :disabled="loading" @click="refresh">{{ loading ? '확인 중' : '새로고침' }}</button></div>
        <p v-if="error" class="error">{{ error }}</p>
        <dl class="status-list one">
          <div><dt>백엔드</dt><dd><span class="badge" :class="health?.status === 'UP' ? 'ok' : 'bad'">{{ health?.status ?? '응답 없음' }}</span></dd></div>
          <div><dt>DB</dt><dd><span class="badge" :class="status?.databaseReachable ? 'ok' : 'bad'">{{ status ? (status.databaseReachable ? '정상' : '연결 실패') : '-' }}</span></dd></div>
          <div><dt>토스 연동</dt><dd>{{ status ? (status.tossEnabled ? (status.tossConfigured ? '켜짐 · 키 있음' : '켜짐 · 키 없음') : '꺼짐') : '-' }}</dd></div>
          <div><dt>최근 실행</dt><dd>{{ lastExecution ? `${dateTime(lastExecution.startedAt)} ${lastExecution.status}` : (executionsLoaded ? '기록 없음' : '-') }}</dd></div>
          <div><dt>AI 이번 달</dt><dd>{{ status ? `${number(status.aiCallsThisMonth)}회 / 한도 ${status.aiMonthlyCallLimit || '미설정'}` : '-' }}</dd></div>
          <div><dt>전체 중지</dt><dd>4단계에서 추가</dd></div>
        </dl>
      </section>
      <section class="panel">
        <h2>다음 예정 작업</h2>
        <p class="muted">진행 중인 운용 계획과 예약된 수동 주문입니다.</p>
        <div v-if="plansNotReady" class="not-ready"><strong>서버 기능 준비 전</strong><span>운용 계획과 수동 주문 예약은 6단계에서 만듭니다. 화면은 <RouterLink to="/orders">매매 예약</RouterLink>에 준비되어 있습니다.</span></div>
        <dl v-else class="status-list one">
          <div><dt>진행 중 계획</dt><dd>{{ activePlans }}건</dd></div>
          <div><dt>예약된 수동 주문</dt><dd>{{ scheduledOrders }}건</dd></div>
          <div><dt>다음 예약일</dt><dd>{{ nextOrderDate ?? '-' }}</dd></div>
        </dl>
      </section>
    </div>
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import {
  adminApi, errorMessage, executionApi, isNotReady, marketDataApi, orderRequestApi, planApi, portfolioApi, roadmapApi, strategyApi, systemApi, unwrap,
  type CandleCoverage, type ExecutionRecord, type InvestmentPlan, type OrderRequest, type PortfolioSummary, type Roadmap, type StrategyVersion, type SystemHealth, type SystemStatus, type TradeMode,
} from '@/api'
import { dateTime, number, profitClass, signedPercent, signedWon, won } from '@/utils/format'

/** 대시보드(D1). 모든 값은 서버 응답이며, 서버 기능이 없으면 숫자 대신 '준비 전' 안내를 보여 줍니다. */
const router = useRouter()
const modes: TradeMode[] = ['PAPER', 'LIVE']
const mode = ref<TradeMode>('PAPER')
const asset = reactive<{ data: PortfolioSummary | null; notReady: boolean; error: string }>({ data: null, notReady: false, error: '' })
const health = ref<SystemHealth | null>(null)
const status = ref<SystemStatus | null>(null)
const strategies = ref<StrategyVersion[]>([])
const strategiesLoaded = ref(false)
const executions = ref<ExecutionRecord[]>([])
const executionsLoaded = ref(false)
const stockCoverage = ref<CandleCoverage | null>(null)
const roadmap = ref<Roadmap | null>(null)
const marketLoaded = ref(false)
const plans = ref<InvestmentPlan[]>([])
const orders = ref<OrderRequest[]>([])
const plansNotReady = ref(false)
const loading = ref(false)
const error = ref('')

const activeStrategy = computed(() => strategies.value.find(s => s.enabled && s.executionMode === 'PAPER') ?? null)
const lastExecution = computed(() => executions.value[0] ?? null)
const roadmapPercent = computed(() => roadmap.value && roadmap.value.total.total > 0 ? Math.round(roadmap.value.total.done * 100 / roadmap.value.total.total) : 0)
const excess = computed(() => asset.data && asset.data.benchmarkReturnRate != null ? asset.data.totalProfitRate - asset.data.benchmarkReturnRate : null)
const activePlans = computed(() => plans.value.filter(p => p.status === 'ACTIVE' || p.status === 'SCHEDULED').length)
const scheduled = computed(() => orders.value.filter(o => o.status === 'SCHEDULED').sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate)))
const scheduledOrders = computed(() => scheduled.value.length)
const nextOrderDate = computed(() => scheduled.value[0]?.scheduledDate ?? null)

async function loadAsset() {
  asset.data = null; asset.notReady = false; asset.error = ''
  try { asset.data = unwrap(await portfolioApi.summary(mode.value)) } catch (e) { if (isNotReady(e)) asset.notReady = true; else asset.error = errorMessage(e) }
}
function selectMode(m: TradeMode) { mode.value = m; loadAsset() }

async function refresh() {
  loading.value = true; error.value = ''
  const failures: string[] = []
  const take = async <T>(label: string, call: () => Promise<{ data: import('@/api').ApiResponse<T> }>, set: (v: T) => void) => {
    try { set(unwrap(await call())) } catch (e) { failures.push(`${label}: ${errorMessage(e)}`) }
  }
  await Promise.all([
    take('상태', systemApi.getHealth, v => { health.value = v }),
    take('시스템', adminApi.status, v => { status.value = v }),
    take('전략', strategyApi.list, v => { strategies.value = v; strategiesLoaded.value = true }),
    take('실행 이력', () => executionApi.recent(1), v => { executions.value = v; executionsLoaded.value = true }),
    take('시장 데이터', marketDataApi.summary, v => { stockCoverage.value = v.candles.find(c => !c.isIndex) ?? null; marketLoaded.value = true }),
    take('진행 현황', roadmapApi.get, v => { roadmap.value = v }),
    loadAsset(),
    (async () => {
      try {
        const [p, o] = await Promise.all([planApi.list(), orderRequestApi.list()])
        plans.value = unwrap(p); orders.value = unwrap(o); plansNotReady.value = false
      } catch (e) { if (isNotReady(e)) plansNotReady.value = true; else failures.push(`예약: ${errorMessage(e)}`) }
    })(),
  ])
  error.value = failures.join(' / ')
  loading.value = false
}
onMounted(() => {
  if (router.currentRoute.value.query.mode === 'LIVE') mode.value = 'LIVE'
  refresh()
})
</script>
<style scoped>
.panel-heading { gap: 16px; } .panel-heading button { flex-shrink: 0; }
.panel-heading h2 { display: flex; align-items: center; gap: 8px; }
.metric-grid.asset { margin-top: 16px; }
a.panel.metric:hover { border-color: #c9d5ea; }
.status-list.one { grid-template-columns: 1fr; }
.not-ready a { color: var(--blue); text-decoration: underline; }
</style>
