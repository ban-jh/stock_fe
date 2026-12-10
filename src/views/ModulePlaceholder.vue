<template>
  <section class="panel">
    <p class="eyebrow">AIM MODULE · 예정</p><h2>{{ title }}</h2><p class="muted">{{ description }}</p>
    <div class="empty-state"><strong>아직 만들지 않은 화면입니다.</strong><span>{{ stage }}</span><span>데이터가 생기기 전에는 예시 숫자나 가짜 데이터를 보여 주지 않습니다.</span></div>
  </section>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

/** 백엔드가 아직 없는 메뉴. 라우트 메타의 설명과 데이터가 생기는 단계를 보여 줍니다. */
const route = useRoute()
const title = computed(() => String(route.meta.title ?? 'AIM 모듈'))
const description = computed(() => String(route.meta.description ?? ''))
const stage = computed(() => String(route.meta.stage ?? ''))
</script>
