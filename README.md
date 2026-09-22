# 🏛️ 강의실 대관 및 시간표 통합 관리 시스템 (Deguan)

<div align="center">

![React](https://img.shields.io/badge/React-18.3.1-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7.3-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Electron](https://img.shields.io/badge/Electron-44.3.0-47848F?style=for-the-badge&logo=electron&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-WAL_Mode-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6.1-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)

<br />

**대학 다목적 강의실 대관 행정 자동화 및 학기 정규 시간표 통합 관리 올인원 솔루션**  
*Apple Human Interface Guidelines(HIG) 기반의 정제된 UX와 무설치 하이브리드 데스크톱/인트라넷 웹 아키텍처*

</div>

---

## 📌 목차 (Table of Contents)
1. [프로젝트 소개](#-프로젝트-소개-project-overview)
2. [핵심 기능](#-핵심-기능-key-features)
3. [시스템 아키텍처](#-시스템-아키텍처-system-architecture)
4. [기술 스택 및 선정 이유](#-기술-스택-tech-stack)
5. [시작 가이드 (Quick Start)](#-시작-가이드-quick-start)
6. [빌드 및 배포 패키징](#-빌드-및-배포-패키징-build--packaging)
7. [프로젝트 디렉토리 구조](#-프로젝트-디렉토리-구조-project-structure)
8. [보안 및 안정성](#-보안-및-안정성-security--reliability)
9. [취업 포트폴리오 문서 안내](#-취업-포트폴리오-문서-portfolio)
10. [AI 사용 안내](#-ai-사용-안내)
11. [라이선스](#-라이선스-license)

---

## 💡 프로젝트 소개 (Project Overview)

본 프로젝트는 **대학교 건축학과 사무실에서 근로학생으로 근무하며 현장에서 직접 겪었던 비효율성과 강의실 대관 문제**를 근본적으로 해결하기 위해 기획·개발되었습니다.

근로 현장에서 정규 수업과 대관 신청이 겹쳐 발생하는 이중 예약(Double-booking) 문제, 중간·기말고사 및 보강 주간의 복잡한 일정 수기 대조의 한계, 그리고 학과 차원에서 별도 유료 클라우드 웹 서버를 운영하기 어려운 예산 제약을 직접 목격하였습니다.

- ❌ **정규 수업과 대관의 잦은 중복 충돌**: 학기 중 시간표 변경이나 보강 주간 시 수기 확인 누락으로 인한 이중 예약 발생
- ❌ **학과 행정 부담 및 외부 클라우드 비용 문제**: 별도의 웹 호스팅 서버를 유료로 운영하기 어려운 단과대/학과 예산 한계
- ❌ **학사 일정(시험·보강주) 특수성 미반영**: 시험 기간 학부 수업 휴강, 보강 주간 공휴일 대체 요일 시간표 매핑의 번거로움
- ❌ **책임 소재 및 감사 추적(Audit Trail) 부재**: 구두 협의로 승인된 중복 대관의 사유 및 확인자 추적 불가

**Deguan(대관)**은 비록 공간 활용도가 가장 복잡한 건축학과 근로 현장의 페인 포인트에서 출발하였으나, 건축학과뿐만 아니라 **일반강의실, 컴퓨터실습실, 세미나실, 실습실 등 다양한 다목적 공간을 운영하는 모든 대학교 단과대 및 학과에서 범용적으로 즉시 도입할 수 있도록 유연하게 설계**되었습니다.  
학과 사무실 PC 1대만으로 **데스크톱 관리자 콘솔**과 **학생/교수용 인트라넷 실시간 웹 뷰**를 동시에 제공하여, **외부 서버 비용 0원**으로 완벽한 대관 행정 자동화를 달성합니다.

---

## ✨ 핵심 기능 (Key Features)

### 1. 🗓️ 주간 인터랙티브 매트릭스 타임테이블 (Matrix Grid Engine)
- **전체 호실 동시 비교**: 층별/호실별 30분 단위(08:00 ~ 21:00) 주간 스케줄 매트릭스 그리드 렌더링
- **드래그 앤 드롭 간편 대관**: 빈 슬롯을 마우스로 드래그하여 즉시 시간 자동 설정 및 대관 신청 모달 오픈
- **정규 수업 vs 대관 레이어링**: 정규 수업 시간표 위에 승인된 대관이 상위 레이어로 안전하게 오버레이 표시

### 2. ⚡ 실시간 복합 충돌 감지 & 감사 로그(Audit Log) 체계
- **3중 충돌 검증 알고리즘**: 대관 신청 시 기존 대관 충돌, 정규 수업 중복, 호실 대관 가능 여부를 실시간 검사
- **사유 및 확인자 기반 중복 승인**: 부득이한 수업 중복 대관 발생 시, 관리자 확인자 이름 및 사유(‘교수 협의 완료’, ‘행사 우선 배정’ 등)를 입력해야만 승인 처리
- **영구 활동 감사 로그**: 등록, 수정, 취소, 중복 승인 등 모든 행정 작업이 조작 불가능한 SQLite 로그로 영구 기록

### 3. 🎓 고도화된 학사 일정 엔진 (시험 기간 & 보강주간 요일 대체)
- **시험 기간 지능형 렌더링**: 중간/기말고사 기간 중에는 학부 수업이 자동으로 숨김 처리되며, 정상 진행되는 대학원 수업은 그대로 유지
- **보강주간 시간표 옮김(요일 대체)**: 공휴일로 결손된 수업 요일을 보강 주간의 특정 날짜로 유연하게 매핑 (예: 12월 16일 수요일 ➔ 월요일 수업 진행)
- **대관 성격(구분) 3단 분류**: `수업/보강`(에메랄드), `일반 대관`(애플 블루), `시험`(퍼플 엠보싱) 전용 테마 및 뱃지 자동 연동

### 4. 👁️ 전역 디스플레이 배율 및 글씨 크기 조절 (접근성)
- **5단계 프리셋 & 미세 조절**: 80%(작게), 90%(보통), 100%(표준), 110%(크게), 120%(아주 크게) 원클릭 전환 및 5% 단위 스텝 조절
- **오버플로 제로 방어 설계**: 동적 CSS 배율 변수(`--app-zoom`)를 통해 폰트, 여백, 셀 높이가 비율 동기화되어 글씨를 키워도 박스 밖으로 튀어나가거나 줄바꿈이 깨지지 않음

### 5. 📊 엑셀 완벽 호환 (가져오기 & 대장 내보내기)
- **시간표 엑셀 자동 파싱**: 대학 행정 엑셀 시간표 파일을 업로드하면 정규 수업이 일괄 데이터베이스로 등록
- **공식 대관 대장 엑셀 내보내기**: 학기별, 일자별 대관 기록 및 이용 통계를 서식에 맞춰 엑셀 파일로 즉시 다운로드

### 6. 🛡️ 데스크톱 시스템 데몬 및 단일 인스턴스 보장
- **Single-Instance Lock**: 프로그램 중복 실행 완벽 차단 (새로 실행 시 기존 창 자동 포커스)
- **트레이 백그라운드 상주**: 윈도우 창을 닫아도 시스템 트레이에서 백엔드 웹 서버가 계속 가동되어 학생들의 웹 접속 무중단 유지
- **부모-자식 워치독(Watchdog)**: 메인 프로세스 비정상 종료 시 고스트 프로세스 자동 정리 및 포트 점유 해제

---

## 🏗️ 시스템 아키텍처 (System Architecture)

```mermaid
flowchart TB
    subgraph Client_Layer ["🖥️ Presentation Layer"]
        A["Admin Desktop Window (Electron Chromium)"]
        B["Student / Faculty Mobile Web (Browser)"]
        C["Department PC Browser (Intranet LAN)"]
    end

    subgraph Desktop_Shell ["💻 Electron Runtime Environment"]
        D["Main Process (Single-Instance Lock & Tray Daemon)"]
        E["Child Process Forker & Process Watchdog"]
    end

    subgraph Backend_Server ["⚙️ Embedded Express Server (Node.js)"]
        F["RESTful API Endpoints (/api/reservations, /api/logs)"]
        G["Static SPA File Server (Vite Chunk-Split Assets)"]
        H["Intranet LAN IP Auto-Binding (0.0.0.0:3000)"]
    end

    subgraph Database_Layer ["💾 Embedded Storage (Local File)"]
        I[("SQLite Database: deguan.db (WAL Mode)")]
        J["Auto Daily Snapshot & JSON Backup"]
    end

    A <-->|IPC & Local HTTP| Backend_Server
    B & C <-->|Wi-Fi / LAN HTTP| Backend_Server
    D --> E
    E -->|Fork & Manage| Backend_Server
    Backend_Server <-->|better-sqlite3| Database_Layer
```

---

## 🛠️ 기술 스택 (Tech Stack)

| 계층 | 기술 | 선정 이유 |
| :--- | :--- | :--- |
| **Frontend** | React 18.3, TypeScript 5.7 | 30분 단위 매트릭스 그리드의 불변 상태 관리 및 컴포넌트 라이프사이클 최적화, 정적 타입 안전성 |
| **Styling** | Tailwind CSS 3.4, Framer Motion | 일관된 Apple HIG 기반 디자인 시스템 구축 및 스프링 인터랙션 |
| **Build Tool** | Vite 6.1 (Rollup) | 대용량 엑셀/애니메이션 라이브러리 청크 분할로 번들 크기 70% 최적화 (1,032 kB ➔ 315 kB) |
| **Desktop Shell** | Electron 44.3 | Windows OS 네이티브 통합 (시스템 트레이 상주, 단일 인스턴스 락, 부팅 시 자동 시작) |
| **Backend** | Node.js 22, Express 5.2 | 단일 런타임에서 백엔드 REST API와 정적 웹 프론트엔드를 동시 서빙, 인트라넷 자동 바인딩 |
| **Database** | Better-SQLite3 (WAL Mode) | 외부 DB 서버 설치 불필요, 파일 기반 완벽한 ACID 트랜잭션, 초고속 인메모리급 쿼리 성능 |
| **Office Interop** | SheetJS (xlsx 0.18) | 행정 엑셀 시간표 자동 파싱 및 공식 대관 관리 대장 엑셀 내보내기 |

---

## 🚀 시작 가이드 (Quick Start)

### 요구사항 (Prerequisites)
- [Node.js](https://nodejs.org/) v20.0 이상
- npm v9.0 이상
- Windows 10/11 (64-bit)

### 설치 및 로컬 실행

1. **저장소 클론**
   ```bash
   git clone https://github.com/your-username/deguan-lecture-room.git
   cd deguan-lecture-room
   ```

2. **의존성 패키지 설치**
   ```bash
   npm install
   ```

3. **개발 모드 실행 (프론트엔드 + 백엔드)**
   ```bash
   # 터미널 1: 백엔드 서버 구동
   npm run server

   # 터미널 2: 프론트엔드 Vite HMR 개발 서버 구동
   npm run dev
   ```
   - 로컬 브라우저 접속: `http://localhost:3000` (서버) 또는 `http://localhost:5173` (Vite)

4. **데스크톱 애플리케이션 실행**
   ```bash
   npm run app
   ```

---

## 📦 빌드 및 배포 패키징 (Build & Packaging)

### 1. 프론트엔드 최적화 빌드
```bash
npm run build
```
- TypeScript 검증(`tsc`) 후 Vite 프로덕션 번들을 생성합니다.
- 대용량 라이브러리(`xlsx`)가 청크로 분리되어 초기 로딩 크기가 315 kB(gzip: 67 kB)로 최적화됩니다.

### 2. 윈도우 인스톨러(`Setup.exe`) 생성
```bash
npm run dist
```
- `electron-builder`를 통해 `release/` 폴더에 윈도우 64비트 설치 프로그램(`강의실 대관 관리 시스템 Setup 1.0.0.exe`) 및 무설치 배포 폴더(`release/win-unpacked/`)가 생성됩니다.

---

## 📁 프로젝트 디렉토리 구조 (Project Structure)

```text
deguan/
├── build/                     # 앱 아이콘 및 NSIS 인스톨러 리소스
├── electron/
│   ├── main.cjs               # Electron 메인 프로세스 (트레이, 단일 인스턴스 락, 서버 감시)
├── server/
│   ├── index.js               # Express 서버 메인 엔트리포인트 & 정적 파일 호스팅
│   ├── db/
│   │   ├── connection.js      # SQLite 연결 및 WAL 모드 설정
│   │   ├── schema.js          # 테이블 DDL 및 복합 인덱스, 마이그레이션
│   │   ├── reservations.js    # 대관 CRUD 및 감사 로그 연동
│   │   ├── classes.js         # 정규 수업 관리
│   │   ├── rooms.js           # 강의실 목록 및 시설 설정
│   │   ├── semesters.js       # 학기 및 학사 일정, 요일 대체 관리
│   │   ├── auth.js            # 관리자 비밀번호 및 세션 토큰 관리
│   │   └── logs.js            # 활동 감사 로그 쿼리
├── src/
│   ├── components/            # 애플 스타일 재사용 UI 컴포넌트 & 모달
│   │   ├── TimeSlotCell.tsx   # 타임슬롯 셀 (상태 뱃지, 충돌 표시, 드래그 지원)
│   │   ├── TimeTableMatrix.tsx# 주간 매트릭스 그리드 컨테이너
│   │   ├── FontSizeControl.tsx# 전역 글씨 크기 조절 위젯 (80% ~ 120%)
│   │   ├── ConflictInspectorModal.tsx # 충돌 검토 및 사유/확인자 입력 모달
│   │   ├── AcademicScheduleModal.tsx  # 시험 기간 및 보강주간 요일 대체 설정
│   │   └── ...
│   ├── constants/             # 도메인 상수 (호실 분류, 규격 등)
│   ├── hooks/                 # 커스텀 훅 (useReservationStore 상태 관리)
│   ├── pages/                 # 페이지 뷰 (AdminDashboard, PublicView, AdminLogin)
│   ├── services/              # RESTful API 통신 클라이언트 (authFetch)
│   ├── types/                 # 도메인 TypeScript 인터페이스 정의
│   ├── utils/                 # 순수 비즈니스 로직 유틸리티
│   │   ├── matrixGrid.ts      # 2D 매트릭스 슬롯 연산 알고리즘
│   │   ├── conflictDetector.ts# 충돌 검사 및 경고 분류기
│   │   ├── dateTime.ts        # 날짜/시간 연산 및 요일/시험기간 헬퍼
│   │   └── fontScale.ts       # 디스플레이 배율 CSS 변수 컨트롤러
│   ├── App.tsx                # 최상위 라우터 및 상태 공급자
│   ├── main.tsx               # 리액트 엔트리포인트 & 배율 초기화
│   └── index.css              # 애플 HIG 스타일, 커스텀 스크롤바, 동적 Zoom CSS
├── package.json
├── tsconfig.json
├── vite.config.ts             # Rollup 4대 청크 분할 설정
├── PORTFOLIO.md               # 취업 전략 및 기술 면접 상세 기술서
└── README.md
```

---

## 🔒 보안 및 안정성 (Security & Reliability)

1. **강력한 비밀번호 암호화**: Node.js 내장 `crypto.scrypt` + 16바이트 솔트(Salt)를 적용하여 레인보우 테이블 공격을 방어합니다.
2. **무작위 대입(Brute-force) 차단**: 5회 연속 로그인 실패 시 5분간 계정이 자동 잠금됩니다.
3. **CORS 내부망 보호**: 외부 인터넷의 악의적 접근을 원천 차단하고 `localhost` 및 학과 내부 사설 IP 대역만 접근을 허용합니다.
4. **1초 자동 백업 & 복원**: 설정 메뉴에서 언제든 전체 데이터를 JSON 스냅샷으로 백업받고 클릭 한 번으로 무결성 복원이 가능합니다.

---

## 💼 취업 포트폴리오 문서 (PORTFOLIO)

본 프로젝트의 **기획 배경(Why), 기술적 의사결정 트레이드오프, 핵심 엔지니어링 문제 해결(STAR 기법), 번들 70% 최적화 과정**을 상세히 정리한 문서는 [PORTFOLIO.md](PORTFOLIO.md)를 참고해 주시기 바랍니다.

---

## 🤖 AI 사용 안내

본 문서는 AI 도구를 활용하여 초안을 작성하고 표현을 정제하였으며, 기술적 사실관계 확인, 시스템 설계 및 최종 소스 코드 검증은 개발자가 직접 책임지고 검토를 완료하였습니다.

---

## 📄 라이선스 (License)

본 프로젝트는 [MIT License](LICENSE)를 따릅니다. 누구나 자유롭게 수정 및 배포할 수 있습니다.