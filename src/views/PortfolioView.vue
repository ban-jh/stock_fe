<template>
  <div class="view-stack">
    <section class="panel bar" :class="{ live: mode === 'LIVE' }">
      <div class="tabs" role="tablist" aria-label="모드">
        <button v-for="m in modes" :key="m" role="tab" :aria-selected="mode === m" :class="{ active: mode === m }" @click="selectMode(m)">{{ m === 'PAPER' ? 'PAPER 가상매매' : 'LIVE 실투자' }}</button>
      </div>
      <span v-if="mode === 'LIVE'" class="live-tag">실투자 계좌</span>
      <label class="field period">기간<select v-model="period" @change="loadPortfolio"><option value="1M">1개월</option><option value="3M">3개월</option><option value="ALL">전체</option></select></label>
    </section>

    <section v-if="mode === 'LIVE'" class="panel live">
      <div class="panel-heading">
        <div><h2>토스 계좌 직접 조회 <small class="muted">읽기 전용</small></h2><p class="muted">토스 Open API로 본인 계좌와 보유 자산을 그대로 읽어 옵니다. 토스 허용 IP에 등록된 PC에서, 백엔드 토스 연동이 켜져 있을 때만 됩니다. 주문 기능은 없습니다.</p></div>
        <button :disabled="toss.loading" @click="loadAccounts">{{ toss.loading ? '조회 중' : '계좌 조회' }}</button>
      </div>
      <p v-if="toss.error" class="error">{{ toss.error }}</p>
      <div v-if="toss.accounts.length" class="toolbar">
        <label class="field">계좌<select v-model="toss.accountSeq" @change="loadHoldings"><option v-for="a in toss.accounts" :key="a.accountSeq" :value="a.accountSeq">{{ a.maskedAccountNo }} ({{ a.accountType }})</option></select></label>
      </div>
      <template v-if="toss.holdingsLoaded">
        <div v-if="holdingRows.length" class="table-wrap">
          <table class="data">
            <thead><tr><th v-for="k in holdingKeys" :key="k">{{ k }}</th></tr></thead>
            <tbody><tr v-for="(r, i) in holdingRows" :key="i"><td v-for="k in holdingKeys" :key="k">{{ cell(r[k]) }}</td></tr></tbody>
          </table>
        </div>
        <div v-else class="empty-state"><strong>보유 종목 목록을 찾지 못했습니다.</strong><span>보유 종목이 없거나 응답 형식이 예상과 다릅니다. 아래 원본 응답을 확인하세요. 보유 종목이 생기면 정식 표로 바꿉니다(3단계 남은 항목).</span></div>
        <details class="raw"><summary>토스 원본 응답 보기</summary><pre class="json">{{ JSON.stringify(toss.holdings, null, 2) }}</pre></details>
      </template>
    </section>

    <section class="panel" :class="{ live: mode === 'LIVE' }">
      <h2>{{ mode === 'PAPER' ? '가상매매 손익' : '시스템 실투자 손익' }}</h2>
      <p class="muted">평가손익 = (현재가 − 평균단가) × 수량, 실현손익 = 매도 금액 − 매수 원가 − 수수료 − 세금. 이익은 빨강(+), 손실은 파랑(−)입니다.</p>
      <p v-if="pf.error" class="error">{{ pf.error }}</p>
      <div v-else-if="pf.notReady" class="not-ready">
        <strong>서버 기능 준비 전</strong>
        <span v-if="mode === 'PAPER'">가상매매 보유·손익·거래 내역은 5단계(PAPER 주문 엔진)에서 생깁니다. 화면은 준비되어 있고, 서버 기능이 생기면 바로 표시됩니다.</span>
        <span v-else>시스템이 낸 실투자 주문의 손익은 10단계에서 생깁니다. 지금은 위의 토스 계좌 직접 조회를 쓰세요.</span>
      </div>
      <template v-else-if="pf.summary">
        <div class="metric-grid">
          <article class="metric"><small>총자산</small><strong>{{ won(pf.summary.totalAssets) }}</strong><span>현금 {{ won(pf.summary.cashBalance) }}</span></article>
          <article class="metric"><small>평가손익</small><strong :class="profitClass(pf.summary.evaluationProfit)">{{ signedWon(pf.summary.evaluationProfit) }}</strong><span>보유 종목 기준</span></article>
          <article class="metric"><small>실현손익</small><strong :class="profitClass(pf.summary.realizedProfit)">{{ signedWon(pf.summary.realizedProfit) }}</strong><span>총손익 <b :class="profitClass(pf.summary.totalProfitRate)">{{ signedPercent(pf.summary.totalProfitRate) }}</b></span></article>
          <article class="metric"><small>수수료·세금</small><strong>{{ won(pf.summary.feesAndTaxes) }}</strong><span>기준 {{ dateTime(pf.summary.asOf) }}</span></article>
        </div>
        <h3>자산 추이와 KOSPI</h3>
        <EquityChart v-if="pf.equity.length > 1" :points="pf.equity" />
        <div v-else class="empty-state"><strong>자산 추이를 그릴 데이터가 아직 없습니다.</strong><span>거래일이 이틀 이상 쌓이면 표시됩니다.</span></div>

        <h3>보유 종목</h3>
        <div v-if="pf.holdings.length === 0" class="empty-state"><strong>보유 종목이 없습니다.</strong></div>
        <div v-else class="table-wrap">
          <table class="data">
            <thead><tr><th>종목</th><th class="num">수량</th><th class="num">평균단가</th><th class="num">현재가</th><th class="num">평가금액</th><th class="num">평가손익</th><th class="num">비중</th><th>매수일</th><th class="num">손절가</th><th>구분</th></tr></thead>
            <tbody>
              <tr v-for="h in pf.holdings" :key="h.symbol">
                <td>{{ h.displayName }} <code>{{ h.symbol }}</code></td><td class="num">{{ number(h.quantity) }}</td><td class="num">{{ won(h.averagePrice) }}</td><td class="num">{{ won(h.currentPrice) }}</td>
                <td class="num">{{ won(h.marketValue) }}</td><td class="num" :class="profitClass(h.evaluationProfit)">{{ signedWon(h.evaluationProfit) }} ({{ signedPercent(h.evaluationProfitRate) }})</td>
                <td class="num">{{ percent(h.weight) }}</td><td>{{ h.boughtOn ?? '-' }}</td><td class="num">{{ won(h.stopPrice) }}</td><td><span class="badge" :class="h.source === 'SYSTEM' ? 'info' : 'warn'">{{ sourceLabel[h.source] }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3>거래 내역</h3>
        <div v-if="pf.trades.length === 0" class="empty-state"><strong>이 기간 거래가 없습니다.</strong></div>
        <div v-else class="table-wrap">
          <table class="data">
            <thead><tr><th>날짜</th><th>종목</th><th>구분</th><th class="num">수량</th><th class="num">체결가</th><th class="num">금액</th><th class="num">비용</th><th>사유</th><th>주문 주체</th></tr></thead>
            <tbody>
              <tr v-for="(t, i) in pf.trades" :key="i">
                <td>{{ t.tradeDate }}</td><td>{{ t.displayName }} <code>{{ t.symbol }}</code></td><td>{{ t.side === 'BUY' ? '매수' : '매도' }}</td><td class="num">{{ number(t.quantity) }}</td>
                <td class="num">{{ won(t.price) }}</td><td class="num">{{ won(t.amount) }}</td><td class="num">{{ won(t.cost) }}</td><td>{{ reasonLabel[t.reason] ?? t.reason }}</td><td>{{ sourceLabel[t.source] }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import EquityChart from '@/components/EquityChart.vue'
import { errorMessage, isNotReady, portfolioApi, tossApi, unwrap, type EquityPoint, type Holding, type PortfolioSummary, type TossAccount, type Trade, type TradeMode } from '@/api'
import { dateTime, kstDate, number, percent, profitClass, signedPercent, signedWon, won } from '@/utils/format'

/** 투자 현황(D3). PAPER는 5단계, 시스템 LIVE 손익은 10단계 API를 쓰고, 토스 계좌 직접 조회는 지금 있는 3단계 API를 씁니다. */
const route = useRoute()
const router = useRouter()
const modes: TradeMode[] = ['PAPER', 'LIVE']
const mode = ref<TradeMode>(route.query.mode === 'LIVE' ? 'LIVE' : 'PAPER')
const period = ref<'1M' | '3M' | 'ALL'>('3M')
const sourceLabel: Record<string, string> = { SYSTEM: '시스템', EXTERNAL: '토스 앱 직접' }
const reasonLabel: Record<string, string> = { SIGNAL: '자동 신호', HOLDING_PERIOD: '보유 기간', STOP_LOSS: '손절', MANUAL: '수동 주문' }

const pf = reactive<{ summary: PortfolioSummary | null; holdings: Holding[]; equity: EquityPoint[]; trades: Trade[]; notReady: boolean; error: string }>(
  { summary: null, holdings: [], equity: [], trades: [], notReady: false, error: '' })
async function loadPortfolio() {
  Object.assign(pf, { summary: null, holdings: [], equity: [], trades: [], notReady: false, error: '' })
  const from = period.value === 'ALL' ? undefined : kstDate(period.value === '1M' ? -30 : -91)
  try {
    const [s, h, e, t] = await Promise.all([portfolioApi.summary(mode.value), portfolioApi.holdings(mode.value), portfolioApi.equity(mode.value, from), portfolioApi.trades(mode.value, from)])
    Object.assign(pf, { summary: unwrap(s), holdings: unwrap(h), equity: unwrap(e), trades: unwrap(t) })
  } catch (e) { if (isNotReady(e)) pf.notReady = true; else pf.error = errorMessage(e) }
}
function selectMode(m: TradeMode) {
  mode.value = m
  router.replace({ query: m === 'LIVE' ? { mode: 'LIVE' } : {} })
  loadPortfolio()
}

const toss = reactive<{ accounts: TossAccount[]; accountSeq: string; holdings: unknown; holdingsLoaded: boolean; loading: boolean; error: string }>(
  { accounts: [], accountSeq: '', holdings: null, holdingsLoaded: false, loading: false, error: '' })
async function loadAccounts() {
  toss.loading = true; toss.error = ''; toss.holdingsLoaded = false
  try {
    toss.accounts = unwrap(await tossApi.accounts())
    if (toss.accounts.length === 0) toss.error = '조회된 계좌가 없습니다.'
    else { toss.accountSeq = toss.accounts[0].accountSeq; await loadHoldings() }
  } catch (e) { toss.error = errorMessage(e) } finally { toss.loading = false }
}
async function loadHoldings() {
  toss.loading = true; toss.error = ''
  try { toss.holdings = unwrap(await tossApi.holdings(toss.accountSeq)); toss.holdingsLoaded = true } catch (e) { toss.error = errorMessage(e) } finally { toss.loading = false }
}

/** 토스 보유 응답의 정식 필드는 보유 종목이 생긴 뒤 확정합니다. 그 전에는 응답 안의 첫 객체 배열을 그대로 표로 보여 줍니다. */
function findRows(node: unknown, depth = 0): Record<string, unknown>[] {
  if (depth > 4 || node == null || typeof node !== 'object') return []
  if (Array.isArray(node)) return node.length && node.every(v => v && typeof v === 'object' && !Array.isArray(v)) ? node as Record<string, unknown>[] : []
  for (const value of Object.values(node)) { const rows = findRows(value, depth + 1); if (rows.length) return rows }
  return []
}
const holdingRows = computed(() => findRows(toss.holdings))
const holdingKeys = computed(() => Array.from(new Set(holdingRows.value.flatMap(r => Object.keys(r)))).slice(0, 12))
function cell(v: unknown) { return v == null ? '-' : typeof v === 'object' ? JSON.stringify(v) : String(v) }

onMounted(loadPortfolio)
</script>
<style scoped>
.panel.bar { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; padding: 14px 18px; }
.period { margin-left: auto; flex-direction: row; align-items: center; display: flex; gap: 8px; }
.panel-heading { gap: 16px; align-items: flex-start; } .panel-heading button { flex-shrink: 0; }
h3 { margin: 22px 0 0; font-size: 13px; }
.raw { margin-top: 12px; font-size: 12px; } .raw summary { cursor: pointer; color: var(--muted); }
small.muted { font-size: 11px; font-weight: 400; }
</style>
