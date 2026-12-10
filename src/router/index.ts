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
        { path: 'portfolio', component: () => import('@/views/PortfolioView.vue'), meta: { title: '투자 현황' } },
        { path: 'orders', component: () => import('@/views/OrdersView.vue'), meta: { title: '매매 예약' } },
        { path: 'backtests', component: () => import('@/views/BacktestsView.vue'), meta: { title: '백테스트' } },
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