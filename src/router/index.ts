import { createRouter, createWebHistory } from 'vue-router'

/**
 * HolyLifeView처럼 각 페이지를 독립된 View로 관리하고 공통 레이아웃을 부모로 둡니다.
 * 자식 라우트는 DefaultLayout 내부의 RouterView에 그려져 사이드바와 헤더를 공유합니다.
 */
export default createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      component: () => import('@/layouts/DefaultLayout.vue'),
      children: [
        { path: '', redirect: '/dashboard' },
        { path: 'dashboard', component: () => import('@/views/DashboardView.vue'), meta: { title: '대시보드' } },
        { path: 'progress', component: () => import('@/views/ProgressView.vue'), meta: { title: '진행 현황' } },
        { path: 'portfolio', component: () => import('@/views/ModulePlaceholder.vue'), meta: { title: '투자 현황', description: '보유 종목, 평가·실현 손익, 거래 내역을 PAPER/LIVE로 나눠 봅니다.', stage: 'PAPER 데이터는 5단계(PAPER 실행), 토스 계좌(LIVE) 조회는 7단계, LIVE 주문분은 10단계에 생깁니다.' } },
        { path: 'orders', component: () => import('@/views/ModulePlaceholder.vue'), meta: { title: '매매 예약', description: '매매할 날짜와 금액을 입력해 운용 계획과 수동 주문을 예약합니다.', stage: '입력·저장은 6단계, PAPER 체결은 5단계, LIVE 체결은 10단계에 만듭니다. 그 전에는 LIVE 주문을 화면과 서버 모두에서 막습니다.' } },
        { path: 'backtests', component: () => import('@/views/ModulePlaceholder.vue'), meta: { title: '백테스트', description: '전략을 과거 데이터로 돌려 수익률·최대 낙폭·KOSPI 대비 성과를 비교합니다.', stage: '3-1단계에서 만듭니다. 과거 일봉 수집이 끝나야 실행할 수 있습니다(시장 데이터 메뉴에서 진행 확인).' } },
        { path: 'strategies', component: () => import('@/views/StrategiesView.vue'), meta: { title: '투자 전략' } },
        { path: 'instruments', component: () => import('@/views/InstrumentsView.vue'), meta: { title: '투자 종목' } },
        { path: 'executions', component: () => import('@/views/ExecutionsView.vue'), meta: { title: '실행 이력' } },
        { path: 'market-data', component: () => import('@/views/MarketDataView.vue'), meta: { title: '시장 데이터' } },
        { path: 'system', component: () => import('@/views/SystemView.vue'), meta: { title: '시스템 관리' } },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/dashboard' },
  ],
})