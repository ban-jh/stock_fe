/** API 시각은 KST이며 시간대 표기가 없습니다(1단계 결정). 그대로 읽기 좋게만 바꿉니다. */
export function dateTime(value: string | null | undefined): string {
  if (!value) return '-'
  return value.replace('T', ' ').slice(0, 16)
}

export function number(value: number | null | undefined): string {
  return value == null ? '-' : value.toLocaleString('ko-KR')
}

export const watchStateLabel: Record<string, string> = { WATCH: '관심', ALLOW: '허용', EXCLUDE: '제외' }

/** 실행·수집 상태를 화면 배지 색 이름으로 바꿉니다. 색만으로 구분하지 않도록 글자도 함께 표시합니다. */
export function stateTone(state: string | null | undefined): 'ok' | 'warn' | 'bad' | 'info' | 'idle' {
  switch (state) {
    case 'SUCCEEDED': case 'COMPLETED': case 'ALLOW': return 'ok'
    case 'RUNNING': case 'WATCH': return 'info'
    case 'FAILED': case 'EXCLUDE': return 'bad'
    case 'STOPPED': case 'SKIPPED': case 'CANCELLED': return 'warn'
    default: return 'idle'
  }
}

/** 원화 금액. 소수점 없이 표시합니다. */
export function won(value: number | null | undefined): string {
  return value == null ? '-' : `${Math.round(value).toLocaleString('ko-KR')}원`
}

/** 손익 금액: 색만으로 구분하지 않도록 항상 +/− 부호를 붙입니다. */
export function signedWon(value: number | null | undefined): string {
  if (value == null) return '-'
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return `${sign}${Math.abs(Math.round(value)).toLocaleString('ko-KR')}원`
}

/** 소수 비율(0.123)을 부호 있는 백분율(+12.30%)로 바꿉니다. */
export function signedPercent(rate: number | null | undefined, digits = 2): string {
  if (rate == null) return '-'
  const sign = rate > 0 ? '+' : rate < 0 ? '−' : ''
  return `${sign}${Math.abs(rate * 100).toFixed(digits)}%`
}

export function percent(rate: number | null | undefined, digits = 1): string {
  return rate == null ? '-' : `${(rate * 100).toFixed(digits)}%`
}

/** 한국 증권 관례: 이익 빨강(profit), 손실 파랑(loss). */
export function profitClass(value: number | null | undefined): string {
  return value == null || value === 0 ? '' : value > 0 ? 'profit' : 'loss'
}

/** 오늘(KST) 기준 날짜 문자열 YYYY-MM-DD. offsetDays만큼 더합니다. */
export function kstDate(offsetDays = 0): string {
  return new Date(Date.now() + 9 * 3600_000 + offsetDays * 86_400_000).toISOString().slice(0, 10)
}

/** 같은 요청이 두 번 저장되지 않도록 화면이 만들어 보내는 멱등 키. */
export function idempotencyKey(): string {
  return crypto.randomUUID()
}
