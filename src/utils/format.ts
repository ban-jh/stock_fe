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
