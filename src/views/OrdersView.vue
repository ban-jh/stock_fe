<template>
  <div class="view-stack">
    <section class="panel stop-bar">
      <div><h2>전체 중지</h2><p class="muted">누르면 예약된 실행과 주문이 모두 멈춥니다.</p></div>
      <button class="danger" disabled title="4단계(위험 제한·중지)에서 서버 기능을 만듭니다">전체 중지 (4단계 예정)</button>
    </section>

    <div v-if="notReady" class="not-ready">
      <strong>서버 기능 준비 전 — 입력은 해 볼 수 있지만 저장·예약 버튼은 잠겨 있습니다.</strong>
      <span>운용 계획과 수동 주문 예약 저장은 6단계, 가상(PAPER) 체결은 5단계에서 만듭니다. 서버 기능이 생기면 이 화면이 그대로 동작합니다.</span>
    </div>
    <p v-if="error" class="error">{{ error }}</p>

    <div class="split">
      <section class="panel">
        <h2>① 운용 계획</h2>
        <p class="muted">자동 매매를 언제, 얼마로 시작할지 정합니다. 모드마다 진행 중인 계획은 하나이며, 시작되면 전략이 2~3거래일마다 판단·매매합니다.</p>
        <form @submit.prevent="submitPlan">
          <div class="form-grid">
            <label class="field">모드<select v-model="plan.mode"><option value="PAPER">PAPER 가상매매</option><option value="LIVE" disabled>LIVE 실투자 (10단계 전 잠금)</option></select></label>
            <label class="field">전략<select v-model="plan.strategyKey" required>
              <option value="" disabled>{{ activeStrategies.length ? '선택' : '활성 PAPER 전략 없음' }}</option>
              <option v-for="s in activeStrategies" :key="s.strategyId" :value="`${s.strategyCode}#${s.versionNo}`">{{ s.strategyCode }} v{{ s.versionNo }} · {{ s.strategyName }}</option>
            </select></label>
            <label class="field">시작일<input v-model="plan.startDate" type="date" :min="tomorrow" required /></label>
            <label class="field">종료일 (선택)<input v-model="plan.endDate" type="date" :min="plan.startDate || tomorrow" /></label>
            <label class="field">투자금 (원)<input v-model.number="plan.investmentAmount" type="number" min="1" step="10000" required /></label>
            <label class="field">손실 한도 % (선택)<input v-model.number="plan.lossLimitPercent" type="number" min="1" max="100" step="1" placeholder="예: 10" /></label>
          </div>
          <p class="hint">시작일이 휴장일이면 서버가 거부합니다. 손실 한도를 넣으면 투입금 대비 누적 손실이 그만큼에 닿을 때 자동으로 멈춥니다.</p>
          <div class="form-actions"><button type="submit" :disabled="notReady || saving">{{ notReady ? '저장 잠김 (6단계)' : saving ? '저장 중' : '계획 저장' }}</button></div>
        </form>
      </section>

      <section class="panel">
        <h2>② 수동 주문 예약</h2>
        <p class="muted">특정 날짜에 특정 종목을 얼마만큼 사거나 팔지 예약합니다. 가격은 그날 시가로 정해지고, 수량 = 내림(금액 ÷ 시가)입니다. 0주가 되면 실패로 기록됩니다.</p>
        <form @submit.prevent="submitOrder">
          <div class="form-grid">
            <label class="field">모드<select v-model="order.mode"><option value="PAPER">PAPER 가상매매</option><option value="LIVE" disabled>LIVE 실투자 (10단계 전 잠금)</option></select></label>
            <label class="field">날짜<input v-model="order.scheduledDate" type="date" :min="tomorrow" required /></label>
            <label class="field wide">종목<select v-model.number="order.instrumentId" required>
              <option :value="0" disabled>{{ instruments.length ? '선택 (투자 종목 메뉴의 관심·허용 종목)' : '등록된 종목 없음' }}</option>
              <option v-for="i in instruments" :key="i.instrumentId" :value="i.instrumentId">{{ i.displayName }} ({{ i.symbol }}, {{ i.marketCode }})</option>
            </select></label>
            <label class="field">구분<select v-model="order.side"><option value="BUY">매수</option><option value="SELL">매도</option></select></label>
            <label v-if="order.side === 'BUY'" class="field">매수 금액 (원)<input v-model.number="order.amount" type="number" min="1" step="10000" required /></label>
            <template v-else>
              <label class="field check"><input v-model="order.sellAll" type="checkbox" /> 전량 매도</label>
              <label v-if="!order.sellAll" class="field">매도 수량 (주)<input v-model.number="order.quantity" type="number" min="1" step="1" required /></label>
            </template>
            <label class="field">가격 방식<select disabled><option>그날 시가</option></select></label>
          </div>
          <div class="form-actions"><button type="submit" :disabled="notReady || saving">{{ notReady ? '예약 잠김 (6단계)' : saving ? '예약 중' : '주문 예약' }}</button></div>
        </form>
      </section>
    </div>

    <section class="panel">
      <div class="panel-heading"><h2>운용 계획 목록</h2><button class="secondary" :disabled="loading" @click="load">새로고침</button></div>
      <div v-if="notReady" class="empty-state"><strong>서버 기능 준비 전</strong></div>
      <div v-else-if="plans.length === 0" class="empty-state"><strong>저장된 운용 계획이 없습니다.</strong></div>
      <div v-else class="table-wrap">
        <table class="data">
          <thead><tr><th>모드</th><th>전략</th><th>시작일</th><th>종료일</th><th class="num">투자금</th><th class="num">손실 한도</th><th>상태</th><th>중지 사유</th><th></th></tr></thead>
          <tbody>
            <tr v-for="p in plans" :key="p.planId">
              <td><span class="badge" :class="p.mode === 'LIVE' ? 'bad' : ''">{{ p.mode }}</span></td><td><code>{{ p.strategyCode }}</code> v{{ p.strategyVersion }}</td>
              <td>{{ p.startDate }}</td><td>{{ p.endDate ?? '중지할 때까지' }}</td><td class="num">{{ won(p.investmentAmount) }}</td>
              <td class="num">{{ p.lossLimitRate != null ? '−' + percent(p.lossLimitRate, 0) : '-' }}</td>
              <td><span class="badge" :class="planTone[p.status]">{{ planLabel[p.status] }}</span></td><td class="wrap">{{ p.stopReason ?? '-' }}</td>
              <td><button v-if="p.status === 'ACTIVE' || p.status === 'SCHEDULED'" class="small danger" @click="stopPlan(p)">중지</button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="panel">
      <h2>수동 주문 예약 목록</h2>
      <div v-if="notReady" class="empty-state"><strong>서버 기능 준비 전</strong></div>
      <div v-else-if="orders.length === 0" class="empty-state"><strong>예약된 주문이 없습니다.</strong></div>
      <div v-else class="table-wrap">
        <table class="data">
          <thead><tr><th>예약일</th><th>모드</th><th>종목</th><th>구분</th><th class="num">금액·수량</th><th>상태</th><th>실패 사유</th><th></th></tr></thead>
          <tbody>
            <tr v-for="o in orders" :key="o.requestId">
              <td>{{ o.scheduledDate }}</td><td><span class="badge" :class="o.mode === 'LIVE' ? 'bad' : ''">{{ o.mode }}</span></td><td>{{ o.displayName }} <code>{{ o.symbol }}</code></td>
              <td>{{ o.side === 'BUY' ? '매수' : '매도' }}</td><td class="num">{{ o.side === 'BUY' ? won(o.amount) : o.sellAll ? '전량' : `${number(o.quantity)}주` }}</td>
              <td><span class="badge" :class="orderTone[o.status]">{{ orderLabel[o.status] }}</span></td><td class="wrap">{{ o.failureReason ?? '-' }}</td>
              <td><button v-if="o.status === 'SCHEDULED' && o.scheduledDate > today" class="small secondary" @click="cancelOrder(o)">취소</button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import {
  errorMessage, instrumentApi, isNotReady, orderRequestApi, planApi, strategyApi, unwrap,
  type Instrument, type InvestmentPlan, type OrderRequest, type StrategyVersion, type TradeMode,
} from '@/api'
import { idempotencyKey, kstDate, number, percent, won } from '@/utils/format'

/**
 * 매매 예약(D4). LIVE는 10단계 전까지 화면에서 고를 수 없고 서버도 거부합니다.
 * 저장 전 확인 창을 띄우고, 같은 요청이 두 번 저장되지 않도록 멱등 키를 함께 보냅니다.
 */
const today = kstDate(0)
const tomorrow = kstDate(1)
const planLabel: Record<string, string> = { SCHEDULED: '시작 대기', ACTIVE: '진행 중', STOPPED: '중지', ENDED: '종료' }
const planTone: Record<string, string> = { SCHEDULED: 'info', ACTIVE: 'ok', STOPPED: 'warn', ENDED: '' }
const orderLabel: Record<string, string> = { SCHEDULED: '예약', EXECUTED: '체결', FAILED: '실패', CANCELLED: '취소' }
const orderTone: Record<string, string> = { SCHEDULED: 'info', EXECUTED: 'ok', FAILED: 'bad', CANCELLED: 'warn' }

const strategies = ref<StrategyVersion[]>([])
const instruments = ref<Instrument[]>([])
const plans = ref<InvestmentPlan[]>([])
const orders = ref<OrderRequest[]>([])
const notReady = ref(false)
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const activeStrategies = computed(() => strategies.value.filter(s => s.enabled && s.executionMode === 'PAPER'))

const plan = reactive({ mode: 'PAPER' as TradeMode, strategyKey: '', startDate: '', endDate: '', investmentAmount: null as number | null, lossLimitPercent: null as number | null })
const order = reactive({ mode: 'PAPER' as TradeMode, scheduledDate: '', instrumentId: 0, side: 'BUY' as 'BUY' | 'SELL', amount: null as number | null, quantity: null as number | null, sellAll: false })

async function load() {
  loading.value = true; error.value = ''
  try {
    const [s, i] = await Promise.all([strategyApi.list(), instrumentApi.list({})])
    strategies.value = unwrap(s)
    instruments.value = unwrap(i).filter(x => x.enabled && x.watchState !== 'EXCLUDE')
  } catch (e) { error.value = errorMessage(e) }
  try {
    const [p, o] = await Promise.all([planApi.list(), orderRequestApi.list()])
    plans.value = unwrap(p); orders.value = unwrap(o); notReady.value = false
  } catch (e) { if (isNotReady(e)) notReady.value = true; else error.value = errorMessage(e) }
  loading.value = false
}

async function submitPlan() {
  if (plan.mode !== 'PAPER') { error.value = 'LIVE는 10단계 전까지 쓸 수 없습니다.'; return }
  const [code, version] = plan.strategyKey.split('#')
  const text = `운용 계획을 저장할까요?\n\n모드: ${plan.mode}\n전략: ${code} v${version}\n시작일: ${plan.startDate}\n종료일: ${plan.endDate || '중지할 때까지'}\n투자금: ${won(plan.investmentAmount)}\n손실 한도: ${plan.lossLimitPercent ? '−' + plan.lossLimitPercent + '%' : '없음'}`
  if (!window.confirm(text)) return
  saving.value = true; error.value = ''
  try {
    await planApi.create({ idempotencyKey: idempotencyKey(), mode: plan.mode, strategyCode: code, strategyVersion: Number(version), startDate: plan.startDate, endDate: plan.endDate || null, investmentAmount: plan.investmentAmount ?? 0, lossLimitRate: plan.lossLimitPercent ? plan.lossLimitPercent / 100 : null })
    await load()
  } catch (e) { error.value = errorMessage(e) } finally { saving.value = false }
}

async function submitOrder() {
  if (order.mode !== 'PAPER') { error.value = 'LIVE는 10단계 전까지 쓸 수 없습니다.'; return }
  const item = instruments.value.find(i => i.instrumentId === order.instrumentId)
  const what = order.side === 'BUY' ? `매수 ${won(order.amount)} (수량 = 내림(금액 ÷ 그날 시가))` : order.sellAll ? '전량 매도' : `매도 ${number(order.quantity)}주`
  if (!window.confirm(`수동 주문을 예약할까요?\n\n모드: ${order.mode}\n날짜: ${order.scheduledDate} (그날 시가)\n종목: ${item?.displayName} (${item?.symbol})\n${what}`)) return
  saving.value = true; error.value = ''
  try {
    await orderRequestApi.create({ idempotencyKey: idempotencyKey(), mode: order.mode, scheduledDate: order.scheduledDate, instrumentId: order.instrumentId, side: order.side, amount: order.side === 'BUY' ? order.amount : null, quantity: order.side === 'SELL' && !order.sellAll ? order.quantity : null, sellAll: order.side === 'SELL' && order.sellAll, priceType: 'OPEN' })
    await load()
  } catch (e) { error.value = errorMessage(e) } finally { saving.value = false }
}

async function stopPlan(p: InvestmentPlan) {
  if (!window.confirm(`${p.strategyCode} v${p.strategyVersion} 운용 계획을 중지할까요? 이후 자동 판단·매매를 하지 않습니다.`)) return
  try { await planApi.stop(p.planId); await load() } catch (e) { error.value = errorMessage(e) }
}
async function cancelOrder(o: OrderRequest) {
  if (!window.confirm(`${o.scheduledDate} ${o.displayName} 주문 예약을 취소할까요?`)) return
  try { await orderRequestApi.cancel(o.requestId); await load() } catch (e) { error.value = errorMessage(e) }
}
onMounted(load)
</script>
<style scoped>
.stop-bar { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
.stop-bar .muted { margin: 4px 0 0; }
.stop-bar button:disabled { cursor: not-allowed; }
.hint { margin: 10px 0 0; color: var(--muted); font-size: 11px; line-height: 1.6; }
.field.check { flex-direction: row; display: flex; align-items: center; gap: 6px; padding-top: 18px; }
.panel-heading { gap: 16px; }
button[type="submit"]:disabled { cursor: not-allowed; }
</style>
