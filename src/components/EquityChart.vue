<template>
  <div class="chart">
    <div class="chart-head">
      <ul class="legend" aria-label="범례">
        <li><i class="swatch mine" />{{ mineLabel }}</li>
        <li v-if="hasBenchmark"><i class="swatch bench" />KOSPI</li>
        <li class="muted-note">시작일 = 100</li>
      </ul>
      <button class="small secondary" @click="showTable = !showTable">{{ showTable ? '차트 보기' : '표로 보기' }}</button>
    </div>
    <div v-if="!showTable" ref="box" class="plot" @mouseleave="hover = null">
      <svg :viewBox="`0 0 ${width} ${height}`" :width="width" :height="height" role="img" :aria-label="`${mineLabel}와 KOSPI 지수 비교 선 그래프`" @mousemove="move">
        <g class="grid">
          <line v-for="t in yTicks" :key="t" :x1="pad.l" :x2="width - pad.r" :y1="y(t)" :y2="y(t)" />
          <text v-for="t in yTicks" :key="'l' + t" :x="pad.l - 8" :y="y(t) + 4" text-anchor="end">{{ t }}</text>
          <text v-for="i in xTickIndexes" :key="'x' + i" :x="x(i)" :y="height - 8" text-anchor="middle">{{ rows[i].date.slice(2) }}</text>
        </g>
        <line class="base" :x1="pad.l" :x2="width - pad.r" :y1="y(100)" :y2="y(100)" />
        <path v-if="hasBenchmark" class="line bench" :d="path('bench')" />
        <path class="line mine" :d="path('mine')" />
        <g v-if="last">
          <text class="end-label" :x="width - pad.r + 6" :y="y(last.mine) + 4">{{ last.mine.toFixed(1) }}</text>
          <text v-if="last.bench != null" class="end-label" :x="width - pad.r + 6" :y="y(last.bench) + 4">{{ last.bench.toFixed(1) }}</text>
        </g>
        <g v-if="hover != null">
          <line class="cross" :x1="x(hover)" :x2="x(hover)" :y1="pad.t" :y2="height - pad.b" />
          <circle class="dot mine" :cx="x(hover)" :cy="y(rows[hover].mine)" r="4" />
          <circle v-if="rows[hover].bench != null" class="dot bench" :cx="x(hover)" :cy="y(rows[hover].bench!)" r="4" />
        </g>
      </svg>
      <div v-if="hover != null" class="tooltip" :style="{ left: Math.min(x(hover) + 12, width - 170) + 'px' }">
        <strong>{{ rows[hover].date }}</strong>
        <span><i class="swatch mine" />{{ mineLabel }} {{ rows[hover].mine.toFixed(2) }}</span>
        <span v-if="rows[hover].bench != null"><i class="swatch bench" />KOSPI {{ rows[hover].bench!.toFixed(2) }}</span>
      </div>
    </div>
    <div v-else class="table-wrap">
      <table class="data">
        <thead><tr><th>날짜</th><th class="num">{{ mineLabel }}</th><th class="num">KOSPI</th></tr></thead>
        <tbody><tr v-for="r in rows" :key="r.date"><td>{{ r.date }}</td><td class="num">{{ r.mine.toFixed(2) }}</td><td class="num">{{ r.bench?.toFixed(2) ?? '-' }}</td></tr></tbody>
      </table>
    </div>
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { EquityPoint } from '@/api'

/**
 * 내 자산과 KOSPI를 같은 시작점 100으로 맞춘 선 그래프(축 하나, 이중 축 금지).
 * 색: dataviz 기본 팔레트 1번(파랑)·2번(주황), 검증기 통과. KOSPI는 점선으로도 구분합니다.
 */
const props = withDefaults(defineProps<{ points: EquityPoint[]; mineLabel?: string }>(), { mineLabel: '내 자산' })
const box = ref<HTMLElement | null>(null)
const width = ref(640)
const height = 260
const pad = { t: 14, r: 46, b: 28, l: 44 }
const hover = ref<number | null>(null)
const showTable = ref(false)
let observer: ResizeObserver | undefined

const rows = computed(() => {
  const first = props.points.find(p => p.equity > 0)
  const firstBench = props.points.find(p => p.benchmark != null && p.benchmark > 0)?.benchmark ?? null
  if (!first) return []
  return props.points.map(p => ({
    date: p.tradeDate,
    mine: p.equity / first.equity * 100,
    bench: firstBench && p.benchmark != null ? p.benchmark / firstBench * 100 : null,
  }))
})
const hasBenchmark = computed(() => rows.value.some(r => r.bench != null))
const last = computed(() => rows.value[rows.value.length - 1])
const range = computed(() => {
  const values = rows.value.flatMap(r => r.bench == null ? [r.mine] : [r.mine, r.bench]).concat(100)
  const min = Math.floor(Math.min(...values) / 5) * 5
  const max = Math.ceil(Math.max(...values) / 5) * 5
  return { min, max: max === min ? min + 5 : max }
})
const yTicks = computed(() => {
  const { min, max } = range.value
  const step = Math.max(5, Math.ceil((max - min) / 4 / 5) * 5)
  const ticks: number[] = []
  for (let t = min; t <= max; t += step) ticks.push(t)
  return ticks
})
const xTickIndexes = computed(() => {
  const n = rows.value.length
  return n <= 1 ? [0] : [0, Math.floor((n - 1) / 2), n - 1]
})
function x(i: number) { const n = rows.value.length; return pad.l + (n <= 1 ? 0 : i * (width.value - pad.l - pad.r) / (n - 1)) }
function y(v: number) { const { min, max } = range.value; return pad.t + (max - v) * (height - pad.t - pad.b) / (max - min) }
function path(key: 'mine' | 'bench') {
  let d = ''
  rows.value.forEach((r, i) => {
    const v = r[key]
    if (v == null) return
    d += `${d ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`
  })
  return d
}
function move(event: MouseEvent) {
  const svg = event.currentTarget as SVGSVGElement
  const px = event.clientX - svg.getBoundingClientRect().left
  const n = rows.value.length
  if (n === 0) return
  const i = Math.round((px - pad.l) / Math.max(1, width.value - pad.l - pad.r) * (n - 1))
  hover.value = Math.min(n - 1, Math.max(0, i))
}
onMounted(() => {
  observer = new ResizeObserver(entries => { width.value = Math.max(320, Math.floor(entries[0].contentRect.width)) })
  if (box.value) observer.observe(box.value)
})
onUnmounted(() => observer?.disconnect())
</script>
<style scoped>
.chart { margin-top: 14px; --mine: #257de0; --bench: #f47230; }
.chart-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.legend { display: flex; flex-wrap: wrap; gap: 14px; margin: 0; padding: 0; list-style: none; font-size: 11px; color: #33435c; }
.legend li { display: flex; align-items: center; gap: 6px; } .muted-note { color: var(--muted); }
.swatch { display: inline-block; width: 14px; height: 3px; border-radius: 2px; background: var(--mine); } .swatch.bench { background: var(--bench); }
.plot { position: relative; margin-top: 8px; }
svg { display: block; overflow: visible; }
.grid line { stroke: #edf0f4; } .grid text, .end-label { fill: #778398; font-size: 10px; }
.base { stroke: #b8c3d6; stroke-dasharray: 3 3; }
.line { fill: none; stroke-width: 2; stroke-linejoin: round; } .line.mine { stroke: var(--mine); } .line.bench { stroke: var(--bench); stroke-dasharray: 6 3; }
.cross { stroke: #9aa6b8; }
.dot { stroke: white; stroke-width: 2; } .dot.mine { fill: var(--mine); } .dot.bench { fill: var(--bench); }
.tooltip { position: absolute; top: 8px; display: grid; gap: 4px; min-width: 150px; padding: 9px 11px; border: 1px solid var(--line); border-radius: 8px; background: white; box-shadow: 0 6px 18px #1b263818; font-size: 11px; pointer-events: none; }
.tooltip span { display: flex; align-items: center; gap: 6px; }
</style>
