import axios from 'axios'

/**
 * HolyLifeView와 같이 공용 Axios 인스턴스를 둡니다.
 * 토스·AI 키는 서버에서만 보관하며 브라우저 코드나 번들에 포함하지 않습니다.
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 10_000,
  headers: { 'Content-Type': 'application/json' },
})
export interface ApiResponse<T> { success: boolean; data: T | null; error: { code: string; message: string } | null }
export interface SystemHealth { application: string; status: 'UP' | 'DOWN'; executionMode: 'PAPER' | 'LIVE'; brokerConnected: boolean; aiEnabled: boolean; checkedAt: string }
export interface DashboardSummary { executionMode: string; brokerStatus: string; marketDataStatus: string; aiStatus: string; portfolioStatus: string }

/** API 경로와 타입을 컴포넌트에서 분리하여 응답 형식 변경을 한 곳에서 관리합니다. */
export const systemApi = { getHealth: () => api.get<ApiResponse<SystemHealth>>('/system/health') }
export const dashboardApi = { getSummary: () => api.get<ApiResponse<DashboardSummary>>('/dashboard/summary') }

/** 백엔드가 docs/03-roadmap.md를 읽어 돌려주는 개발 진행 현황입니다. 화면은 읽기만 합니다. */
export interface RoadmapCount { done: number; total: number }
export interface RoadmapItem { text: string; done: boolean; doneDate: string | null }
export interface RoadmapSection { title: string; kind: 'DESIGN' | 'DEVELOPMENT' | 'VERIFICATION'; items: RoadmapItem[] }
export interface RoadmapStage { id: string; title: string; current: boolean; design: RoadmapCount; development: RoadmapCount; verification: RoadmapCount; sections: RoadmapSection[] }
export interface Roadmap { currentStageId: string | null; currentPosition: string; documentModifiedAt: string; total: RoadmapCount; stages: RoadmapStage[] }
export const roadmapApi = { get: () => api.get<ApiResponse<Roadmap>>('/system/roadmap') }
/** 실패 응답에서 사용자에게 보여 줄 메시지를 꺼냅니다. 서버 메시지가 없으면 HTTP 상태로 설명합니다. */
export function errorMessage(error: unknown): string {
  const e = error as { response?: { status?: number; data?: ApiResponse<unknown> }; message?: string }
  const server = e.response?.data?.error
  if (server?.message) return `${server.message} (${server.code})`
  const status = e.response?.status
  if (status === 401) return '인증에 실패했습니다. 프론트를 stock_fe\\run-local.ps1로 실행했는지 확인하세요. (401)'
  if (status === 503) return '서버 설정이 준비되지 않았습니다. 백엔드를 run-local.ps1로 실행했는지 확인하세요. (503)'
  if (status) return `요청이 실패했습니다. (HTTP ${status})`
  return '백엔드(stock-be)에 연결하지 못했습니다. 서버가 실행 중인지 확인하세요.'
}

/** 응답의 data를 꺼내고, success=false면 예외로 바꿉니다. */
export function unwrap<T>(response: { data: ApiResponse<T> }): T {
  if (!response.data.success) throw { response: { data: response.data } }
  return response.data.data as T
}

/** 투자 종목(관심·허용·제외 목록) */
export type WatchState = 'WATCH' | 'ALLOW' | 'EXCLUDE'
export interface Instrument { instrumentId: number; marketCode: 'KR' | 'US'; assetType: 'STOCK' | 'ETF'; symbol: string; displayName: string; watchState: WatchState; enabled: boolean; memo: string | null; createdAt: string; updatedAt: string }
export interface CreateInstrument { marketCode: 'KR' | 'US'; assetType: 'STOCK' | 'ETF'; symbol: string; displayName: string; watchState: WatchState; memo: string | null }
export const instrumentApi = {
  list: (params: { marketCode?: string; watchState?: string }) => api.get<ApiResponse<Instrument[]>>('/instruments', { params }),
  create: (body: CreateInstrument) => api.post<ApiResponse<Instrument>>('/instruments', body),
  updateState: (id: number, body: { watchState: WatchState; enabled: boolean }) => api.patch<ApiResponse<Instrument>>(`/instruments/${id}/state`, body),
}

/** 투자 전략 버전. 수정은 새 버전 등록으로만 하고, 활성화는 PAPER 버전만 가능합니다. */
export interface StrategyVersion { strategyId: number; strategyCode: string; versionNo: number; strategyName: string; enabled: boolean; executionMode: 'PAPER' | 'LIVE'; configJson: string; createdAt: string; updatedAt: string }
export interface CreateStrategyVersion { strategyCode: string; versionNo: number; strategyName: string; config: Record<string, unknown> }
export const strategyApi = {
  list: () => api.get<ApiResponse<StrategyVersion[]>>('/strategies'),
  create: (body: CreateStrategyVersion) => api.post<ApiResponse<StrategyVersion>>('/strategies/versions', body),
  activate: (code: string, version: number) => api.put<ApiResponse<StrategyVersion>>(`/strategies/${encodeURIComponent(code)}/versions/${version}/activate`),
}

/** 예약·수동 실행 이력 */
export interface ExecutionRecord { executionId: string; idempotencyKey: string; triggerType: string; executionMode: string; status: string; strategyCode: string; strategyVersion: number; stopReason: string | null; summaryJson: string | null; startedAt: string; finishedAt: string | null }
export const executionApi = { recent: (limit: number) => api.get<ApiResponse<ExecutionRecord[]>>('/executions', { params: { limit } }) }

/** 백테스트용 시장 데이터 수집 */
export type CollectionTarget = 'STOCKS' | 'INDICES' | 'CANDLES'
export interface CollectionStatus {
  jobId: string; state: 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'STOPPED'; targets: CollectionTarget[]; currentStep: string | null
  startDate: string; cutoffDate: string; startedAt: string; finishedAt: string | null
  stockMasterRows: number; indexRows: number; totalSymbols: number; processedSymbols: number; savedCandleRows: number; invalidCandleRows: number
  reloadedSymbols: number; notFoundSymbols: number; failedSymbols: number; shortHistorySymbols: number
  earliestTradeDate: string | null; rateLimitWaits: number; waitingUntil: string | null; message: string | null
}
export interface StatusCount { exchangeCode: string; listingStatus: string; stocks: number; commonStocks: number }
export interface CandleCoverage { isIndex: boolean; symbols: number; candleRows: number; firstTradeDate: string | null; lastTradeDate: string | null }
export interface MarketDataSummary { stockMaster: StatusCount[]; candles: CandleCoverage[] }
export const marketDataApi = {
  summary: () => api.get<ApiResponse<MarketDataSummary>>('/market-data/summary'),
  latest: () => api.get<ApiResponse<CollectionStatus | null>>('/market-data/collections/latest'),
  start: (targets: CollectionTarget[]) => api.post<ApiResponse<CollectionStatus>>('/market-data/collections', { targets }),
  stop: () => api.post<ApiResponse<CollectionStatus>>('/market-data/collections/stop'),
}

/** 시스템 관리: 실제 설정·DB 상태와 AI 사용량 */
export interface SystemStatus {
  executionMode: string; executionEnabled: boolean; tossEnabled: boolean; tossConfigured: boolean; tossMinRequestIntervalMillis: number
  aiMonthlyCallLimit: number; aiCallsThisMonth: number; databaseReachable: boolean; databaseTimeZone: string | null
  databaseTime: string | null; serverTime: string; marketDataHistoryYears: number
}
export interface AiUsageDaily { usageDate: string; providerCode: string; callCount: number; inputTokens: number; outputTokens: number; estimatedCost: number; updatedAt: string }
export const adminApi = {
  status: () => api.get<ApiResponse<SystemStatus>>('/system/status'),
  aiUsage: (from: string, to: string) => api.get<ApiResponse<AiUsageDaily[]>>('/ai-usage', { params: { from, to } }),
}

/**
 * 아직 서버에 없는 기능인지 판단합니다. 계획된 API 경로가 없으면 백엔드가 404 NOT_FOUND("요청한 경로가 없습니다")를 줍니다.
 * 화면은 이때 '서버 기능 준비 전' 안내를 보여 주고 저장·실행 버튼을 잠급니다. 백엔드가 생기면 코드 수정 없이 바로 동작합니다.
 */
export function isNotReady(error: unknown): boolean {
  const e = error as { response?: { status?: number; data?: ApiResponse<unknown> } }
  return e.response?.status === 404 && (!e.response.data?.error || e.response.data.error.code === 'NOT_FOUND')
}

/* ---------- 아래는 계획된 API 계약입니다(docs/설계/05-web-screens.md 8절). 비율 값은 모두 소수(0.123 = 12.3%)입니다. ---------- */
export type TradeMode = 'PAPER' | 'LIVE'

/** 5단계(PAPER) / 10단계(LIVE) 포트폴리오 */
export interface PortfolioSummary {
  mode: TradeMode; asOf: string; totalAssets: number; investedPrincipal: number; cashBalance: number
  evaluationProfit: number; realizedProfit: number; totalProfit: number; totalProfitRate: number
  todayProfit: number | null; feesAndTaxes: number; benchmarkReturnRate: number | null
}
export interface Holding {
  symbol: string; displayName: string; quantity: number; averagePrice: number; currentPrice: number; marketValue: number
  evaluationProfit: number; evaluationProfitRate: number; weight: number; boughtOn: string | null; stopPrice: number | null; source: 'SYSTEM' | 'EXTERNAL'
}
/** 자산 곡선 한 점. 화면이 시작점을 100으로 맞춰 내 자산과 KOSPI를 한 축에 그립니다. */
export interface EquityPoint { tradeDate: string; equity: number; benchmark: number | null }
export interface Trade {
  tradeDate: string; symbol: string; displayName: string; side: 'BUY' | 'SELL'; quantity: number; price: number; amount: number; cost: number
  reason: 'SIGNAL' | 'HOLDING_PERIOD' | 'STOP_LOSS' | 'MANUAL' | string; source: 'SYSTEM' | 'EXTERNAL'
}
export const portfolioApi = {
  summary: (mode: TradeMode) => api.get<ApiResponse<PortfolioSummary>>('/portfolio/summary', { params: { mode } }),
  holdings: (mode: TradeMode) => api.get<ApiResponse<Holding[]>>('/portfolio/holdings', { params: { mode } }),
  equity: (mode: TradeMode, from?: string, to?: string) => api.get<ApiResponse<EquityPoint[]>>('/portfolio/equity', { params: { mode, from, to } }),
  trades: (mode: TradeMode, from?: string, to?: string) => api.get<ApiResponse<Trade[]>>('/portfolio/trades', { params: { mode, from, to } }),
}

/** 3단계 토스 읽기 전용 조회(이미 있음). 보유 응답은 토스 원본 형식이며 보유 종목이 생긴 뒤 내부 모델로 바꿉니다. */
export interface TossAccount { accountSeq: string; accountType: string; maskedAccountNo: string }
export const tossApi = {
  accounts: () => api.get<ApiResponse<TossAccount[]>>('/toss/accounts'),
  holdings: (accountSeq: string) => api.get<ApiResponse<unknown>>(`/toss/accounts/${encodeURIComponent(accountSeq)}/holdings`),
}

/** 6단계 운용 계획·수동 주문 예약 */
export interface InvestmentPlan {
  planId: number; mode: TradeMode; strategyCode: string; strategyVersion: number; startDate: string; endDate: string | null
  investmentAmount: number; lossLimitRate: number | null; status: 'SCHEDULED' | 'ACTIVE' | 'STOPPED' | 'ENDED'; stopReason: string | null; createdAt: string
}
export interface CreateInvestmentPlan { idempotencyKey: string; mode: TradeMode; strategyCode: string; strategyVersion: number; startDate: string; endDate: string | null; investmentAmount: number; lossLimitRate: number | null }
export interface OrderRequest {
  requestId: number; idempotencyKey: string; mode: TradeMode; scheduledDate: string; marketCode: string; symbol: string; displayName: string
  side: 'BUY' | 'SELL'; amount: number | null; quantity: number | null; sellAll: boolean; priceType: 'OPEN'
  status: 'SCHEDULED' | 'EXECUTED' | 'FAILED' | 'CANCELLED'; failureReason: string | null; createdAt: string
}
export interface CreateOrderRequest { idempotencyKey: string; mode: TradeMode; scheduledDate: string; instrumentId: number; side: 'BUY' | 'SELL'; amount: number | null; quantity: number | null; sellAll: boolean; priceType: 'OPEN' }
export const planApi = {
  list: () => api.get<ApiResponse<InvestmentPlan[]>>('/investment-plans'),
  create: (body: CreateInvestmentPlan) => api.post<ApiResponse<InvestmentPlan>>('/investment-plans', body),
  stop: (id: number) => api.post<ApiResponse<InvestmentPlan>>(`/investment-plans/${id}/stop`),
}
export const orderRequestApi = {
  list: () => api.get<ApiResponse<OrderRequest[]>>('/order-requests'),
  create: (body: CreateOrderRequest) => api.post<ApiResponse<OrderRequest>>('/order-requests', body),
  cancel: (id: number) => api.post<ApiResponse<OrderRequest>>(`/order-requests/${id}/cancel`),
}

/** 3-1단계 백테스트 */
export type CostMode = 'ZERO' | 'BASE' | 'DOUBLE'
export type BacktestSegment = 'FULL' | 'TRAIN' | 'TEST'
export interface BacktestMetrics {
  totalReturn: number; annualReturn: number; maxDrawdown: number; volatility: number; sharpe: number | null
  winRate: number | null; averageProfit: number | null; tradeCount: number; turnover: number | null; totalCost: number
}
export interface BacktestRun {
  runId: number; strategyCode: string; strategyVersion: number; startDate: string; endDate: string; segment: BacktestSegment; costMode: CostMode
  status: 'RUNNING' | 'SUCCEEDED' | 'FAILED'; metrics: BacktestMetrics | null; benchmarkReturn: number | null
  survivorshipNote: string | null; message: string | null; createdAt: string; finishedAt: string | null
}
export interface BacktestDetail extends BacktestRun { equity: EquityPoint[]; trades: Trade[]; sensitivity: { costMode: CostMode; totalReturn: number; maxDrawdown: number }[] }
export interface CreateBacktest { strategyCode: string; strategyVersion: number; startDate: string; endDate: string; segment: BacktestSegment; costMode: CostMode }
export const backtestApi = {
  list: () => api.get<ApiResponse<BacktestRun[]>>('/backtests'),
  get: (id: number) => api.get<ApiResponse<BacktestDetail>>(`/backtests/${id}`),
  create: (body: CreateBacktest) => api.post<ApiResponse<BacktestRun>>('/backtests', body),
}
