# Stock Frontend

HolyLifeView의 Vue 3, TypeScript, Vite, Vue Router, Axios 구성을 따릅니다. npm install 뒤 `.un-local.ps1`로 localhost:38080에서 실행합니다. /api 요청은 stock-be 38081로 전달되며, 이 스크립트가 백엔드 `.env.properties`의 개인 접근 토큰(DPAPI 암호문)을 풀어 개발 서버 프록시가 요청마다 붙이게 합니다. 토큰은 브라우저와 빌드 결과에 들어가지 않습니다. `npm run dev`로만 실행하면 인증이 필요한 화면은 401/503 안내가 나옵니다.

api, components, layouts, router, views, assets/css로 역할을 나눕니다. 계좌 연동 전 잔고나 수익률을 임의 표시하지 않으며 토스 비밀 키는 브라우저에 두지 않습니다.