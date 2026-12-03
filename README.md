# AI Attendance · 에이아이 어텐던스

한국어 컴퓨터 비전 포트폴리오. 영상 재생 시간에 맞춰 가상의 학생 출석을 기록하고, 불확실한 결과를 검토한 뒤 출석 보고서를 확정합니다.

이 프로젝트의 기본 데모는 **실제 얼굴 인식이 아닌 사전 정의된 이벤트 시뮬레이션**입니다. 카메라 권한을 요청하지 않으며, 직접 제작한 20초 합성 교실 영상과 가상 학생 8명을 사용합니다. 첨부된 화면의 네이비 사이드바, 연한 파란색 작업 공간, 4개 KPI, 영상/명단 및 주간 차트/개인정보 패널 구성을 반영했습니다.

## 실행

Node.js 24 LTS와 npm을 사용합니다. Windows PowerShell 실행 정책이 `npm.ps1`을 막으면 모든 `npm` 명령을 `npm.cmd`로 실행하세요.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

PowerShell에서는 `Copy-Item .env.example .env.local`을 사용합니다. <http://localhost:3000>을 엽니다. 기본값인 `ATTENDANCE_ADAPTER=fixture`가 **명시적으로 선택**되어 있어야 합니다. 설정이 없거나 잘못되면 설정 오류를 표시합니다.

영상과 포스터는 `public/`에 포함되어 있으므로 기본 실행에 다운로드가 필요하지 않습니다. 원본 합성 미디어를 재생성하려면 `npm run media:generate`를 실행합니다. Windows에서는 설치된 Edge, 다른 OS에서는 `PLAYWRIGHT_CHANNEL=chromium`과 `npx playwright install chromium`이 필요합니다. 생성에는 약 20초가 걸립니다. 자산 출처는 [public/ASSETS.md](public/ASSETS.md)를 참고하세요.

## 60초 데모

1. **0–5초**: 프로젝트 개요에서 **데모 시작**을 누릅니다. 방문만으로는 세션을 생성하지 않습니다.
2. **5–15초**: **데모 영상 재생**을 누릅니다. 2, 3.8, 5.6, 7.4초에 출석이 표시됩니다. 배속, 전체 화면, 인식 박스 토글을 확인하세요.
3. **15–25초**: 영상 14초로 탐색합니다. 지각 1명과 검토 1건이 나타납니다. 수동 검토에서 `STU-007`, **지각**, **확인**을 선택합니다.
4. **25–35초**: 새로고침하면 저장된 커서와 출석을 복원합니다. 4초로 되감아도 기록된 출석은 유지되며 영상과 인식 박스만 되감깁니다.
5. **35–45초**: 18초로 이동하면 두 번째 자동 지각이 기록됩니다. **출석 확정** → 안내 확인 → **확정하기**를 누릅니다.
6. **45–60초**: **출석 보고서 보기** → **CSV 다운로드**. 위 흐름의 최종 값은 출석 4명, 지각 3명, 결석 1명, 출석률 87.5%입니다. 영상은 읽기 전용으로 다시 볼 수 있습니다.

## API 통합

`.env.local`을 다음과 같이 설정하고 개발 서버를 다시 시작합니다.

```dotenv
ATTENDANCE_ADAPTER=http
ATTENDANCE_UPSTREAM_URL=http://localhost:8080/api/v1/
ATTENDANCE_MEDIA_ORIGIN=
MEDIA_PROXY_SECRET=replace-with-a-long-random-server-only-secret
NEXT_PUBLIC_ATTENDANCE_TRANSPORT=rest
```

- 브라우저는 항상 동일 출처 `/api/v1`을 호출합니다. 백엔드 주소는 서버 환경 변수입니다.
- 세션 생성에 UUID `Idempotency-Key`를 사용합니다. 불확실한 실패 후 다시 시도하거나 페이지를 새로고침해도 같은 키를 재사용합니다. 성공하면 키를 제거합니다.
- GET으로 세션, 스냅샷, 오버레이를 복원합니다. JSON 입력과 응답은 Zod로 검증합니다.
- Cookie/Set-Cookie를 전달하고, 쿠키의 upstream Domain을 제거하여 동일 출처에서 사용할 수 있도록 합니다. 배포는 HTTPS를 권장하며 백엔드의 Secure/HttpOnly/SameSite 설정을 유지합니다.
- 서버가 반환한 영상 URL은 인증 암호화된 불투명 토큰을 사용하는 `/api/v1/media?token=…`로 변환합니다. 브라우저에 upstream 주소를 노출하지 않으며 backend 또는 명시한 미디어 origin만 허용합니다. 영상의 `Range`, `If-Range`, `Content-Range`, `Accept-Ranges`, HEAD, 206 상태와 CSV 다운로드 헤더를 전달합니다. 백엔드 리디렉션은 오류로 표시합니다.
- 다른 미디어 서버를 사용하는 경우 `ATTENDANCE_MEDIA_ORIGIN=https://media.example.com`을 설정합니다. 여러 프로세스에서는 동일한 `MEDIA_PROXY_SECRET`을 사용합니다.
- **백엔드 오류를 fixture로 숨기지 않습니다.** 409 발생 시 서버 상태를 다시 불러옵니다.
- REST 계약은 [AGENTS.md](AGENTS.md)에 있습니다. fixture 구현은 같은 API 경로와 JSON 형식을 따릅니다.

공유 작업 공간에 추가된 선택적 Apollo transport도 보존했습니다. 호환 GraphQL 백엔드가 있을 때만 `NEXT_PUBLIC_ATTENDANCE_TRANSPORT=apollo`와 `ATTENDANCE_ADAPTER=http`를 설정하고 **다시 빌드**하세요. GraphQL은 `/api/v1/graphql`, CSV와 영상은 동일 출처 REST 경로를 사용합니다. AGENTS.md의 REST 계약이 기본 경로이며, Apollo 전용 스키마는 `src/lib/api/apollo.ts`를 참고하세요. Apollo 실서버 연결 검증 여부는 아래 검증 기록과 구분합니다.

## 구현 구조

```text
src/app/                       App Router 및 동일 출처 API 프록시
src/components/                셸, 지표, 명단, 차트, 개인정보 패널
src/features/overview/         소개 및 명시적인 데모 시작
src/features/attendance/       비디오 시계, 오버레이, 직렬 저장, 수동 검토
src/features/reports/          확정 보고서 및 CSV 링크
src/lib/api/                   Zod DTO, REST/Apollo, fixture, HTTP proxy
src/lib/i18n/                  상태명, KST 시간, 비율 표시
public/                        자체 제작 합성 영상 및 포스터
tests/e2e/                     실제 브라우저 수용 테스트
tests/progress.spec.ts          저장 직렬화·최대 커서·오래된 응답 검증
tests/proxy.spec.ts             HTTP 쿠키·영상 Range·충돌 전달 검증
```

Next.js App Router, strict TypeScript, Tailwind CSS v4, TanStack Query, Zod, Radix AlertDialog, Lucide, 로컬 Noto Sans KR, Playwright를 사용합니다.

오버레이는 `requestVideoFrameCallback`을 사용하고 `timeupdate`로 보완합니다. 가장 가까운 250ms 이내의 프레임만 표시하며 오래된 박스는 제거합니다. `object-fit: contain`의 실제 영상 영역을 기준으로 좌표를 계산하고 메타데이터, ResizeObserver, 전체 화면 변화에 반응합니다. 박스는 독립적인 DOM 레이어에 그리므로 전체 대시보드를 프레임마다 다시 렌더링하지 않습니다.

`ProgressQueue`는 최대 도달 지점을 병합하고 한 번에 하나의 쓰기만 전송합니다. 일반 진행 저장은 최소 500ms 간격이며 종료 이벤트에서는 최종 flush를 허용합니다. 검토/확정 전 진행 저장을 마칩니다. 최종 확정 뒤에는 읽기 전용 재생입니다.

한국어 문서 언어, 키보드 포커스, 본문 바로가기, 네이티브 폼 컨트롤, 포커스가 관리되는 확인 대화상자, 상태 텍스트, polite 알림, reduced motion, 주간 차트의 표 형식 대체 자료를 제공합니다. 390px 화면에서도 페이지 가로 스크롤 없이 위젯을 쌓습니다.

## 프로덕션 실행 및 배포

```sh
npm run lint
npm run typecheck
npm run build
npm start
```

`npm start`는 `public`과 `.next/static`을 standalone 결과물에 복사하고 실제 배포용 Node 서버를 실행합니다. `PORT`로 포트를, `ATTENDANCE_HOST`로 바인딩 주소를 지정합니다. 기본값은 `0.0.0.0:3000`입니다. URL은 `/`, `/attendance/live/[sessionId]`, `/reports/[sessionId]`, `/api/v1/...` 그대로 사용합니다. SPA fallback이나 정적 export로 배포하지 마세요.

Docker 설정도 포함되어 있습니다.

```sh
docker compose up --build -d
```

기본 compose는 단일 인스턴스 fixture입니다. 통합 배포에서는 `ATTENDANCE_ADAPTER=http` 및 컨테이너에서 접근 가능한 upstream 주소를 지정합니다. 컨테이너 내부 `localhost`는 호스트 PC를 가리키지 않습니다. 같은 compose 네트워크의 backend 서비스명 또는 배포 환경의 주소를 사용하세요.

Vercel 등 Next.js 호스팅에서는 프로젝트를 가져오고 위 환경 변수를 설정합니다. **fixture는 프로세스 메모리에 저장**되므로 새로고침은 유지되지만 서버 재시작, 재배포, 인스턴스 전환 시 세션이 사라집니다. 최대 24시간 후 만료됩니다. 다중 인스턴스/서버리스에서 지속적인 데모를 제공하려면 HTTP backend와 영속 저장소를 사용하세요. fixture는 인증 서비스가 아니며 가상 데이터용으로만 사용합니다.

외부 호스팅 주소나 배포 계정이 제공되지 않아 공개 URL로 게시하지 않았습니다. 배포 파일과 동일 standalone 서버에서 로컬 프로덕션 검증을 수행합니다. 배포 후에는 동일 경로로 다음 테스트를 실행할 수 있습니다. fixture 수용 테스트이므로 테스트 전용 fixture 배포를 대상으로 하세요.

```sh
PLAYWRIGHT_BASE_URL=https://your-test-deployment.example npm run test:e2e
```

PowerShell: `$env:PLAYWRIGHT_BASE_URL='https://your-test-deployment.example'; npm.cmd run test:e2e`.

## 검증

```sh
# Windows: 설치된 Edge 사용. 다른 OS: npx playwright install chromium
npm run build:fixture
npm run test:e2e
```

테스트는 fixture/REST production build 후 실행합니다. `build:fixture`는 `.env.local`을 변경하지 않고 빌드 환경을 명시하므로 통합 설정과 혼동하지 않습니다. 이후 실제 backend 배포에는 해당 환경으로 `npm run build`를 다시 실행하세요. 기본적으로 port 3000에 standalone 서버를 시작하며, `PLAYWRIGHT_BASE_URL`이 있으면 해당 주소를 사용합니다. 이미 3000 포트에 서버가 있다면 fixture/REST 서버인지 확인하세요. 스크린샷/CSV는 `artifacts/`, 실패 trace와 HTML 결과는 `test-results/`, `playwright-report/`에 생성됩니다.

2026-12-02 프런트엔드 검증 기록:

| 항목 | 실제 실행 결과 |
| --- | --- |
| `npm run lint` | 통과 |
| `npm run typecheck` | 통과 |
| `npm run build` | Next.js standalone 프로덕션 빌드 통과 |
| `npm run test:e2e` | **17개 통과**, Windows Edge/Chromium, 40.1초 |
| 전체 데모 흐름 | 시작 → 재생 → 출석/지각 → 수동 검토 → 새로고침 → 확정 → CSV 통과 |
| 영상 및 접근성 | 앞/뒤 탐색, 실제 마지막 프레임 저장, 전체 화면 letterbox 좌표, resize, 390px 화면, 키보드/대화상자 포커스 통과 |
| 오류 및 동시성 | 재시도 키 재사용, 영상 실패/복구, 자동 재생 거부, 만료, 네트워크, 409 상태 복원 및 저장 재개, 빈 명단, null 비율 통과 |
| 직렬 저장 | 최대 진행 병합, 쓰기 중복 방지, 검토/확정 전 flush, 이전 세션 응답 무시 통과 |
| HTTP 프록시 | 로컬 mock upstream을 사용한 Cookie/Set-Cookie, 206/Range/HEAD, 토큰 검증, 409 전달 통과 |
| 시각 검토 | 개요/실시간/보고서 desktop 및 mobile 스크린샷 직접 확인 |
| 공개 배포 / Docker 실행 | 실행하지 않음. Dockerfile, compose 및 배포 가이드는 제공 |

위 17개는 프런트엔드 fixture 및 mock upstream 검증입니다. 별도로 수행된 실제 backend 통합 검증은 아래 연결된 서버 검증 기록을 참고하세요.

공식 참고 문서: [Next.js BFF](https://nextjs.org/docs/app/guides/backend-for-frontend), [Tailwind Next.js 설정](https://tailwindcss.com/docs/installation/framework-guides/nextjs), [Apollo 오류 처리](https://www.apollographql.com/docs/react/data/error-handling).


## Apollo backend integration

The sibling `aiattandence-server` supplies a durable PostgreSQL-backed demo. For a new checkout, copy `.env.example` to `.env.local`. It selects `ATTENDANCE_ADAPTER=http`, `ATTENDANCE_UPSTREAM_URL=http://localhost:4000/api/v1/`, and `NEXT_PUBLIC_ATTENDANCE_TRANSPORT=apollo`. Start PostgreSQL and the backend first, then open the frontend at `http://localhost:3000` so its origin matches the backend configuration. Use Node.js 24. For local production verification, run `npm run build` followed by `npm start`. The standalone launcher reads `.env.local` and accepts environment overrides. Rebuild the client after changing transport. The standalone fixture walkthrough above applies only when explicitly selecting `NEXT_PUBLIC_ATTENDANCE_TRANSPORT=rest` and `ATTENDANCE_ADAPTER=fixture`.

Apollo operations go through `/api/v1/graphql`; media and CSV use the same-origin REST proxy. The backend fixture has **5 students and a 12-second MP4**: review at 2 seconds, cutoff at 4 seconds, late match at 6 seconds. Confirm STU004/LATE at 2.5 seconds, seek to 9 seconds, and finalize for 2 present, 2 late, 1 absent (80%). Backend ownership, errors and final snapshots remain authoritative. Pending students are the eligible review choices.

See [server README](../aiattandence-server/README.md) and [actual integrated test results](../aiattandence-server/docs/verification.md). Integrated Playwright tests are maintained in the server repo and use real PostgreSQL. The frontend fixture tests use their own explicit fixture configuration.
