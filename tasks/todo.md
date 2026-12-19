# 점검 리포트 수정 (2026-12-17)
- [x] 1 LinkedIn URL 통일
- [x] 2 CV 중복 정리 (ko/en/ja)
- [x] 3 홈 목적별 입구 (ko/en/ja)
- [x] 4 책 링크 정본 cnc.jisong.dev (PDF 경로 확인)
- [x] 5 Streamlit 공개 접근 확인·설명 보완
- [x] 6 _headers 보안 헤더 (사진 webp는 바이너리 push 제한으로 미적용)
- [x] 7 sitemap lastmod, RSS 확인, README 수치
- [x] 8 연락 이메일 용도 설명 (ko/en/ja)
- [x] 검사 실행, push, PR #1

# P0·P1 안정화, R2 자동 백업 및 이미지 경량화 (2026-12-17)
- [x] 1 Cloudflare Edge: `http://jisong.dev` → `https://jisong.dev` 301 리디렉션 규칙 통일 및 Workers Builds 테스트 게이트·`path_excludes` 적용
- [x] 2 Worker 보안·캐시·관측성 패치: 관리자 로그인 60-IP 전역 잠금(DoS) 수정, `timingSafeEqual` 길이 검증, 공개 이미지(`/posts/media/*`) `noindex` 해제 및 에지 캐시 적용, 공개 응답 보안 헤더 추가, `read.js` 중복 fetch 방지, `wrangler.jsonc` `observability` 활성화 및 비정규 호스트 `noindex` 보호 + 단위 테스트 추가
- [x] 3 R2 원고·이미지 자동 백업: R2 버킷(`jisong-dev-backups`) 생성·바인딩, 일일 Cron(`scheduled`) 및 관리자 즉시 백업(`/admin/api/backup-r2`) 구현 + 테스트·실증
- [x] 4 정적 이미지 경량화: 사이드바 아바타·춘식이 아이콘 썸네일 분리 및 대용량 JPG(`quiet-reflection`, `quiet-sky`) WebP 변환, 3개 언어 HTML/CSS 및 검증 스크립트 전체 통과

## 변경 요약 (2026-12-17)
- **Cloudflare Edge & Builds**: `http://jisong.dev` 및 `www.jisong.dev` 모두 `https://jisong.dev`로 쿼리 보존 `301` 리디렉션하도록 Zone Redirect Rule 통일, Workers Builds에 사전 테스트 게이트 및 문서 경로(`path_excludes`) 제외 적용.
- **Worker 보안·캐시·관측성**: 다중 IP 스캔 시 관리자 본인까지 차단되던 60-IP 전역 잠금 수정, `PASSWORD_MAC` 길이 예외 방어, 공개 글 이미지(`/posts/media/*`)의 `X-Robots-Tag: noindex` 제거 및 에지 캐시 적용(비공개·관리자 경로는 `404`/`noindex` 유지), 동적 공개 응답 보안 헤더 통일, `observability` 활성화 및 `workers_dev: false` 적용.
- **R2 자동 백업**: 비공개 R2 버킷(`jisong-dev-backups`) 연결, 일일 Cron(`0 18 * * *` UTC = 03:00 KST)·편집 즉시 백업·관리자 `R2 백업` 버튼 구현(일별 90일·매월 1일 영구 보존, 이미지 SHA-256 중복 제거).
- **정적 이미지 경량화**: `jisong-avatar.webp`(1.9 KB), `choonsik-small.webp`(2.7 KB), `quiet-reflection.webp`(198 KB) 생성 및 미사용 `quiet-sky.jpg` 정리(홈 초기 전송량 약 571 KB, 하위 페이지 약 222 KB 절감).

# P2 글 섹션 고도화 (2026-12-18)
- [x] 1 DB 무중단 마이그레이션(`pinned`, `related`, `translations`, `drafts`, `post_views`, `referrers`, `daily_views`, `auth_config`) 및 비밀번호 변경·서버 자동저장·조회수/유입 통계 백엔드 구현 + 단위 테스트
- [x] 2 연재별 독립 페이지(`/posts/series/`, `/en/posts/series/`, `/ja/posts/series/`), 대표 글 상단 고정, 관련 작업 연결, 선택적 영·일 번역 렌더링 및 `/posts/feed.json` 구현 + 단위 테스트
- [x] 3 관리자 편집기 고도화(비밀번호 변경 UI, 조회수·유입 통계 패널, 서버 자동저장 동기화, 대표 글 고정·관련 작업·영/일 번역 편집) 및 `studio.js` 번들 빌드
- [x] 4 소개(홈) 페이지 최근 글 자동 연동, 대표작·연구·저서 상세 페이지 관련 글 자동 연결, 세 언어 스타일·모바일 줄바꿈 점검 및 실서비스 배포·검증

## P2 변경 요약 (2026-12-18)
- **연재 독립 페이지 (`/posts/series/`, `/en/posts/series/`, `/ja/posts/series/`)**: 공개 글이 있는 연재만 자동 집계해 목차·1화부터 읽기·관련 작업·`CollectionPage`+`BreadcrumbList`+`ItemList` JSON-LD 및 사이트맵·4종 `hreflang` 제공.
- **대표 글 상단 고정 & 선택적 영·일 번역**: `pinned` 설정 시 글 목록 상단 카드 및 피드 최우선 노출, 편집기에서 영어(`en`)·일본어(`ja`) 번역 입력 시에만 `/en/posts/번호/`·`/ja/posts/번호/`와 양방향 `hreflang`·사이트맵 공개(미번역 언어는 가짜 주소 없이 `404` 유지).
- **포트폴리오 유기적 연결**: `/posts/feed.json`(에지 캐시 5분)을 통해 3개 언어 홈(`/`·`/en/`·`/ja/`)에 최근 글을 자동 표시하고, 대표작·연구·저서 상세 페이지(24곳)와 글 상세 본문 양방향으로 관련 작업·글을 연결.
- **조회수·유입 통계, 서버 자동저장, 브라우저 비밀번호 변경**: 세션당 1회 비차단 `sendBeacon` 조회·유입 경로 집계 및 관리자 통계 패널, 기기 간 이어쓰기용 `drafts` 서버 자동저장 동기화, 터미널 없이 즉시 적용되는 `/admin/` 내 비밀번호 변경 화면 추가.

# 지송 책방 (2026-12-19)
- [x] GitHub main 최신화 및 첨부 시안, 디자인 규칙 확인
- [x] 책·가제·브런치 매거진의 실제 제목과 링크, 기존 표지 대조
- [x] 표지 보완 후 /books/ 세 언어 3열 서가와 홈·집필·검색·사이트맵 연결
- [x] 공통 메뉴를 지송 책방으로 변경, 강의 문의 연결 및 의공학 동화를 서가 끝으로 이동
- [x] 링크, 필터, 테마, 모바일 및 회귀 검사
- [x] main 커밋·푸시 후 자동 배포와 운영 주소 검증

6f186ef · 지송 책방에 책·기획 9종, 브런치 매거진 5종, 강의 문의를 연결했다. 기존 책 소개와 PDF 주소를 유지했다. Worker 테스트 14개, 로컬 화면 252건, 운영 페이지 118개와 두 호스트의 세 언어 책방을 확인했다.

# 책과 지식 프로젝트 카드 (2026-12-19)
- [x] 원격 main과 책방 9종, 기존 도서 카드 3종 및 학습 도구 2개 확인
- [x] 세 언어의 책 카드를 표지와 함께 갱신하고 매거진 제외
- [x] 검색·집계·정렬·GitHub 필터와 모바일 화면 검증
- [x] GitHub와 운영 반영 확인

d765a5f · 책과 지식에 표지 카드 9장과 학습 도구 2개를 배치하고 매거진은 책방에만 남겼다. 로컬 화면 252건과 카드 배치 21건, GitHub 검사와 Cloudflare 배포를 확인했다. 운영 두 도메인의 세 언어 페이지, 검색의 프로젝트 35개, 외부 링크 12개와 모바일·데스크톱 동작을 검증했다.
