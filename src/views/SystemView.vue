<template>
  <div class="view-stack">
    <section class="panel">
      <div class="panel-heading">
        <div><h2>운영 설정과 상태</h2><p class="muted">서버가 실제 설정과 DB를 확인한 값입니다. 키·토큰 같은 비밀값은 보여 주지 않습니다. 설정 변경은 서버 설정 파일에서만 합니다.</p></div>
        <button class="secondary" :disabled="loading" @click="load">{{ loading ? '불러오는 중' : '새로고침' }}</button>
      </div>
      <p v-if="error" class="error">{{ error }}</p>
      <dl v-else-if="status" class="status-list">
        <div><dt>실행 모드</dt><dd><span class="badge">{{ status.executionMode }}</span></dd></div>
        <div><dt>자동 실행</dt><dd>{{ status.executionEnabled ? '켜짐' : '꺼짐' }}</dd></div>
        <div><dt>토스 연동 설정</dt><dd>{{ status.tossEnabled ? '켜짐' : '꺼짐' }}</dd></div>
        <div><dt>토스 키</dt><dd>{{ status.tossConfigured ? '설정됨 (연결 여부는 호출해야 알 수 있음)' : '없음' }}</dd></div>
        <div><dt>토스 호출 간격</dt><dd>{{ number(status.tossMinRequestIntervalMillis) }}ms</dd></div>
        <div><dt>과거 일봉 수집 기간</dt><dd>최근 {{ status.marketDataHistoryYears }}년</dd></div>
        <div><dt>DB 연결</dt><dd><span class="badge" :class="status.databaseReachable ? 'ok' : 'bad'">{{ status.databaseReachable ? '정상' : '연결 실패' }}</span></dd></div>
        <div><dt>DB 시간대</dt><dd>{{ status.databaseTimeZone ?? '-' }}</dd></div>
        <div><dt>DB 시각</dt><dd>{{ dateTime(status.databaseTime) }}</dd></div>
        <div><dt>서버 시각(KST)</dt><dd>{{ dateTime(status.serverTime) }}</dd></div>
      </dl>
    </section>

    <section class="panel">
      <h2>AI 사용량</h2>
      <p class="muted">AI 분석은 아직 연결되지 않았습니다(8단계). 월간 호출 한도를 넘으면 신규 매매를 멈추는 규칙은 4단계에서 구현합니다.</p>
      <div v-if="status" class="metric-grid ai">
        <article class="metric"><small>이번 달 호출</small><strong>{{ number(status.aiCallsThisMonth) }}회</strong></article>
        <article class="metric"><small>월간 한도</small><strong>{{ status.aiMonthlyCallLimit > 0 ? number(status.aiMonthlyCallLimit) + '회' : '미설정 (0)' }}</strong></article>
      </div>
      <div v-if="usage.length === 0" class="empty-state"><strong>최근 30일 AI 사용 기록이 없습니다.</strong></div>
      <div v-else class="table-wrap">
        <table class="data">
          <thead><tr><th>날짜</th><th>제공자</th><th class="num">호출</th><th class="num">입력 토큰</th><th class="num">출력 토큰</th><th class="num">추정 비용</th></tr></thead>
          <tbody><tr v-for="u in usage" :key="u.usageDate + u.providerCode"><td>{{ u.usageDate }}</td><td>{{ u.providerCode }}</td><td class="num">{{ number(u.callCount) }}</td><td class="num">{{ number(u.inputTokens) }}</td><td class="num">{{ number(u.outputTokens) }}</td><td class="num">{{ u.estimatedCost ?? '-' }}</td></tr></tbody>
        </table>
      </div>
    </section>

    <section class="panel">
      <h2>전체 중지</h2>
      <p class="muted">예약 실행과 주문을 한 번에 멈추는 스위치는 4단계(실행 안전장치)에서 만듭니다. 지금은 자동 실행 기능 자체가 없어 멈출 대상이 없습니다.</p>
    </section>
  </div>
</template>
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { adminApi, errorMessage, unwrap, type AiUsageDaily, type SystemStatus } from '@/api'
import { dateTime, number } from '@/utils/format'

/** 시스템 관리: 실제 설정·DB 상태와 최근 30일 AI 사용량(KST 날짜). */
const status = ref<SystemStatus | null>(null)
const usage = ref<AiUsageDaily[]>([])
const loading = ref(false)
const error = ref('')

function kstDate(offsetDays: number) {
  const d = new Date(Date.now() + 9 * 3600_000 - offsetDays * 86_400_000)
  return d.toISOString().slice(0, 10)
}
async function load() {
  loading.value = true; error.value = ''
  try {
    const [s, u] = await Promise.all([adminApi.status(), adminApi.aiUsage(kstDate(30), kstDate(0))])
    status.value = unwrap(s); usage.value = unwrap(u)
  } catch (e) { error.value = errorMessage(e) } finally { loading.value = false }
}
onMounted(load)
</script>
<style scoped>
.panel-heading { gap: 16px; } .panel-heading button { flex-shrink: 0; }
.metric-grid.ai { grid-template-columns: repeat(2, minmax(0, 200px)); margin-top: 8px; }
</style>
