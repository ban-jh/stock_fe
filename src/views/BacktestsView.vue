<template>
  <div class="view-stack">
    <div v-if="notReady" class="not-ready">
      <strong>서버 기능 준비 전 — 조건은 골라 볼 수 있지만 실행 버튼은 잠겨 있습니다.</strong>
      <span>백테스트 엔진은 3-1단계에서 만듭니다. 과거 일봉 수집을 먼저 끝내야 합니다(지금 {{ coverageText }}). 서버 기능이 생기면 이 화면이 그대로 동작합니다.</span>
    </div>
    <p v-if="error" class="error">{{ error }}</p>

    <section class="panel">
      <h2>백테스트 실행</h2>
      <p class="muted">전략 버전을 과거 데이터로 돌려 봅니다. 결과는 비용(수수료·세금)을 뺀 값이며, 같은 기간 KOSPI를 그냥 보유한 경우와 비교합니다. 상장폐지 종목이 빠져 있어(생존 편향) 실제보다 좋게 나올 수 있습니다.</p>
      <form @submit.prevent="run">
        <div class="form-grid">
          <label class="field wide">전략 버전<select v-model="form.strategyKey" required>
            <option value="" disabled>{{ strategies.length ? '선택' : '등록된 전략 없음 (투자 전략 메뉴)' }}</option>
            <option v-for="s in strategies" :key="s.strategyId" :value="`${s.strategyCode}#${s.versionNo}`">{{ s.strategyCode }} v{{ s.versionNo }} · {{ s.strategyName }}{{ s.enabled ? ' (활성)' : '' }}</option>
          </select></label>
          <label class="field">시작일<input v-model="form.startDate" type="date" :min="dataStart" :max="form.endDate || dataEnd" required /></label>
          <label class="field">종료일<input v-model="form.endDate" type="date" :min="form.startDate || dataStart" :max="dataEnd" required /></label>
          <label class="field">구간<select v-model="form.segment">
            <option value="FULL">전체 기간</option><option value="TRAIN">앞 70% (파라미터 결정용)</option><option value="TEST">뒤 30% (최종 검증용)</option>
          </select></label>
          <label class="field">비용<select v-model="form.costMode"><option value="BASE">기본 비용</option><option value="ZERO">비용 0</option><option value="DOUBLE">비용 2배</option></select></label>
        </div>
        <p v-if="form.segment === 'TEST'" class="notice">뒤 30% 구간은 파라미터를 다 정한 뒤 <b>한 번만</b> 돌리는 최종 검증용입니다. 결과를 보고 설정을 다시 바꾸면 과최적화가 됩니다.</p>
        <div class="form-actions"><button type="submit" :disabled="notReady || running">{{ notReady ? '실행 잠김 (3-1단계)' : running ? '실행 요청 중' : '백테스트 실행' }}</button></div>
      </form>
    </section>

    <section class="panel">
      <div class="panel-heading"><h2>실행 목록</h2><button class="secondary" :disabled="loading" @click="load">새로고침</button></div>
      <div v-if="notReady" class="empty-state"><strong>서버 기능 준비 전</strong></div>
      <div v-else-if="runs.length === 0" class="empty-state"><strong>실행한 백테스트가 없습니다.</strong></div>
      <div v-else class="table-wrap">
        <table class="data">
          <thead><tr><th>실행 시각</th><th>전략</th><th>기간</th><th>구간</th><th>비용</th><th class="num">총수익률</th><th class="num">KOSPI 대비</th><th class="num">최대 낙폭</th><th class="num">거래</th><th>상태</th></tr></thead>
          <tbody>
            <tr v-for="r in runs" :key="r.runId" class="clickable" :class="{ selected: detail?.runId === r.runId }" @click="open(r.runId)">
              <td>{{ dateTime(r.createdAt) }}</td><td><code>{{ r.strategyCode }}</code> v{{ r.strategyVersion }}</td><td>{{ r.startDate }} ~ {{ r.endDate }}</td>
              <td>{{ segmentLabel[r.segment] }}</td><td>{{ costLabel[r.costMode] }}</td>
              <td class="num" :class="profitClass(r.metrics?.totalReturn)">{{ signedPercent(r.metrics?.totalReturn) }}</td>
              <td class="num" :class="profitClass(excessOf(r))">{{ signedPercent(excessOf(r)) }}</td>
              <td class="num">{{ r.metrics ? '−' + percent(Math.abs(r.metrics.maxDrawdown)) : '-' }}</td><td class="num">{{ number(r.metrics?.tradeCount) }}</td>
              <td><span class="badge" :class="stateTone(r.status)">{{ statusLabel[r.status] }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section v-if="detail" class="panel">
      <h2>결과 상세 · <code>{{ detail.strategyCode }}</code> v{{ detail.strategyVersion }}</h2>
      <p class="muted">{{ detail.startDate }} ~ {{ detail.endDate }} · {{ segmentLabel[detail.segment] }} · {{ costLabel[detail.costMode] }}</p>
      <p v-if="detail.message" class="notice">{{ detail.message }}</p>
      <template v-if="detail.metrics">
        <div class="metric-grid">
          <article class="metric"><small>총수익률</small><strong :class="profitClass(detail.metrics.totalReturn)">{{ signedPercent(detail.metrics.totalReturn) }}</strong><span>연환산 {{ signedPercent(detail.metrics.annualReturn) }}</span></article>
          <article class="metric"><small>KOSPI 보유</small><strong :class="profitClass(detail.benchmarkReturn)">{{ signedPercent(detail.benchmarkReturn) }}</strong><span>차이 <b :class="profitClass(excessOf(detail))">{{ signedPercent(excessOf(detail)) }}</b></span></article>
          <article class="metric"><small>최대 낙폭</small><strong>−{{ percent(Math.abs(detail.metrics.maxDrawdown)) }}</strong><span>변동성 {{ percent(detail.metrics.volatility) }}</span></article>
          <article class="metric"><small>거래</small><strong>{{ number(detail.metrics.tradeCount) }}회</strong><span>비용 합계 {{ won(detail.metrics.totalCost) }}</span></article>
        </div>
        <h3>자산 곡선과 KOSPI</h3>
        <EquityChart v-if="detail.equity.length > 1" :points="detail.equity" mine-label="전략" />
        <h3>지표</h3>
        <dl class="status-list">
          <div><dt>샤프 비율</dt><dd>{{ detail.metrics.sharpe?.toFixed(2) ?? '-' }}</dd></div>
          <div><dt>승률</dt><dd>{{ percent(detail.metrics.winRate) }}</dd></div>
          <div><dt>평균 손익</dt><dd :class="profitClass(detail.metrics.averageProfit)">{{ signedWon(detail.metrics.averageProfit) }}</dd></div>
          <div><dt>회전율</dt><dd>{{ percent(detail.metrics.turnover) }}</dd></div>
        </dl>
        <h3>비용 민감도</h3>
        <div v-if="detail.sensitivity.length === 0" class="empty-state"><strong>비용 0 / 기본 / 2배 비교 결과가 없습니다.</strong></div>
        <div v-else class="table-wrap">
          <table class="data">
            <thead><tr><th>비용</th><th class="num">총수익률</th><th class="num">최대 낙폭</th></tr></thead>
            <tbody><tr v-for="s in detail.sensitivity" :key="s.costMode"><td>{{ costLabel[s.costMode] }}</td><td class="num" :class="profitClass(s.totalReturn)">{{ signedPercent(s.totalReturn) }}</td><td class="num">−{{ percent(Math.abs(s.maxDrawdown)) }}</td></tr></tbody>
          </table>
        </div>
        <p class="notice">데이터 한계: {{ detail.survivorshipNote ?? '상장폐지 종목이 빠져 있어 결과가 실제보다 좋게 나올 수 있습니다.' }}</p>
        <h3>거래 내역 (최근 100건)</h3>
        <div v-if="detail.trades.length === 0" class="empty-state"><strong>거래가 없습니다.</strong></div>
        <div v-else class="table-wrap">
          <table class="data">
            <thead><tr><th>날짜</th><th>종목</th><th>구분</th><th class="num">수량</th><th class="num">체결가</th><th class="num">금액</th><th class="num">비용</th><th>사유</th></tr></thead>
            <tbody><tr v-for="(t, i) in detail.trades.slice(-100).reverse()" :key="i"><td>{{ t.tradeDate }}</td><td>{{ t.displayName }} <code>{{ t.symbol }}</code></td><td>{{ t.side === 'BUY' ? '매수' : '매도' }}</td><td class="num">{{ number(t.quantity) }}</td><td class="num">{{ won(t.price) }}</td><td class="num">{{ won(t.amount) }}</td><td class="num">{{ won(t.cost) }}</td><td>{{ reasonLabel[t.reason] ?? t.reason }}</td></tr></tbody>
          </table>
        </div>
      </template>
    </section>
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import EquityChart from '@/components/EquityChart.vue'
import { backtestApi, errorMessage, isNotReady, marketDataApi, strategyApi, unwrap, type BacktestDetail, type BacktestRun, type BacktestSegment, type CandleCoverage, type CostMode, type StrategyVersion } from '@/api'
import { dateTime, number, percent, profitClass, signedPercent, signedWon, stateTone, won } from '@/utils/format'

/** 백테스트(D5). 실행·결과 API는 3-1단계에서 생기며, 그 전에는 실행 버튼을 잠급니다. */
const segmentLabel: Record<BacktestSegment, string> = { FULL: '전체', TRAIN: '앞 70%', TEST: '뒤 30% 검증' }
const costLabel: Record<CostMode, string> = { ZERO: '비용 0', BASE: '기본', DOUBLE: '2배' }
const statusLabel: Record<string, string> = { RUNNING: '실행 중', SUCCEEDED: '완료', FAILED: '실패' }
const reasonLabel: Record<string, string> = { SIGNAL: '자동 신호', HOLDING_PERIOD: '보유 기간', STOP_LOSS: '손절', MANUAL: '수동 주문' }

const strategies = ref<StrategyVersion[]>([])
const coverage = ref<CandleCoverage | null>(null)
const runs = ref<BacktestRun[]>([])
const detail = ref<BacktestDetail | null>(null)
const notReady = ref(false)
const loading = ref(false)
const running = ref(false)
const error = ref('')
let timer: number | undefined
const form = reactive({ strategyKey: '', startDate: '', endDate: '', segment: 'FULL' as BacktestSegment, costMode: 'BASE' as CostMode })
const dataStart = computed(() => coverage.value?.firstTradeDate ?? undefined)
const dataEnd = computed(() => coverage.value?.lastTradeDate ?? undefined)
const coverageText = computed(() => coverage.value ? `${number(coverage.value.symbols)}종목, ${coverage.value.firstTradeDate} ~ ${coverage.value.lastTradeDate}` : '수집 기록 없음')

function excessOf(r: BacktestRun) { return r.metrics && r.benchmarkReturn != null ? r.metrics.totalReturn - r.benchmarkReturn : null }

async function load() {
  loading.value = true; error.value = ''
  try {
    const [s, m] = await Promise.all([strategyApi.list(), marketDataApi.summary()])
    strategies.value = unwrap(s).filter(x => x.executionMode === 'PAPER')
    coverage.value = unwrap(m).candles.find(c => !c.isIndex) ?? null
    if (!form.startDate && coverage.value?.firstTradeDate) form.startDate = coverage.value.firstTradeDate
    if (!form.endDate && coverage.value?.lastTradeDate) form.endDate = coverage.value.lastTradeDate
  } catch (e) { error.value = errorMessage(e) }
  try { runs.value = unwrap(await backtestApi.list()); notReady.value = false } catch (e) { if (isNotReady(e)) notReady.value = true; else error.value = errorMessage(e) }
  loading.value = false
  window.clearTimeout(timer)
  if (runs.value.some(r => r.status === 'RUNNING')) timer = window.setTimeout(load, 5000)
}
async function open(id: number) {
  try { detail.value = unwrap(await backtestApi.get(id)) } catch (e) { error.value = errorMessage(e) }
}
async function run() {
  const [code, version] = form.strategyKey.split('#')
  running.value = true; error.value = ''
  try {
    const created = unwrap(await backtestApi.create({ strategyCode: code, strategyVersion: Number(version), startDate: form.startDate, endDate: form.endDate, segment: form.segment, costMode: form.costMode }))
    await load(); await open(created.runId)
  } catch (e) { error.value = errorMessage(e) } finally { running.value = false }
}
onMounted(load)
onUnmounted(() => window.clearTimeout(timer))
</script>
<style scoped>
.panel-heading { gap: 16px; }
h3 { margin: 22px 0 0; font-size: 13px; }
button[type="submit"]:disabled { cursor: not-allowed; }
</style>
