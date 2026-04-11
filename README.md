# Education Solution

## 목차

- [개요](#개요)
- [주요 기능](#주요-기능)
- [기술 스택](#기술-스택)
- [AI 활용 방법](#ai-활용-방법)
- [설치](#설치)
- [설정 예시](#설정-예시)
- [화면 안내 (캡처별 설명)](#화면-안내-캡처별-설명)
- [라이선스 및 기타](#라이선스-및-기타)

## 개요

교육용 영상을 업로드하면 **음성을 텍스트(스크립트)로 변환**하고, 그 내용을 바탕으로 **퀴즈를 생성**해 학습자가 **문제를 풀고 결과를 확인**할 수 있는 **웹 애플리케이션**입니다.

- **프론트엔드**와 **API 서버**가 분리되어 있어, UI는 Vite·React로 제공하고 업로드·STT·퀴즈 생성 등 무거운 처리는 서버에서 수행합니다.
- **HTTPS 개발·배포**를 위해 `config/ssl.json`, Let’s Encrypt 또는 로컬 PEM 경로를 쓸 수 있고, **PM2**(`ecosystem.config.cjs`)로 API와 정적 프리뷰를 함께 여는 예시가 포함되어 있습니다.
- **Google Cloud Speech-to-Text**(스크립트 추출)와 **Google Gemini**(퀴즈 생성)를 쓸며, 인증 방식과 API 키는 역할별로 구분됩니다(아래 [AI 활용 방법](#ai-활용-방법) 참고).

## 주요 기능

### 1. 영상 수집·업로드·라이브러리

- **로컬 영상(MP4 등)**을 선택하거나 드래그하여 업로드하고, 업로드·전송 진행 상태를 확인할 수 있습니다.
- 업로드된 영상은 **라이브러리**에 남고, 이후 스크립트 추출 흐름으로 이어갈 수 있습니다.
- 저장소에 포함된 **내장 예제 영상**(예: `chosun.mp4`) 또는 `/education_solution/examples/…` 경로로 제공되는 샘플을 이용해, 업로드 없이도 스크립트·퀴즈 화면을 시험할 수 있습니다. (`war.mp4`는 용량 제한으로 Git에는 두지 않고 로컬에만 두는 구성을 권장합니다.)

### 2. 음성 → 스크립트(STT) 추출·검토

- 서버가 영상에서 **오디오를 추출**(ffmpeg)한 뒤 **Google Cloud Speech-to-Text**로 인식합니다. 기본 언어는 한국어(`ko-KR`) 등 환경변수로 조정할 수 있습니다.
- 결과는 **문장(세그먼트) 단위**와 **타임스태프**를 함께 보여 주며, 화면에서 **구간별로 스크립트를 검토·수정**하기 쉬운 방식으로 구성되어 있습니다.
- 확정된 스크립트가 이후 **퀴즈 생성의 입력**이 됩니다.

### 3. 스크립트 기반 퀴즈 생성

- 확정된 스크립트(또는 일부)를 바탕으로 **Gemini**가 **객관식** 등 형식의 문항을 생성합니다.
- 화면에서 **문항 수·난이도** 등을 조정하는 흐름을 지원하며, 생성된 세트는 **문제 풀이** 단계로 이어집니다.
- Speech API와 별개로 **`GEMINI_API_KEY`**와 모델 명을 설정해야 합니다.

### 4. 문제 풀이·점수·결과

- 학습자는 퀴즈에서 **보기 선택 → 다음 문항** 순으로 풀고, 제출 후 **정오 여부·점수·해설**을 확인할 수 있습니다.
- 올바른 문항을 중심으로 복습하거나, 문항별 상세 결과를 다시 볼 수 있습니다.

### 5. 복습(영상 구간 재생)

- 스크립트·영상 타임 정보와 연결된 경우, **해당 문항이 가리키는 구간부터 영상을 재생**해 원본 영상 내용 속에서 이해를 도와줍니다.
- 단순 정답 알려주기가 아니라 **영상 기반 복습**에 초점을 맞춘 흐름입니다.

---

## 기술 스택

### Client (프론트엔드)


| 구분          | 기술                                                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------------------------- |
| 런타임·번들      | [Node.js](https://nodejs.org/), [Vite 5](https://vitejs.dev/)                                                       |
| UI          | [React 18](https://react.dev/), [TypeScript](https://www.typescriptlang.org/)                                       |
| 스타일         | [Tailwind CSS](https://tailwindcss.com/), [tailwindcss-animate](https://github.com/jamiebuilds/tailwindcss-animate) |
| 컴포넌트·접근성    | [Radix UI](https://www.radix-ui.com/) (`@radix-ui/react-`*)                                                         |
| 라우터         | [React Router v6](https://reactrouter.com/)                                                                         |
| 서버 상태 / 비동기 | [TanStack Query](https://tanstack.com/query)                                                                        |
| 폼·검증        | [React Hook Form](https://react-hook-form.com/), [Zod](https://zod.dev/), `@hookform/resolvers`                     |
| 기타 UI       | [Lucide React](https://lucide.dev/), [Sonner](https://sonner.emilkowal.ski/), [Recharts](https://recharts.org/)     |
| 테스트         | [Vitest](https://vitest.dev/), [ESLint](https://eslint.org/), [Playwright](https://playwright.dev/) (dev)           |


### Server (백엔드 API)


| 구분          | 기술                                                                                              |
| ----------- | ----------------------------------------------------------------------------------------------- |
| 런타임         | Node.js (ESM), [Express 4](https://expressjs.com/)                                              |
| 음성 인식 (STT) | [Google Cloud Speech-to-Text](https://cloud.google.com/speech-to-text) (`@google-cloud/speech`) |
| 퀴즈 생성 (LLM) | [Google Gemini API](https://ai.google.dev/) (`@google/generative-ai`)                           |
| 인증 (Google) | `google-auth-library` — OAuth refresh token 또는 서비스 계정                                           |
| 미디어         | [ffmpeg-static](https://www.npmjs.com/package/ffmpeg-static) (업로드 영상에서 오디오 추출 등)                |
| 업로드         | [multer](https://github.com/expressjs/multer)                                                   |
| 설정          | `dotenv`, `cors`                                                                                |


### 운영·배포 (참고)

- **PM2**: 루트 `ecosystem.config.cjs` — API(9101) + Vite preview(9100). 프로덕션은 `npm run build` 후 preview가 열립니다.
- **SSL**: `config/ssl.json`, 환경변수 `DEV_SSL_`*, Let’s Encrypt 경로

---

## AI 활용 방법

1. **스크립트 추출 (Speech-to-Text)**
  사용자가 업로드한 영상에서 서버가 오디오를 준비한 뒤, **Google Cloud Speech-to-Text**로 한국어(`STT_LANGUAGE_CODE`, 기본 `ko-KR`)를 인식합니다. 문장 단위·타임스태프를 화면에서 구간별로 스크립트를 검토·교정할 수 있습니다.
2. **퀴즈 생성 (Gemini)**
  확정된 스크립트(또는 일부)를 프롬트로 **Gemini**가 객관식 선택형 문항 등 퀴즈를 생성합니다. `GEMINI_API_KEY`, `GEMINI_MODEL`(예: `gemini-2.5-flash`)를 설정합니다. Speech API용 OAuth/서비스 계정과는 **별도**입니다.
3. **흐름**
  스크립트 → 퀴즈 출제/풀이 → 결과·해설 화면으로 이어집니다. 복습 화면에서는 **해당 문항 구간부터 영상 재생**으로 영상 기반 학습을 지원합니다.

---

## 설치

### 요구 사항

- **Node.js** 설치
- **Google Cloud**: Speech-to-Text 활용 프로젝트, OAuth 클라이언트 또는 서비스 계정
- **Gemini**: Google AI Studio 등에서 발급한 API 키
- (선택) **ffmpeg** — `ffmpeg-static` 번들로 대부분 동작. 환경에 따라 시스템 ffmpeg가 필요할 수 있습니다.

저장소 디렉토리에서:

```bash
cd education_solution
npm install
npm install --prefix server
```

환경 변수 파일 배포:

```bash
cp .env.example .env
cp server/.env.example server/.env
```

---

## 설정 예시

### Client — `.env` (프론트)


| 변수                                       | 설명                                                                          |
| ---------------------------------------- | --------------------------------------------------------------------------- |
| `DEV_SSL_KEY_PATH` / `DEV_SSL_CERT_PATH` | Vite HTTPS용 PEM. 비우면 `config/ssl.json` 및 `ssl/` 폴백                          |
| `VITE_API_BASE_URL`                      | API 베이스 URL. 비우면 코드 기본값(예: `https://…:9101`). Vite dev 프록시만 쓸 때 빈 값일 수 있습니다 |


```env
# DEV_SSL_KEY_PATH=/etc/letsencrypt/live/example.com/privkey.pem
# DEV_SSL_CERT_PATH=/etc/letsencrypt/live/example.com/fullchain.pem
# VITE_API_BASE_URL=https://your-api-host:9101
```

### Server — `server/.env`


| 변수                                       | 설명                                               |
| ---------------------------------------- | ------------------------------------------------ |
| `PORT`                                   | API 포트 (기본 9101)                                 |
| `EXAMPLES_DIR`                           | 예제 MP4 폴더 (비우면 리포지토리 `examples/`)                |
| `DEV_SSL_KEY_PATH` / `DEV_SSL_CERT_PATH` | Express HTTPS PEM                                |
| `CORS_ORIGINS`                           | 허용 Origin 목록 (쉼표 구분)                             |
| `GOOGLE_*`                               | Speech OAuth 또는 `GOOGLE_APPLICATION_CREDENTIALS` |
| `GEMINI_API_KEY` / `GEMINI_MODEL`        | 퀴즈 생성                                            |
| `STT_LANGUAGE_CODE`, `STT_MODEL`         | STT 언어·모델                                        |
| `REQUEST_TIMEOUT_MS`                     | 업로드·STT 타임아웃 (기본 900000)                         |


```env
PORT=9101

GOOGLE_CLOUD_PROJECT=your-gcp-project-id
GOOGLE_OAUTH_CLIENT_ID=
GOOGLE_OAUTH_CLIENT_SECRET=
GOOGLE_OAUTH_REDIRECT_URI=https://127.0.0.1:9101/api/oauth/google/callback
GOOGLE_OAUTH_REFRESH_TOKEN=

STT_LANGUAGE_CODE=ko-KR
STT_MODEL=latest_long

GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
```

OAuth 최초 1회: `server` 디렉토리에서 `npm run oauth:tokens` 후 발급값을 `.env`에 반영합니다.

### SSL 메타 — `config/ssl.json`

```json
{
  "useLetsEncrypt": true,
  "domain": "jinayu.duckdns.org"
}
```

`useLetsEncrypt`와 `domain`이 있으면 Let’s Encrypt 경로에서 인증서를 읽으려 시도합니다. 로콜 전용이면 `ssl/` PEM 또는 `DEV_SSL_*`를 사용합니다.

### 개발 서버 실행

터미널 두 개(또는 배그라운드)로 실행:

```bash
# 터미널 1 — 프론트 (기본 https://0.0.0.0:9100)
npm run dev

# 터미널 2 — API (기본 https://0.0.0.0:9101)
npm run dev:server
```

`vite.config.ts`에서 `/api`, `/education_solution` 경로를 API로 프록시할 수 있습니다.

### 프로덕션 (PM2 예시)

```bash
npm run build
npm run pm2:start
```

`ecosystem.config.cjs`는 `vite preview`로 9100을 여는 구성이므로 **반드시 `npm run build`를 먼저 실행**해야 합니다.

---

## 화면 안내 (캡처별 설명)

### Test URL 
- https://jinayu.duckdns.org:9100

### 메인 화면

<img width="873" height="886" alt="메인 화면" src="https://github.com/user-attachments/assets/9e3afe8d-6537-4553-b504-9281e77990b2" />

앱 진입 시 대시보드입니다. **업로드한 영상 라이브러리**와 **영상 업로드**로 이어지며, 필요 시 **내장 예제 영상**으로 바로 스크립트·퀴즈 기능을 시험할 수 있습니다. 상단 카드 UI로 현재 작업 단계(업로드 → 스크립트 → 퀴즈 → 풀이)를 시각적으로 안내합니다.

### 영상 업로드

<img width="887" height="652" alt="영상 업로드" src="https://github.com/user-attachments/assets/757e8cc8-8ac3-4ed2-995c-ff18f6df843a" />

로콜 MP4 등 교육용 영상을 선택·드래그하여 업로드하는 화면입니다. 파일 형식·용량 제한은 서버(`multer`, STT 파이프라인)과 설정을 따릅니다. 업로드가 완료되면 해당 영상이 라이브러리에 등록되고, 다음 단계인 **스크립트 추출**으로 넘어갈 수 있습니다.

### 업로드 중

<img width="872" height="639" alt="업로드 중" src="https://github.com/user-attachments/assets/f84540d7-968c-4faf-b564-22b02d5dc73a" />

파일 전송 및 서버 수신이 진행 중일 때 진행 상태를 보여줍니다. 네트워크·파일 크기에 따라 소요 시간이 길어질 수 있으며, `REQUEST_TIMEOUT_MS` 등 서버 타임아웃을 여유롭게 잡아 두는 것이 좋습니다. 완료 후 자동으로 다음 단계로 이어지거나 버튼으로 진행합니다.

### 스크립트 추출

<img width="861" height="906" alt="스크립트 추출" src="https://github.com/user-attachments/assets/5b1df8ab-9f7f-432f-b0ac-f3536e42fa74" />

**Google Speech-to-Text**로 영상을 텍스트로 변환한 결과입니다. 시간대별 세그먼트로 나눌어 있어 교정·불필요 구간 제거 등 **사람이 검토하고 확정**하는 것을 전제로 합니다. 확정된 스크립트는 이후 **퀴즈 생성**의 입력 데이터가 됩니다.

### 퀴즈 생성

<img width="862" height="746" alt="퀴즈 생성" src="https://github.com/user-attachments/assets/607de566-cd37-4bab-b4ac-228fe104ed28" />

확정된 스크립트를 바탕으로 **Gemini**가 객관식 선택형 문제를 생성하는 단계입니다. 문항 수·낮음도 (화면에 따람)을 조정할 수 있으며, 생성이 끝나면 퀴즈 세트가 저장되어 **문제 풀이**로 이어집니다. API 할당량·429 오류 시 서버 재시도 로직이 동작할 수 있습니다.

### 문제 풀이

<img width="888" height="660" alt="문제 풀이" src="https://github.com/user-attachments/assets/e02f82ca-a91b-4cb6-a057-8221a5592f38" />

학습자가 생성된 퀴즈를 풀는 화면입니다. 문항별로 보기를 선택하고 다음 문항으로 진행합니다. 제출 후 **풀이 결과**에서 정오 여부·해설을 확인할 수 있습니다.

### 풀이 결과

<img width="867" height="756" alt="풀이 결과" src="https://github.com/user-attachments/assets/88b04da9-b060-4825-8770-79cf3444e2ef" />

점수·정오 요약, 문항별 결과를 한 화면에 보여줍니다. 올바른 문항을 중심으로 복습하거나, 특정 문항과 연결된 **영상 구간**으로 바로 이동해 다시 보는 데 활용할 수 있습니다.

### 풀이·복습 화면 (구간부터 재생)

- 해당 구간부터 재생 기능.

<img width="877" height="781" alt="풀이 화면 — 구간 재생" src="https://github.com/user-attachments/assets/dbdc9850-f92c-492d-8e76-8602f78e43a7" />

문항과 스크립트·영상 타임스태프가 연결된 경우, **그 구간부터 영상을 재생**할 수 있습니다. 단순 정답 알려주기를 넘어, 원본 영상 내용 속에서 이해를 도움으는 **복습·심화 학습**에 초점을 맞춘 화면입니다.

---
