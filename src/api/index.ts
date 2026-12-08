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