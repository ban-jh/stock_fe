<template>
  <div class="view-stack">
    <section class="panel">
      <div class="panel-heading">
        <div><h2>실행 이력</h2><p class="muted">예약·수동 실행이 언제, 어떤 전략 버전으로, 어떤 결과나 중단 사유로 끝났는지 기록합니다. 자동 매매 실행은 4~6단계에서 만들어지므로 그 전에는 기록이 없습니다.</p></div>
        <div class="head-actions">
          <label class="field">표시 개수<select v-model.number="limit" @change="load"><option :value="50">50</option><option :value="100">100</option><option :value="200">200</option></select></label>
          <button class="secondary" :disabled="loading" @click="load">{{ loading ? '불러오는 중' : '새로고침' }}</button>
        </div>
      </div>
      <p v-if="error" class="error">{{ error }}</p>
      <div v-else-if="!loading && rows.length === 0" class="empty-state"><strong>실행 기록이 없습니다.</strong><span>PAPER 자동 실행(5·6단계)이 만들어지면 여기에 쌓입니다.</span></div>
      <div v-else class="table-wrap">
        <table class="data">
          <thead><tr><th>시작</th><th>종료</th><th>유형</th><th>모드</th><th>전략</th><th>상태</th><th>중단 사유</th></tr></thead>
          <tbody>
            <tr v-for="row in rows" :key="row.executionId" class="clickable" :class="{ selected: selected?.executionId === row.executionId }" @click="selected = row">
              <td>{{ dateTime(row.startedAt) }}</td><td>{{ dateTime(row.finishedAt) }}</td><td>{{ row.triggerType }}</td>
              <td><span class="badge">{{ row.executionMode }}</span></td><td><code>{{ row.strategyCode }}</code> v{{ row.strategyVersion }}</td>
              <td><span class="badge" :class="stateTone(row.status)">{{ row.status }}</span></td><td class="wrap">{{ row.stopReason || '-' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
    <section v-if="selected" class="panel">
      <h2>실행 상세</h2>
      <dl class="status-list">
        <div><dt>실행 ID</dt><dd><code>{{ selected.executionId }}</code></dd></div>
        <div><dt>멱등 키</dt><dd><code>{{ selected.idempotencyKey }}</code></dd></div>
      </dl>
      <pre class="json">{{ pretty(selected.summaryJson) }}</pre>
    </section>
  </div>
</template>
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { errorMessage, executionApi, unwrap, type ExecutionRecord } from '@/api'
import { dateTime, stateTone } from '@/utils/format'

/** 실행 이력 조회 전용 화면. 실행을 시작하는 기능은 없습니다. */
const rows = ref<ExecutionRecord[]>([])
const loading = ref(false)
const error = ref('')
const limit = ref(50)
const selected = ref<ExecutionRecord | null>(null)

async function load() {
  loading.value = true; error.value = ''
  try { rows.value = unwrap(await executionApi.recent(limit.value)) } catch (e) { error.value = errorMessage(e) } finally { loading.value = false }
}
function pretty(json: string | null) {
  if (!json) return '요약 없음'
  try { return JSON.stringify(JSON.parse(json), null, 2) } catch { return json }
}
onMounted(load)
</script>
<style scoped>
.panel-heading { gap: 16px; align-items: flex-start; }
.head-actions { display: flex; align-items: end; gap: 8px; flex-shrink: 0; }
</style>
