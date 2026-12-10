<template>
  <div class="view-stack">
    <section class="metric-grid">
      <article v-for="card in cards" :key="card.label" class="panel metric"><small>{{ card.label }}</small><strong>{{ card.value }}</strong><span>{{ card.note }}</span></article>
    </section>

    <section class="panel">
      <div class="panel-heading">
        <div><h2>최근 수집 작업</h2><p class="muted">백테스트용 국내 종목 마스터·지수·일봉을 토스 Open API에서 받습니다. 토스 허용 IP에 등록된 PC에서만 수집할 수 있습니다.</p></div>
        <button class="secondary" :disabled="loading" @click="load">{{ loading ? '불러오는 중' : '새로고침' }}</button>
      </div>
      <p v-if="error" class="error">{{ error }}</p>
      <div v-else-if="!job" class="empty-state"><strong>이번 서버 실행 뒤 수집한 기록이 없습니다.</strong><span>수집 작업 상태는 서버 메모리에만 있어 서버를 다시 켜면 사라집니다. 저장된 데이터는 위 카드에서 확인하세요.</span></div>
      <template v-else>
        <div class="job-head">
          <span class="badge" :class="stateTone(job.state)">{{ stateLabel[job.state] ?? job.state }}</span>
          <span>{{ job.targets.map(t => targetLabel[t]).join(' · ') }}</span>
          <span class="muted">기간 {{ job.startDate }} ~ {{ job.cutoffDate }}</span>
        </div>
        <div v-if="job.totalSymbols > 0">
          <div class="progress" role="progressbar" :aria-valuenow="percent" aria-valuemin="0" aria-valuemax="100"><i :style="{ width: percent + '%' }" /></div>
          <p class="muted">일봉 {{ number(job.processedSymbols) }} / {{ number(job.totalSymbols) }}종목 ({{ percent }}%) · {{ job.currentStep || '' }}</p>
        </div>
        <p v-if="job.waitingUntil" class="notice">토스 호출 한도(429)로 {{ dateTime(job.waitingUntil) }}까지 기다린 뒤 자동으로 이어 받습니다.</p>
        <dl class="status-list">
          <div><dt>시작</dt><dd>{{ dateTime(job.startedAt) }}</dd></div>
          <div><dt>종료</dt><dd>{{ dateTime(job.finishedAt) }}</dd></div>
          <div><dt>종목 마스터 저장</dt><dd>{{ number(job.stockMasterRows) }}행</dd></div>
          <div><dt>지수 일봉 저장</dt><dd>{{ number(job.indexRows) }}행</dd></div>
          <div><dt>종목 일봉 저장</dt><dd>{{ number(job.savedCandleRows) }}행</dd></div>
          <div><dt>이상값으로 제외</dt><dd>{{ number(job.invalidCandleRows) }}행</dd></div>
          <div><dt>수정주가 변경으로 다시 받음</dt><dd>{{ number(job.reloadedSymbols) }}종목</dd></div>
          <div><dt>토스에 없음(404)</dt><dd>{{ number(job.notFoundSymbols) }}종목</dd></div>
          <div><dt>실패</dt><dd>{{ number(job.failedSymbols) }}종목</dd></div>
          <div><dt>기간보다 짧은 이력</dt><dd>{{ number(job.shortHistorySymbols) }}종목</dd></div>
          <div><dt>가장 오래된 일자</dt><dd>{{ job.earliestTradeDate || '-' }}</dd></div>
          <div><dt>429 대기 횟수</dt><dd>{{ number(job.rateLimitWaits) }}회</dd></div>
        </dl>
        <p v-if="job.message" class="notice">{{ job.message }}</p>
      </template>
    </section>

    <section class="panel">
      <h2>수집 실행</h2>
      <p class="muted">이미 받은 종목은 새로 생긴 날짜만 받고, 수정주가가 바뀐 종목은 처음부터 다시 받습니다. 남은 종목 전체를 받는 데 수십 분이 걸리며 토스 호출 한도에 걸리면 1→2→5→10→30분 기다렸다 이어 받습니다.</p>
      <div class="toolbar">
        <label v-for="t in allTargets" :key="t" class="check"><input v-model="targets" type="checkbox" :value="t" /> {{ targetLabel[t] }}</label>
        <button :disabled="running || targets.length === 0 || starting" @click="start">{{ starting ? '시작 중' : '수집 시작' }}</button>
        <button class="danger" :disabled="!running || stopping" @click="stop">{{ stopping ? '중지 요청 중' : '수집 중지' }}</button>
      </div>
      <p v-if="actionError" class="error">{{ actionError }}</p>
    </section>

    <section class="panel">
      <h2>종목 마스터 현황</h2>
      <div v-if="!summary || summary.stockMaster.length === 0" class="empty-state"><strong>종목 마스터가 없습니다.</strong><span>'종목 마스터'를 선택해 수집하세요.</span></div>
      <div v-else class="table-wrap">
        <table class="data">
          <thead><tr><th>시장</th><th>상장 상태</th><th class="num">전체 종목</th><th class="num">보통주</th></tr></thead>
          <tbody><tr v-for="row in summary.stockMaster" :key="row.exchangeCode + row.listingStatus"><td>{{ row.exchangeCode }}</td><td>{{ row.listingStatus }}</td><td class="num">{{ number(row.stocks) }}</td><td class="num">{{ number(row.commonStocks) }}</td></tr></tbody>
        </table>
      </div>
    </section>
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { errorMessage, marketDataApi, unwrap, type CollectionStatus, type CollectionTarget, type MarketDataSummary } from '@/api'
import { dateTime, number, stateTone } from '@/utils/format'

/** 시장 데이터 수집 현황. 숫자는 모두 서버가 DB에서 센 값입니다. 수집 중에는 5초마다 다시 읽습니다. */
const allTargets: CollectionTarget[] = ['STOCKS', 'INDICES', 'CANDLES']
const targetLabel: Record<CollectionTarget, string> = { STOCKS: '종목 마스터', INDICES: '지수 일봉', CANDLES: '종목 일봉' }
const stateLabel: Record<string, string> = { RUNNING: '수집 중', SUCCEEDED: '완료', FAILED: '실패로 멈춤', STOPPED: '중지됨' }
const summary = ref<MarketDataSummary | null>(null)
const job = ref<CollectionStatus | null>(null)
const loading = ref(false)
const error = ref('')
const targets = ref<CollectionTarget[]>(['INDICES', 'CANDLES'])
const starting = ref(false)
const stopping = ref(false)
const actionError = ref('')
let timer: number | undefined

const running = computed(() => job.value?.state === 'RUNNING')
const percent = computed(() => job.value && job.value.totalSymbols > 0 ? Math.floor(job.value.processedSymbols * 100 / job.value.totalSymbols) : 0)
const cards = computed(() => {
  const stock = summary.value?.candles.find(c => !c.isIndex)
  const index = summary.value?.candles.find(c => c.isIndex)
  const master = summary.value?.stockMaster.filter(s => s.listingStatus === 'ACTIVE').reduce((sum, s) => sum + s.stocks, 0)
  return [
    { label: '종목 마스터(상장)', value: summary.value ? `${number(master)}종목` : '-', note: 'KOSPI·KOSDAQ' },
    { label: '일봉 받은 종목', value: stock ? `${number(stock.symbols)}종목` : '0종목', note: stock ? `${number(stock.candleRows)}행` : '아직 없음' },
    { label: '종목 일봉 기간', value: stock?.firstTradeDate ? `${stock.firstTradeDate} ~` : '-', note: stock?.lastTradeDate ? `마지막 ${stock.lastTradeDate}` : '' },
    { label: '지수 일봉', value: index ? `${number(index.symbols)}개 지수` : '0개', note: index?.lastTradeDate ? `${index.firstTradeDate} ~ ${index.lastTradeDate}` : '아직 없음' },
  ]
})

async function load() {
  loading.value = true; error.value = ''
  try {
    const [s, l] = await Promise.all([marketDataApi.summary(), marketDataApi.latest()])
    summary.value = unwrap(s); job.value = unwrap(l)
  } catch (e) { error.value = errorMessage(e) } finally { loading.value = false }
  schedule()
}
function schedule() {
  window.clearTimeout(timer)
  if (running.value) timer = window.setTimeout(load, 5000)
}
async function start() {
  if (!window.confirm(`${targets.value.map(t => targetLabel[t]).join(', ')} 수집을 시작할까요? 토스 Open API를 호출합니다(읽기 전용).`)) return
  starting.value = true; actionError.value = ''
  try { job.value = unwrap(await marketDataApi.start(targets.value)); schedule() } catch (e) { actionError.value = errorMessage(e) } finally { starting.value = false }
}
async function stop() {
  stopping.value = true; actionError.value = ''
  try { job.value = unwrap(await marketDataApi.stop()); schedule() } catch (e) { actionError.value = errorMessage(e) } finally { stopping.value = false }
}
onMounted(load)
onUnmounted(() => window.clearTimeout(timer))
</script>
<style scoped>
.panel-heading { gap: 16px; } .panel-heading button { flex-shrink: 0; }
.job-head { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 14px; font-size: 13px; }
.job-head .muted { margin: 0; }
.check { display: flex; align-items: center; gap: 6px; padding: 9px 4px; font-size: 12px; }
</style>
