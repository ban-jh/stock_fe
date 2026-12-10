<template>
  <div class="view-stack">
    <section class="panel">
      <div class="panel-heading">
        <div><h2>투자 종목 목록</h2><p class="muted">자동 매매가 고를 수 있는 종목의 관심·허용·제외 상태를 관리합니다. 시스템이 종목을 추천하지 않으며, 실제 매수 대상은 전략의 선정 규칙이 데이터에서 뽑습니다.</p></div>
        <button class="secondary" :disabled="loading" @click="load">{{ loading ? '불러오는 중' : '새로고침' }}</button>
      </div>
      <div class="toolbar">
        <label class="field">시장<select v-model="filter.marketCode" @change="load"><option value="">전체</option><option value="KR">국내(KR)</option><option value="US">미국(US)</option></select></label>
        <label class="field">상태<select v-model="filter.watchState" @change="load"><option value="">전체</option><option value="WATCH">관심</option><option value="ALLOW">허용</option><option value="EXCLUDE">제외</option></select></label>
        <label class="field">검색<input v-model.trim="keyword" placeholder="종목코드·이름" /></label>
      </div>
      <p v-if="error" class="error">{{ error }}</p>
      <div v-else-if="!loading && rows.length === 0" class="empty-state"><strong>등록된 종목이 없습니다.</strong><span>아래에서 종목을 직접 등록할 수 있습니다.</span></div>
      <div v-else class="table-wrap">
        <table class="data">
          <thead><tr><th>시장</th><th>종류</th><th>종목코드</th><th>종목명</th><th>상태</th><th>사용</th><th>메모</th><th>변경일</th><th>상태 변경</th></tr></thead>
          <tbody>
            <tr v-for="row in filtered" :key="row.instrumentId">
              <td>{{ row.marketCode }}</td><td>{{ row.assetType }}</td><td><code>{{ row.symbol }}</code></td><td>{{ row.displayName }}</td>
              <td><span class="badge" :class="stateTone(row.watchState)">{{ watchStateLabel[row.watchState] }}</span></td>
              <td>{{ row.enabled ? '사용' : '중지' }}</td><td class="memo wrap">{{ row.memo || '-' }}</td><td>{{ dateTime(row.updatedAt) }}</td>
              <td class="actions">
                <select :value="row.watchState" :disabled="savingId === row.instrumentId" aria-label="상태 선택" @change="changeState(row, ($event.target as HTMLSelectElement).value as WatchState, row.enabled)">
                  <option value="WATCH">관심</option><option value="ALLOW">허용</option><option value="EXCLUDE">제외</option>
                </select>
                <button class="small secondary" :disabled="savingId === row.instrumentId" @click="changeState(row, row.watchState, !row.enabled)">{{ row.enabled ? '중지' : '사용' }}</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="panel">
      <h2>종목 등록</h2>
      <p class="muted">종목코드는 국내는 6자리(예: 005930), 미국은 티커(예: AAPL)입니다. 같은 시장에 같은 종목코드는 한 번만 등록됩니다.</p>
      <form class="form-grid" @submit.prevent="create">
        <label class="field">시장<select v-model="form.marketCode"><option value="KR">국내(KR)</option><option value="US">미국(US)</option></select></label>
        <label class="field">종류<select v-model="form.assetType"><option value="STOCK">주식</option><option value="ETF">ETF</option></select></label>
        <label class="field">종목코드<input v-model.trim="form.symbol" required maxlength="20" /></label>
        <label class="field">종목명<input v-model.trim="form.displayName" required maxlength="100" /></label>
        <label class="field">상태<select v-model="form.watchState"><option value="WATCH">관심</option><option value="ALLOW">허용</option><option value="EXCLUDE">제외</option></select></label>
        <label class="field wide">메모<input v-model.trim="form.memo" maxlength="255" placeholder="선택" /></label>
        <div class="form-actions wide"><button type="submit" :disabled="creating">{{ creating ? '등록 중' : '등록' }}</button></div>
      </form>
      <p v-if="createError" class="error">{{ createError }}</p>
      <p v-if="createdNote" class="success-note">{{ createdNote }}</p>
    </section>
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { errorMessage, instrumentApi, unwrap, type CreateInstrument, type Instrument, type WatchState } from '@/api'
import { dateTime, stateTone, watchStateLabel } from '@/utils/format'

/** 종목 관심·허용·제외 목록. 서버의 instruments API만 사용합니다. */
const rows = ref<Instrument[]>([])
const loading = ref(false)
const error = ref('')
const filter = reactive({ marketCode: '', watchState: '' })
const keyword = ref('')
const savingId = ref<number | null>(null)
const filtered = computed(() => {
  const k = keyword.value.toLowerCase()
  return k ? rows.value.filter(r => r.symbol.toLowerCase().includes(k) || r.displayName.toLowerCase().includes(k)) : rows.value
})

async function load() {
  loading.value = true; error.value = ''
  try {
    rows.value = unwrap(await instrumentApi.list({ marketCode: filter.marketCode || undefined, watchState: filter.watchState || undefined }))
  } catch (e) { error.value = errorMessage(e) } finally { loading.value = false }
}

async function changeState(row: Instrument, watchState: WatchState, enabled: boolean) {
  savingId.value = row.instrumentId; error.value = ''
  try {
    const updated = unwrap(await instrumentApi.updateState(row.instrumentId, { watchState, enabled }))
    rows.value = rows.value.map(r => r.instrumentId === updated.instrumentId ? updated : r)
  } catch (e) { error.value = errorMessage(e); await load() } finally { savingId.value = null }
}

const emptyForm = (): CreateInstrument => ({ marketCode: 'KR', assetType: 'STOCK', symbol: '', displayName: '', watchState: 'WATCH', memo: '' })
const form = reactive<CreateInstrument>(emptyForm())
const creating = ref(false)
const createError = ref('')
const createdNote = ref('')
async function create() {
  creating.value = true; createError.value = ''; createdNote.value = ''
  try {
    const created = unwrap(await instrumentApi.create({ ...form, symbol: form.symbol.toUpperCase(), memo: form.memo || null }))
    createdNote.value = `${created.displayName}(${created.symbol})을 등록했습니다.`
    Object.assign(form, emptyForm())
    await load()
  } catch (e) { createError.value = errorMessage(e) } finally { creating.value = false }
}

onMounted(load)
</script>
<style scoped>
.actions { display: flex; gap: 6px; align-items: center; white-space: nowrap; }
.actions select { padding: 5px 6px; border: 1px solid #d5dce7; border-radius: 6px; font: inherit; font-size: 11px; }
.memo { max-width: 220px; overflow-wrap: anywhere; color: var(--muted); }
.panel-heading { gap: 16px; } .panel-heading button { flex-shrink: 0; }
</style>
