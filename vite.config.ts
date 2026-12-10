import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

/**
 * HolyLifeView처럼 Vue 플러그인과 @ 경로 별칭을 사용합니다.
 * 개발 환경의 /api는 Spring Boot 38081 포트로 프록시합니다.
 *
 * 개인 접근 토큰은 run-local.ps1이 이 개발 서버 프로세스의 환경변수(STOCK_API_ACCESS_TOKEN)로만 넘기고,
 * 프록시가 백엔드로 보내는 요청에 Authorization 헤더를 붙입니다. VITE_ 접두사가 아니므로 화면 코드와 번들에는 들어가지 않습니다.
 * 토큰 없이 실행(npm run dev)하면 보호된 API는 백엔드가 401/503으로 막습니다.
 */
const accessToken = process.env.STOCK_API_ACCESS_TOKEN?.trim()
const backend = 'http://localhost:38081'

export default defineConfig({
  plugins: [vue()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    port: 38080,
    // 다른 PC에서 이 개발 서버로 들어와 토큰이 붙은 요청을 보내지 못하도록 이 PC에서만 엽니다.
    host: 'localhost',
    proxy: {
      '/api': {
        target: backend,
        changeOrigin: true,
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      },
      '/swagger-ui': { target: backend, changeOrigin: true },
      '/v3/api-docs': { target: backend, changeOrigin: true },
    },
  },
  build: { outDir: 'dist' },
  base: '/',
})
