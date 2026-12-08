<template>
  <div class="view-stack">
    <p v-if="error" class="error">{{ error }}</p>

    <template v-if="roadmap">
      <div class="metric-grid">
        <section class="panel metric"><small>전체 완료</small><strong>{{ pct(roadmap.total) }}% ({{ roadmap.total.done }}/{{ roadmap.total.total }})</strong><span>검증까지 끝난 항목 기준</span></section>
        <section class="panel metric"><small>현재 단계</small><strong>{{ current ? `${current.id}단계` : '—' }}</strong><span>{{ current?.title ?? '로드맵에 현재 표시가 없습니다' }}</span></section>
        <section class="panel metric"><small>설계 완료</small><strong>{{ sum('design').done }}/{{ sum('design').total }}</strong><span>전 단계 합계</span></section>
        <section class="panel metric"><small>개발·검증 완료</small><strong>{{ devAndVerify.done }}/{{ devAndVerify.total }}</strong><span>전 단계 합계</span></section>
      </div>

      <section class="panel">
        <div class="panel-heading">
          <div><h2>현재 위치</h2><p class="muted">{{ roadmap.currentPosition || '로드맵 문서에 "현재 위치"가 없습니다.' }}</p></div>
          <button :disabled="loading" @click="load">{{ loading ? '불러오는 중...' : '새로고침' }}</button>
        </div>
        <div class="stage-bar" aria-hidden="true">
          <i v-for="s in roadmap.stages" :key="s.id" :title="`${s.id}단계 ${stageCount(s).done}/${stageCount(s).total}`"
             :style="{ flex: Math.max(stageCount(s).total, 1), background: `linear-gradient(90deg, var(--blue) ${pct(stageCount(s))}%, #dfe5ee 0)` }"></i>
        </div>
      </section>

      <section class="panel">
        <div class="panel-heading">
          <div><h2>단계별 체크리스트</h2><p class="muted">단계를 누르면 항목이 펼쳐집니다. 체크는 로드맵 문서에서만 바꿉니다.</p></div>
          <span class="source">docs/03-roadmap.md · {{ modifiedAt }}</span>
        </div>
        <div class="stage-list">
          <details v-for="s in roadmap.stages" :key="s.id" class="stage" :class="{ current: s.current }" :open="s.current">
            <summary>
              <span class="stage-no">{{ s.id }}단계</span>
              <span class="stage-title">{{ s.title }}</span>
              <span class="mini">
                <span v-for="k in kinds" :key="k.key">{{ k.label }} {{ s[k.key].done }}/{{ s[k.key].total }}
                  <span class="bar"><i :style="{ width: pct(s[k.key]) + '%' }"></i></span>
                </span>
              </span>
              <span class="status" :class="statusOf(s).cls">{{ statusOf(s).label }}</span>
            </summary>
            <div class="stage-body">
              <div v-for="(sec, i) in s.sections" :key="i">
                <h4>{{ sec.title }}</h4>
                <ul>
                  <li v-for="(it, j) in sec.items" :key="j" :class="{ done: it.done }">
                    <span class="box" :aria-label="it.done ? '완료' : '미완료'">{{ it.done ? '✓' : '' }}</span>
                    <span><template v-for="(part, p) in splitCode(it.text)" :key="p"><code v-if="part.code">{{ part.text }}</code><template v-else>{{ part.text }}</template></template><span v-if="it.doneDate" class="date">{{ it.doneDate }}</span></span>
                  </li>
                </ul>
              </div>
            </div>
          </details>
        </div>
      </section>
    </template>

    <section v-else-if="!error" class="panel"><p class="muted">불러오는 중...</p></section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { roadmapApi, type Roadmap, type RoadmapCount, type RoadmapStage } from '@/api'

/**
 * 개발 진행 현황. 백엔드가 로드맵 문서를 읽어 주는 값을 그대로 보여 주며 화면에서 수정하지 않습니다.
 * 응답이 없으면 예시 값 대신 오류를 보여 줍니다.
 */
type CountKey = 'design' | 'development' | 'verification'
const kinds: { key: CountKey; label: string }[] = [
  { key: 'design', label: '설계' }, { key: 'development', label: '개발' }, { key: 'verification', label: '검증' },
]
const roadmap = ref<Roadmap | null>(null)
const loading = ref(false)
const error = ref('')

const current = computed(() => roadmap.value?.stages.find(s => s.current) ?? null)
const modifiedAt = computed(() => roadmap.value ? new Date(roadmap.value.documentModifiedAt).toLocaleString('ko-KR') : '')
const pct = (c: RoadmapCount) => c.total ? Math.round(c.done / c.total * 100) : 0
const sum = (k: CountKey) => (roadmap.value?.stages ?? []).reduce((a, s) => ({ done: a.done + s[k].done, total: a.total + s[k].total }), { done: 0, total: 0 })
const devAndVerify = computed(() => { const d = sum('development'), v = sum('verification'); return { done: d.done + v.done, total: d.total + v.total } })
const stageCount = (s: RoadmapStage) => kinds.reduce((a, k) => ({ done: a.done + s[k.key].done, total: a.total + s[k.key].total }), { done: 0, total: 0 })

function statusOf(s: RoadmapStage) {
  const c = stageCount(s)
  if (c.total && c.done === c.total) return { label: '완료', cls: 'ok' }
  if (s.current) return { label: '진행 중', cls: 'now' }
  return c.done ? { label: '일부 완료', cls: '' } : { label: '미착수', cls: '' }
}

/** 문서의 `코드` 표기를 code 요소로 나눕니다. v-html을 쓰지 않아 문서 내용이 HTML로 해석되지 않습니다. */
function splitCode(text: string) {
  return text.split(/(`[^`]+`)/).filter(Boolean).map(t => t.startsWith('`') && t.endsWith('`') ? { text: t.slice(1, -1), code: true } : { text: t, code: false })
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await roadmapApi.get()
    if (!res.data.success || !res.data.data) throw new Error(res.data.error?.message ?? '응답이 비어 있습니다.')
    roadmap.value = res.data.data
  } catch (e: unknown) {
    const message = (e as { response?: { data?: { error?: { message?: string } } } }).response?.data?.error?.message
    error.value = message ?? '진행 현황을 불러오지 못했습니다. stock-be 실행 상태를 확인하세요.'
  } finally {
    loading.value = false
  }
}
onMounted(load)
</script>

<style scoped>
.panel-heading { gap: 16px; }
.panel-heading button { flex-shrink: 0; white-space: nowrap; }
.stage-bar { display: flex; gap: 2px; height: 8px; margin-top: 16px; }
.stage-bar i { display: block; height: 100%; border-radius: 99px; }
.source { color: var(--muted); font-size: 11px; }
.stage-list { display: grid; gap: 8px; margin-top: 16px; }
.stage { border: 1px solid var(--line); border-radius: 11px; }
.stage.current { border-color: var(--blue); box-shadow: 0 0 0 2px #496fbd22; }
.stage summary { list-style: none; cursor: pointer; display: grid; grid-template-columns: 64px minmax(0, 1fr) 270px 74px; align-items: center; gap: 14px; padding: 13px 16px; font-size: 13px; }
.stage summary::-webkit-details-marker { display: none; }
.stage-no { font-weight: 700; color: #4b5a72; }
.mini { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; color: var(--muted); font-size: 10px; }
.mini > span { display: grid; gap: 4px; }
.bar { display: block; height: 6px; border-radius: 99px; background: #edf0f5; overflow: hidden; }
.bar i { display: block; height: 100%; background: var(--blue); }
.status { justify-self: end; padding: 3px 9px; border-radius: 99px; font-size: 10px; font-weight: 700; color: #5d6a80; background: #eef1f5; }
.status.ok { color: #1f8a5b; background: #e4f5ec; }
.status.now { color: #b7791f; background: #fff3dc; }
.stage-body { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; padding: 4px 16px 16px; }
.stage-body > div { min-width: 0; }
.stage-body li > span:last-child { min-width: 0; overflow-wrap: anywhere; }
.stage-body h4 { margin: 8px 0; color: var(--muted); font-size: 11px; }
.stage-body ul { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
.stage-body li { display: grid; grid-template-columns: 18px 1fr; gap: 6px; font-size: 12px; line-height: 1.5; }
.stage-body li.done { color: #5d6a80; }
.box { width: 14px; height: 14px; margin-top: 2px; display: grid; place-items: center; border: 1.5px solid #b8c3d6; border-radius: 4px; color: white; font-size: 10px; }
li.done .box { border-color: #1f8a5b; background: #1f8a5b; }
.date { margin-left: 5px; color: #98a2b3; font-size: 10px; }
code { padding: 1px 4px; border-radius: 4px; background: #f1f4f9; font-size: 11px; }
@media (max-width: 900px) { .stage summary { grid-template-columns: 56px 1fr 74px; } .mini { display: none; } .stage-body { grid-template-columns: 1fr; } }
</style>
