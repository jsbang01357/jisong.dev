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
