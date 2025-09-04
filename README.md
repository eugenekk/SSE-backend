# SSE Backend - 실시간 작업 처리 시스템 (서버)

Server-Sent Events(SSE)를 활용한 실시간 작업 처리 시스템의 백엔드 서버입니다.

## 📋 프로젝트 개요

이 프로젝트는 SSE 기술을 테스트하고 학습하기 위한 MVP(Minimum Viable Product)로, 작업 큐를 관리하고 클라이언트에게 실시간으로 작업 상태를 전송하는 백엔드 서버입니다.

## 🛠 기술 스택

- **Runtime**: Node.js
- **Framework**: Express.js
- **실시간 통신**: Server-Sent Events (SSE)
- **CORS**: cors 미들웨어
- **고유 ID 생성**: uuid
- **개발 도구**: nodemon (자동 재시작)
- **패키지 매니저**: npm

## ✨ 주요 기능

### 🔌 실시간 통신
- SSE(Server-Sent Events) 엔드포인트 제공
- 다중 클라이언트 연결 지원
- 자동 연결 유지 (하트비트)
- CORS 설정으로 크로스 오리진 요청 지원

### 🗂 작업 큐 시스템
- **FIFO(First In, First Out) 방식**의 작업 처리
- **3가지 작업 유형**:
  - `standard`: 5초 처리 시간
  - `long`: 10초 처리 시간
  - `extended`: 15초 처리 시간
- 순차적 작업 처리 (한 번에 하나씩)
- 작업 상태 관리 (`queued`, `processing`, `completed`, `failed`)

### 📊 실시간 상태 브로드캐스트
- 작업 진행률 실시간 전송 (25%, 50%, 75%, 100%)
- 큐 상태 업데이트 (대기/처리중/완료 작업 수)
- 작업 완료/실패 알림
- 연결된 모든 클라이언트에게 동시 전송

### 🎲 오류 시뮬레이션
- **랜덤 실패 시나리오**:
  - 10% 확률로 작업 시작 시 실패
  - 5% 확률로 50% 진행 시점에서 실패
- 실제 환경의 오류 상황 시뮬레이션

## 🚀 시작하기

### 필수 조건
- Node.js 16.0.0 이상
- npm

### 설치 및 실행

1. **저장소 클론**
```bash
git clone https://github.com/eugenekk/SSE-backend.git
cd SSE-backend
```

2. **의존성 설치**
```bash
npm install
```

3. **개발 서버 실행 (자동 재시작)**
```bash
npm run dev
```

4. **프로덕션 서버 실행**
```bash
npm start
```

서버가 http://localhost:8080 에서 실행됩니다.

## 📡 API 엔드포인트

### SSE 스트림
**GET** `/api/events`
- Server-Sent Events 스트림 엔드포인트
- 실시간 이벤트 수신 (작업 상태, 큐 상태 등)

### 작업 생성
**POST** `/api/generate`

**Request Body:**
```json
{
  "type": "standard",  // "standard" | "long" | "extended"
  "data": {}           // 추가 데이터 (선택사항)
}
```

**Response:**
```json
{
  "jobId": "uuid-v4-string",
  "status": "queued",
  "estimatedTime": 5000
}
```

**Error Response (400):**
```json
{
  "error": "Invalid job type. Must be: standard, long, or extended"
}
```

**Error Response (503):**
```json
{
  "error": "Queue is full. Please try again later."
}
```

### 큐 상태 조회
**GET** `/api/queue/status`

**Response:**
```json
{
  "pending": 3,           // 대기 중인 작업 수
  "processing": "job-id", // 현재 처리 중인 작업 ID (없으면 null)
  "completed": 15,        // 성공한 작업 수
  "failed": 2,           // 실패한 작업 수
  "total": 17            // 전체 완료된 작업 수
}
```

### 헬스 체크
**GET** `/health`

**Response:**
```json
{
  "status": "ok",
  "connectedClients": 2  // 연결된 SSE 클라이언트 수
}
```

## 📨 SSE 이벤트 타입

클라이언트가 수신할 수 있는 SSE 이벤트들:

### `connected`
```
event: connected
data: {"status":"connected"}
```
클라이언트 연결 확인

### `job-progress`
```
event: job-progress
data: {"jobId":"uuid","progress":50}
```
작업 진행률 업데이트

### `job-complete`
```
event: job-complete
data: {"jobId":"uuid","result":{"message":"Job completed","type":"standard","duration":5000}}
```
작업 완료 알림

### `job-error`
```
event: job-error
data: {"jobId":"uuid","error":"Processing failed"}
```
작업 실패 알림

### `queue-status`
```
event: queue-status
data: {"pending":2,"processing":"job-id","completed":10}
```
큐 상태 업데이트

### `heartbeat`
```
event: heartbeat
data: {}
```
연결 유지용 하트비트 (30초마다)

## 🏗 프로젝트 구조

```
backend/
├── index.js              # 메인 서버 파일
├── package.json          # 프로젝트 설정 및 의존성
├── package-lock.json     # 의존성 잠금 파일
└── .gitignore           # Git 무시 파일 설정
```

## 🔧 주요 구성 요소

### 메모리 저장소
- `jobQueue[]`: 대기 중인 작업들
- `completedJobs[]`: 완료된 작업들 (성공/실패 모두 포함)
- `processingJob`: 현재 처리 중인 작업
- `sseClients Set`: 연결된 SSE 클라이언트들

### 핵심 함수들
- `processQueue()`: 큐에서 작업을 순차적으로 처리
- `broadcastEvent()`: 모든 클라이언트에게 이벤트 전송
- `broadcastQueueStatus()`: 큐 상태 브로드캐스트

## 🛡 보안 및 제한사항

### 큐 크기 제한
- 최대 100개의 작업만 큐에 대기 가능
- 큐가 가득 찬 경우 503 에러 반환

### 입력 검증
- 작업 타입 유효성 검사
- 잘못된 타입 요청 시 400 에러 반환

### 메모리 관리
- 인메모리 저장으로 서버 재시작 시 데이터 초기화
- MVP 목적으로 설계됨 (프로덕션용 아님)

## 📊 모니터링

### 콘솔 로그
- 클라이언트 연결/해제 로그
- 작업 생성/시작/완료 로그
- 작업 실패 로그 (stderr)

### 실시간 상태 확인
- `/health` 엔드포인트로 서버 상태 확인
- 연결된 클라이언트 수 모니터링

## 🧪 테스트 시나리오

### 기본 동작 테스트
1. 서버 실행 후 `/health` 접속하여 상태 확인
2. SSE 클라이언트 연결 (`/api/events`)
3. 작업 생성 API 호출 (`/api/generate`)
4. 실시간 이벤트 수신 확인

### 오류 상황 테스트
- 잘못된 작업 타입으로 요청
- 큐가 가득 찬 상태에서 요청
- 랜덤 실패 발생 확인

## 🔗 클라이언트 연결

### JavaScript (브라우저)
```javascript
const eventSource = new EventSource('http://localhost:8080/api/events');

eventSource.addEventListener('job-complete', (event) => {
  const data = JSON.parse(event.data);
  console.log('Job completed:', data);
});
```

### cURL 테스트
```bash
# SSE 스트림 연결
curl -N http://localhost:8080/api/events

# 작업 생성
curl -X POST http://localhost:8080/api/generate \
  -H "Content-Type: application/json" \
  -d '{"type":"standard","data":{}}'

# 상태 확인
curl http://localhost:8080/api/queue/status
```

## 🐛 알려진 제한사항

- 인메모리 저장으로 서버 재시작 시 모든 데이터 손실
- 단일 서버 인스턴스만 지원 (수평 확장 불가)
- completedJobs 배열이 무한정 증가 가능
- 프로덕션 환경에는 적합하지 않음

## 🚀 향후 개선 사항

- Redis를 이용한 영속적 저장소
- 작업 우선순위 큐
- 병렬 작업 처리
- 작업 재시도 로직
- 메트릭스 수집 및 모니터링
- Docker 컨테이너화

## 🤝 기여하기

1. 이 저장소를 Fork
2. 새로운 브랜치 생성 (`git checkout -b feature/새기능`)
3. 변경사항 커밋 (`git commit -am '새기능 추가'`)
4. 브랜치에 Push (`git push origin feature/새기능`)
5. Pull Request 생성

## 📄 라이선스

이 프로젝트는 MIT 라이선스 하에 배포됩니다.

## 🔗 관련 저장소

- [SSE Frontend](https://github.com/eugenekk/SSE-frontend) - 프론트엔드 클라이언트

## 📞 문의

프로젝트에 대한 질문이나 제안사항이 있으시면 Issues를 통해 연락해 주세요.