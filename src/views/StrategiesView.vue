<template>
  <div class="view-stack">
    <section class="panel">
      <div class="panel-heading">
        <div><h2>전략 버전</h2><p class="muted">전략은 덮어쓰지 않고 새 버전으로 저장합니다. 같은 전략 코드에서 PAPER 버전 하나만 활성화할 수 있으며, 새 버전은 항상 비활성 상태로 등록됩니다.</p></div>
        <button class="secondary" :disabled="loading" @click="load">{{ loading ? '불러오는 중' : '새로고침' }}</button>
      </div>
      <p v-if="error" class="error">{{ error }}</p>
      <div v-else-if="!loading && rows.length === 0" class="empty-state"><strong>등록된 전략이 없습니다.</strong><span>아래에서 첫 전략 버전을 등록하세요. 전략 설정 항목은 3-1단계 백테스트 설계(docs/설계/04-backtest.md)를 따릅니다.</span></div>
      <div v-else class="table-wrap">
        <table class="data">
          <thead><tr><th>전략 코드</th><th class="num">버전</th><th>이름</th><th>모드</th><th>상태</th><th>등록일</th><th></th></tr></thead>
          <tbody>
            <tr v-for="row in rows" :key="row.strategyId" class="clickable" :class="{ selected: selected?.strategyId === row.strategyId }" @click="selected = row">
              <td><code>{{ row.strategyCode }}</code></td><td class="num">v{{ row.versionNo }}</td><td>{{ row.strategyName }}</td>
              <td><span class="badge">{{ row.executionMode }}</span></td>
              <td><span class="badge" :class="row.enabled ? 'ok' : ''">{{ row.enabled ? '활성' : '비활성' }}</span></td>
              <td>{{ dateTime(row.createdAt) }}</td>
              <td><button v-if="!row.enabled && row.executionMode === 'PAPER'" class="small" :disabled="activating" @click.stop="activate(row)">활성화</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="actionNote" class="success-note">{{ actionNote }}</p>
    </section>

    <div class="split">
      <section class="panel">
        <h2>선택한 버전 설정</h2>
        <p v-if="!selected" class="muted">위 표에서 버전을 누르면 저장된 설정(JSON)이 보입니다.</p>
        <template v-else>
          <p class="muted"><code>{{ selected.strategyCode }}</code> v{{ selected.versionNo }} · {{ selected.strategyName }}</p>
          <pre class="json">{{ pretty(selected.configJson) }}</pre>
          <div class="form-actions"><button class="secondary" @click="copyToForm(selected)">이 설정으로 새 버전 작성</button></div>
        </template>
      </section>

      <section class="panel">
        <h2>새 버전 등록</h2>
        <form @submit.prevent="create">
          <div class="form-grid">
            <label class="field">전략 코드<input v-model.trim="form.strategyCode" required maxlength="50" placeholder="예: MOMENTUM_KR" /></label>
            <label class="field">버전 번호<input v-model.number="form.versionNo" type="number" min="1" required /></label>
            <label class="field wide">전략 이름<input v-model.trim="form.strategyName" required maxlength="100" /></label>
            <label class="field wide">설정 JSON<textarea v-model="form.configText" rows="10" spellcheck="false" required /></label>
          </div>
          <div class="form-actions"><button type="submit" :disabled="creating">{{ creating ? '등록 중' : '비활성 PAPER 버전으로 등록' }}</button></div>
        </form>
        <p v-if="createError" class="error">{{ createError }}</p>
      </section>
    </div>
  </div>
</template>
<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { errorMessage, strategyApi, unwrap, type StrategyVersion } from '@/api'
import { dateTime } from '@/utils/format'

/** 전략 버전 조회·등록·PAPER 활성화. 기존 버전 수정 기능은 의도적으로 두지 않습니다. */
const rows = ref<StrategyVersion[]>([])
const loading = ref(false)
const error = ref('')
const selected = ref<StrategyVersion | null>(null)
const activating = ref(false)
const actionNote = ref('')

async function load() {
  loading.value = true; error.value = ''
  try {
    rows.value = unwrap(await strategyApi.list())
    if (selected.value) selected.value = rows.value.find(r => r.strategyId === selected.value?.strategyId) ?? null
  } catch (e) { error.value = errorMessage(e) } finally { loading.value = false }
}

async function activate(row: StrategyVersion) {
  if (!window.confirm(`${row.strategyCode} v${row.versionNo}을 활성화할까요? 같은 전략의 다른 활성 버전은 꺼집니다. (PAPER 모드)`)) return
  activating.value = true; actionNote.value = ''; error.value = ''
  try {
    unwrap(await strategyApi.activate(row.strategyCode, row.versionNo))
    actionNote.value = `${row.strategyCode} v${row.versionNo}을 활성화했습니다.`
    await load()
  } catch (e) { error.value = errorMessage(e) } finally { activating.value = false }
}

function pretty(json: string) {
  try { return JSON.stringify(JSON.parse(json), null, 2) } catch { return json }
}

const form = reactive({ strategyCode: '', versionNo: 1, strategyName: '', configText: '{\n}' })
const creating = ref(false)
const createError = ref('')

function copyToForm(row: StrategyVersion) {
  const max = Math.max(...rows.value.filter(r => r.strategyCode === row.strategyCode).map(r => r.versionNo))
  Object.assign(form, { strategyCode: row.strategyCode, versionNo: max + 1, strategyName: row.strategyName, configText: pretty(row.configJson) })
}

async function create() {
  createError.value = ''; actionNote.value = ''
  let config: Record<string, unknown>
  try {
    const parsed = JSON.parse(form.configText)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error()
    config = parsed
  } catch { createError.value = '설정은 { } 로 감싼 JSON 객체여야 합니다.'; return }
  creating.value = true
  try {
    const created = unwrap(await strategyApi.create({ strategyCode: form.strategyCode, versionNo: form.versionNo, strategyName: form.strategyName, config }))
    actionNote.value = `${created.strategyCode} v${created.versionNo}을 비활성 PAPER 버전으로 등록했습니다.`
    await load()
    selected.value = rows.value.find(r => r.strategyId === created.strategyId) ?? null
  } catch (e) { createError.value = errorMessage(e) } finally { creating.value = false }
}

onMounted(load)
</script>
<style scoped>.panel-heading { gap: 16px; } .panel-heading button { flex-shrink: 0; }</style>
